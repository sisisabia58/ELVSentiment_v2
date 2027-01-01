import { Suspense } from "react";
import { refresh } from "next/cache";
import { withSessionDeps } from "@/auth/request-session";
import { CollectionView } from "@/components/monitor/collection-view";
import { runNowAction } from "@/app/dasbor/actions";
import { readLimits } from "@/projects/schedules";
import { pantauGoogleNewsSourceFilterVisible, SOURCES_UNAVAILABLE_COPY, selectedSourcesReady } from "@/monitor/load";
import { parseRangeKey } from "@/monitor/range";
import { pantauWindowFromQuery } from "@/monitor/links";
import { requireWorkspace } from "@/monitor/session-page";

type Filters = { proyek?: string; rentang?: string; sumber?: string; source?: string };

async function Body({ searchParams }: { searchParams: Promise<Filters> }) {
  const filters = await searchParams;
  const pantauWindow = pantauWindowFromQuery(filters);
  const { now, workspace } = await requireWorkspace(filters.proyek);
  const projectId = workspace.project?.id ?? "";
  async function runNow(): Promise<{ ok: boolean; error?: string }> {
    "use server";
    if (!projectId) return { ok: false };
    const result = await withSessionDeps((deps) => runNowAction(projectId, deps));
    refresh();
    if (!result.ok && result.reason === "sources_unavailable") return { ok: false, error: SOURCES_UNAVAILABLE_COPY };
    return { ok: result.ok };
  }
  const sourcesReady = workspace.project ? selectedSourcesReady(workspace.project.sources, workspace.sources) : false;
  const showGoogleNewsSourceFilter = pantauGoogleNewsSourceFilterVisible(workspace.sources);
  const range = parseRangeKey(filters.rentang);
  return (
    <CollectionView
      workspace={workspace}
      now={now.toISOString()}
      staleSeconds={readLimits().workerHeartbeatStaleSeconds}
      onRun={runNow}
      runNote={workspace.project && !sourcesReady ? SOURCES_UNAVAILABLE_COPY : null}
      pantauWindow={pantauWindow}
      range={range}
      source={filters.sumber ?? ""}
      showGoogleNewsSourceFilter={showGoogleNewsSourceFilter}
    />
  );
}

export default function Page({ searchParams }: { searchParams: Promise<Filters> }) {
  return (
    <Suspense fallback={null}>
      <Body searchParams={searchParams} />
    </Suspense>
  );
}
