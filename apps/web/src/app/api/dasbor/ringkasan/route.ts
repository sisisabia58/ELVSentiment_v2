import { connection } from "next/server";
import { customerIdFromSessionToken } from "@/auth/session";
import { readSessionToken } from "@/auth/request-session";
import { withCustomer } from "@/db/migrate";
import { withClient } from "@/db/pg";
import { loadWorkspace, workspaceSourcesPartial } from "@/monitor/load";
import { buildRingkasanApiV1 } from "@/monitor/ringkasan-api";
import { isOpenUncertain } from "@/monitor/present";
import { parsePantauSourceFilter } from "@/monitor/source-filter";
import { parseRangeKey } from "@/monitor/range";
import { readLimits } from "@/projects/schedules";

function errorResponse(status: number, error: string): Response {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: Request): Promise<Response> {
  await connection();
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
    if (workspace.projectMissing || !workspace.project) return { kind: "missing" as const };
    const range = parseRangeKey(rangeValue);
    const source = parsePantauSourceFilter(sourceValue);
    const body = buildRingkasanApiV1({
      mentions: workspace.mentions,
      range,
      source,
      now,
      brandName: workspace.project.name,
      lens: workspace.lens,
      projectId: workspace.project.id,
      variantRoles: workspace.keywordRoles,
      showTopicCounts: workspace.topicLabels.length > 0,
      topicLabels: workspace.topicLabels,
      attentionUnread: workspace.mentions.filter((mention) => mention.attentionUnread).length,
      uncertainOpen: workspace.mentions.filter(isOpenUncertain).length,
      partial: workspaceSourcesPartial(workspace.sources),
    });
    return { kind: "ok" as const, body };
  });
  if (payload.kind === "auth") return errorResponse(401, "unauthenticated");
  if (payload.kind === "missing") return errorResponse(404, "not_found");
  return Response.json(payload.body, { status: 200, headers: { "Cache-Control": "no-store" } });
}