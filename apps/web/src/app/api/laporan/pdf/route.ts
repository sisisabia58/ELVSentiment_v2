import { connection } from "next/server";
import { customerIdFromSessionToken } from "@/auth/session";
import { readSessionToken } from "@/auth/request-session";
import { withCustomer } from "@/db/migrate";
import { withClient } from "@/db/pg";
import { pdfExportEnabled } from "@/monitor/lens-ui";
import { loadWorkspace } from "@/monitor/load";
import { buildReportExportData } from "@/report/report-export-data";
import { pdfFilename, renderReportPdf } from "@/report/render-pdf";
import { readLimits } from "@/projects/schedules";

export const runtime = "nodejs";

function errorResponse(status: number, error: string): Response {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: Request): Promise<Response> {
  await connection();
  if (!pdfExportEnabled()) return errorResponse(404, "not_found");
  const token = await readSessionToken();
  if (!token) return errorResponse(401, "unauthenticated");
  const url = new URL(request.url);
  const projectId = url.searchParams.get("proyek")?.trim() ?? "";
  if (!projectId) return errorResponse(400, "invalid");
  const rangeValue = url.searchParams.get("rentang") ?? undefined;
  const sourceValue = url.searchParams.get("sumber") ?? undefined;
  const now = new Date();
  try {
    const result = await withClient(async (db) => {
      let customerId: string;
      try {
        customerId = await customerIdFromSessionToken(db, token);
      } catch {
        return { kind: "auth" as const };
      }
      const workspace = await withCustomer(db, customerId, () =>
        loadWorkspace(db, customerId, projectId, now, readLimits()),
      );
      if (workspace.projectMissing || !workspace.project) return { kind: "missing" as const };
      const exportData = await withCustomer(db, customerId, () =>
        buildReportExportData(db, customerId, workspace, { rentang: rangeValue, sumber: sourceValue }, now),
      );
      if (!exportData) return { kind: "missing" as const };
      const buffer = await renderReportPdf(exportData, {
        showTopicCounts: workspace.topicLabels.length > 0,
      });
      return { kind: "ok" as const, buffer, filename: pdfFilename(exportData) };
    });
    if (result.kind === "auth") return errorResponse(401, "unauthenticated");
    if (result.kind === "missing") return errorResponse(404, "not_found");
    return new Response(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${result.filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return errorResponse(503, "export_unavailable");
  }
}