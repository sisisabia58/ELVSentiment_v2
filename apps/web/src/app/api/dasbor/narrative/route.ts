import { connection } from "next/server";
import { customerIdFromSessionToken } from "@/auth/session";
import { readSessionToken } from "@/auth/request-session";
import { withCustomer } from "@/db/migrate";
import { withClient } from "@/db/pg";
import { preparePantauNarrativeState } from "@/monitor/pantau-narrative/api";
import { pantauNarrativeUiEnabled } from "@/monitor/pantau-narrative/feature";
import { loadWorkspace } from "@/monitor/load";
import { readLimits } from "@/projects/schedules";

function errorResponse(status: number, error: string): Response {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: Request): Promise<Response> {
  await connection();
  if (!pantauNarrativeUiEnabled()) return errorResponse(404, "not_found");
  const token = await readSessionToken();
  if (!token) return errorResponse(401, "unauthenticated");
  const url = new URL(request.url);
  const projectId = url.searchParams.get("proyek")?.trim() ?? "";
  if (!projectId) return errorResponse(400, "invalid");
  const rangeValue = url.searchParams.get("rentang") ?? undefined;
  const sourceValue = url.searchParams.get("sumber") ?? undefined;
  const now = new Date();
  const payload = await withClient(async (db) => {
    let customerId: string;
    try {
      customerId = await customerIdFromSessionToken(db, token);
    } catch {
      return { kind: "auth" as const };
    }
    const workspace = await withCustomer(db, customerId, () =>
      loadWorkspace(db, customerId, projectId, now, readLimits()),
    );
    const project = workspace.project;
    if (workspace.projectMissing || !project) return { kind: "missing" as const };
    const row = await withCustomer(db, customerId, () =>
      preparePantauNarrativeState(db, customerId, projectId, {
        brandName: project.name,
        mentions: workspace.mentions,
        rangeValue,
        sourceValue,
        now,
        variantRoles: workspace.keywordRoles,
        showTopicCounts: workspace.topicLabels.length > 0,
      }),
    );
    return {
      kind: "ok" as const,
      body: {
        status: row.status,
        failureCode: row.failureCode,
        displayBody: row.displayBody,
        reviewedAt: row.reviewedAt,
      },
    };
  });
  if (payload.kind === "auth") return errorResponse(401, "unauthenticated");
  if (payload.kind === "missing") return errorResponse(404, "not_found");
  return Response.json(payload.body, { status: 200, headers: { "Cache-Control": "no-store" } });
}