import { Suspense } from "react";
import { MentionsScreen } from "@/components/monitor/mentions-view";
import { withClient } from "@/db/pg";
import { buildTopicCrisisViews } from "@/monitor/crisis-load";
import { crisisEvidenceMentionIds, parseCrisisEvidenceFilter } from "@/monitor/crisis-evidence-filter";
import { parseStatusIsuFilter } from "@/monitor/crisis-status-filter";
import { pantauWindowFromQuery } from "@/monitor/links";
import { requireWorkspace } from "@/monitor/session-page";
import { parsePantauSourceFilter } from "@/monitor/source-filter";
import { parseAdaFrasaPemicuFilter, parseFrasaDrilldownFilter } from "@/monitor/negative-trigger-phrases";
import { loadProjectTopicCrisis } from "@/projects/crisis-handlers";

type Filters = {
  proyek?: string;
  rentang?: string;
  sumber?: string;
  sentimen?: string;
  q?: string;
  halaman?: string;
  tinjau?: string;
  topik?: string;
  entitas?: string;
  kata_kunci?: string;
  cocok_teks?: string;
  bukti_krisis?: string;
  ada_frasa_pemicu?: string;
  frasa?: string;
  status_isu?: string;
};

async function Body({ searchParams }: { searchParams: Promise<Filters> }) {
  const filters = await searchParams;
  const pantauWindow = pantauWindowFromQuery(filters);
  const { customerId, now, workspace } = await requireWorkspace(filters.proyek);
  const buktiKrisis = parseCrisisEvidenceFilter(filters.bukti_krisis);
  const sourceKey = parsePantauSourceFilter(filters.sumber);
  const sourceForCrisis = sourceKey === "all" ? undefined : sourceKey;
  let crisisEvidenceIds: readonly string[] | null = null;
  let crisisViews: ReturnType<typeof buildTopicCrisisViews> = [];
  if (workspace.project) {
    const stored = await withClient((db) => loadProjectTopicCrisis(db, customerId, workspace.project!.id));
    crisisViews = buildTopicCrisisViews({
      mentions: workspace.mentions,
      topicLabels: workspace.topicLabels,
      stored,
      windowEnd: now,
      source: sourceForCrisis,
    });
    if (buktiKrisis) {
      crisisEvidenceIds = crisisEvidenceMentionIds({
        mentions: workspace.mentions,
        topik: filters.topik ?? "",
        topicLabels: workspace.topicLabels,
        stored,
        windowEnd: now,
        source: sourceForCrisis,
      });
    }
  }
  return (
    <MentionsScreen
      workspace={workspace}
      now={now.toISOString()}
      mode="sebutan"
      page={positive(filters.halaman)}
      range={filters.rentang ?? "7"}
      source={filters.sumber ?? ""}
      sentiment={filters.sentimen}
      query={filters.q ?? ""}
      reviewId={filters.tinjau}
      topik={filters.topik}
      entitas={filters.entitas}
      kataKunci={filters.kata_kunci}
      cocokTeks={filters.cocok_teks}
      buktiKrisis={buktiKrisis}
      crisisEvidenceIds={crisisEvidenceIds}
      adaFrasaPemicu={parseAdaFrasaPemicuFilter(filters.ada_frasa_pemicu)}
      frasa={parseFrasaDrilldownFilter(filters.frasa)}
      statusIsu={parseStatusIsuFilter(filters.status_isu)}
      crisisViews={crisisViews}
      pantauWindow={pantauWindow}
    />
  );
}

function positive(value: string | undefined): number {
  const parsed = Number(value ?? "1");
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 1;
}

export default function Page({ searchParams }: { searchParams: Promise<Filters> }) {
  return (
    <Suspense fallback={null}>
      <Body searchParams={searchParams} />
    </Suspense>
  );
}
