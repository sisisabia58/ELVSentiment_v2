import { Suspense } from "react";
import { MentionsScreen } from "@/components/monitor/mentions-view";
import { withClient } from "@/db/pg";
import { crisisEvidenceMentionIds, parseCrisisEvidenceFilter } from "@/monitor/crisis-evidence-filter";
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
};

async function Body({ searchParams }: { searchParams: Promise<Filters> }) {
  const filters = await searchParams;
  const { customerId, now, workspace } = await requireWorkspace(filters.proyek);
  const buktiKrisis = parseCrisisEvidenceFilter(filters.bukti_krisis);
  let crisisEvidenceIds: readonly string[] | null = null;
  if (buktiKrisis && workspace.project) {
    const source = parsePantauSourceFilter(filters.sumber);
    const stored = await withClient((db) => loadProjectTopicCrisis(db, customerId, workspace.project!.id));
    crisisEvidenceIds = crisisEvidenceMentionIds({
      mentions: workspace.mentions,
      topik: filters.topik ?? "",
      topicLabels: workspace.topicLabels,
      stored,
      windowEnd: now,
      source: source === "all" ? undefined : source,
    });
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
