import Link from "next/link";
import { LogoutForm } from "@/components/logout-form";
import { formatNumber, formatRelative, formatWib, formatWibClock } from "@/monitor/format";
import { storyOutletLabel } from "@/monitor/story-cluster";
import { dedupeStoryMentions } from "@/monitor/story-dedupe";
import { mentionMatchesPantauSourceFilter } from "@/monitor/source-filter";
import { SOURCE_NAME, type SourceId } from "@/monitor/sources";
import { projectHref, type PantauWindow } from "@/monitor/links";
import {
  pantauGoogleNewsSourceFilterVisible,
  selectedSourcesReady,
  unavailableSourceFilterEmptyCopy,
  type Workspace,
} from "@/monitor/load";
import type { PresentedMention, Sentiment } from "@/monitor/present";
import { ISSUE_CATEGORY_LABEL, SENTIMENT_LABEL, TRIAGE_STATUS_LABEL, UNCERTAIN_LABEL } from "@/monitor/present";
import { inWindow, parseRangeKey, rangeWindow, windowTimestamp } from "@/monitor/range";
import {
  competitorKeywords,
  hasCompetitorKeyword,
  mentionMatchesEntityFilter,
  parseEntitasFilter,
} from "@/monitor/entity-attribution";
import { crisisEvidenceIdSet } from "@/monitor/crisis-evidence-filter";
import type { TopicCrisisView } from "@/monitor/crisis-load";
import {
  mentionMatchesStatusIsuFilter,
  STATUS_ISU_FILTER_LABEL,
  topicIdsAtStatusIsuLevel,
  type StatusIsuListFilter,
} from "@/monitor/crisis-status-filter";
import {
  mentionMatchesTextMatchFilter,
  parseTextMatchFilter,
  TEXT_MATCH_LABEL,
  textMatchCountsDeduped,
  type TextMatchFilter,
} from "@/monitor/relevance";
import { mentionMatchesAdaFrasaPemicuFilter, mentionMatchesFrasaDrilldown } from "@/monitor/negative-trigger-phrases";
import { emptyCollectionBody } from "@/monitor/copy";
import { EmptyState, ManualRouteTag, NegativeTriggerPhrases, PageHeader, Panel, SentimentTag, SourceMark } from "./bits";
import { ReviewForm } from "./review-form";
import { Frame } from "./shell";
import { TextMatchSummary } from "./text-match-summary";

const PAGE_SIZE = 10;

export function MentionsScreen(props: {
  workspace: Workspace;
  now: string;
  mode: "sebutan" | "perlu-perhatian" | "belum-yakin";
  page: number;
  range: string;
  source: string;
  sentiment?: string;
  query: string;
  reviewId?: string;
  topik?: string;
  entitas?: string;
  kataKunci?: string;
  cocokTeks?: string;
  buktiKrisis?: boolean;
  crisisEvidenceIds?: readonly string[] | null;
  adaFrasaPemicu?: boolean;
  frasa?: string | null;
  statusIsu?: StatusIsuListFilter | null;
  crisisViews?: readonly TopicCrisisView[];
  pantauWindow?: PantauWindow;
}) {
  const projectId = props.workspace.project?.id ?? null;
  const rangeKey = parseRangeKey(props.range);
  const window = rangeWindow(rangeKey, new Date(props.now));
  const showMixed = props.workspace.mentions.some((mention) => mention.sentiment === "mixed");
  const sentiment = props.sentiment === "positive" || props.sentiment === "neutral" || props.sentiment === "negative" || (showMixed && props.sentiment === "mixed") ? props.sentiment : "";
  const entitas = parseEntitasFilter(props.entitas);
  const cocokTeks = parseTextMatchFilter(props.cocokTeks);
  const crisisIdSet =
    props.buktiKrisis && props.mode === "sebutan" ? crisisEvidenceIdSet(props.crisisEvidenceIds ?? []) : null;
  const statusIsu = props.statusIsu ?? null;
  const statusIsuTopicIds =
    props.mode === "sebutan" && statusIsu
      ? topicIdsAtStatusIsuLevel(props.crisisViews ?? [], statusIsu)
      : null;
  const rows = rowsFor(props.workspace, props.mode, props.source, sentiment, window.start, window.end, {
    topik: props.topik ?? "",
    entitas,
    kataKunci: props.kataKunci ?? "",
    cocokTeks,
    crisisEvidenceIds: crisisIdSet,
    adaFrasaPemicu: props.adaFrasaPemicu ?? false,
    frasa: props.frasa ?? null,
    statusIsuTopicIds,
  });
  const searched = props.query
    ? rows.filter((row) => row.excerpt.toLocaleLowerCase("id-ID").includes(props.query.toLocaleLowerCase("id-ID")))
    : rows;
  const includedBucket = dedupeStoryMentions(searched.filter((mention) => mention.bucket === "included")).length;
  const totalPages = Math.max(1, Math.ceil(searched.length / PAGE_SIZE));
  const page = Math.min(props.page, totalPages);
  const slice = searched.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const review = props.reviewId ? props.workspace.mentions.find((mention) => mention.id === props.reviewId) ?? null : null;
  const textMatch = textMatchCountsDeduped(searched);
  const missingReview = Boolean(props.reviewId) && !review;
  const filtersActive =
    Boolean(props.query) ||
    Boolean(props.source) ||
    Boolean(sentiment) ||
    Boolean(props.topik) ||
    Boolean(entitas) ||
    Boolean(props.kataKunci) ||
    Boolean(cocokTeks) ||
    Boolean(props.buktiKrisis) ||
    Boolean(props.adaFrasaPemicu) ||
    Boolean(props.frasa) ||
    Boolean(statusIsu) ||
    rangeKey !== "7";
  const listHref = projectHref(pathFor(props.mode), projectId, {
    rentang: rangeKey,
    sumber: props.source || undefined,
    sentimen: sentiment || undefined,
    q: props.query || undefined,
    topik: props.topik || undefined,
    entitas: entitas || undefined,
    kata_kunci: props.kataKunci || undefined,
    cocok_teks: cocokTeks || undefined,
    bukti_krisis: props.buktiKrisis ? "1" : undefined,
    ada_frasa_pemicu: props.adaFrasaPemicu ? "1" : undefined,
    frasa: props.frasa || undefined,
    status_isu: statusIsu || undefined,
    halaman: page > 1 ? String(page) : undefined,
  });
  const textMatchLinks =
    props.mode === "sebutan"
      ? textMatchSummaryLinks(
          projectId,
          rangeKey,
          props.source,
          sentiment,
          props.query,
          props.topik ?? "",
          entitas,
          props.kataKunci ?? "",
          props.buktiKrisis ?? false,
          props.adaFrasaPemicu ?? false,
          props.frasa ?? null,
          statusIsu,
        )
      : undefined;
  const title = props.mode === "sebutan" ? "Sebutan" : props.mode === "perlu-perhatian" ? "Perlu perhatian" : "Belum yakin";
  const subtitle =
    props.mode === "sebutan"
      ? "Semua sebutan yang tersimpan untuk proyek ini."
      : props.mode === "perlu-perhatian"
        ? "Sebutan yang mungkin perlu Anda periksa. Semua pemberitahuan tersedia di dasbor ini."
        : "Periksa penilaian yang masih belum pasti sebelum dimasukkan ke ringkasan.";
  const noData = props.workspace.mentions.length === 0 && props.workspace.jobs.length === 0;
  const unavailableSourceFilter = unavailableSourceFilterEmptyCopy(props.workspace.sources, props.source);
  const unavailableSourceFilterActive =
    props.mode === "sebutan" && Boolean(unavailableSourceFilter) && rows.length === 0;
  const runAvailable = props.workspace.project
    ? selectedSourcesReady(props.workspace.project.sources, props.workspace.sources)
    : false;
  const emptyCopy = unavailableSourceFilterActive && unavailableSourceFilter
    ? unavailableSourceFilter
    : noData
    ? { title: "Belum ada data.", body: emptyCollectionBody(runAvailable) }
    : props.mode === "perlu-perhatian"
      ? { title: "Tidak ada sebutan yang perlu perhatian dalam filter ini.", body: "Ubah filter atau tunggu pengumpulan berikutnya." }
      : props.mode === "belum-yakin"
        ? { title: "Tidak ada penilaian yang perlu diperiksa dalam filter ini.", body: "Penilaian yang belum pasti akan muncul di sini." }
        : searched.length === 0 && rows.length > 0
          ? { title: "Tidak ada sebutan yang sesuai dengan filter ini.", body: "Hapus filter untuk melihat sebutan lain." }
          : props.buktiKrisis
            ? {
                title: "Tidak ada sebutan yang dihitung pada aturan krisis untuk topik ini.",
                body: "Sebutan di luar jendela aturan atau di luar filter lain tidak tampil di sini.",
              }
            : statusIsu
              ? {
                  title: `Tidak ada sebutan pada topik yang saat ini ${STATUS_ISU_FILTER_LABEL[statusIsu]} pada filter ini.`,
                  body: "Ubah rentang, sumber, atau hapus filter status isu untuk melihat sebutan lain.",
                }
              : entitas === "pesaing"
                ? {
                    title: "Tidak ada sebutan pesaing yang cocok dengan filter ini.",
                    body: "Tidak ada sebutan yang cocok dengan kata kunci pesaing pada rentang ini. Ubah filter atau hapus entitas Pesaing.",
                  }
                : entitas === "merek"
                  ? {
                      title: "Tidak ada sebutan merek yang cocok dengan filter ini.",
                      body: "Ubah rentang, sumber, atau hapus filter entitas untuk melihat sebutan lain.",
                    }
              : props.adaFrasaPemicu || props.frasa
              ? {
                  title: "Tidak ada sebutan negatif dengan frasa pemicu tersimpan pada filter ini.",
                  body: "Hapus filter untuk melihat sebutan lain.",
                }
              : { title: "Belum ada sebutan yang ditemukan pada rentang ini.", body: "Ubah rentang tanggal atau jalankan pengumpulan." };

  return (
    <Frame active={props.mode === "sebutan" ? "/sebutan" : props.mode === "perlu-perhatian" ? "/perlu-perhatian" : "/belum-yakin"} workspace={props.workspace} logout={<LogoutForm />} pantauWindow={props.pantauWindow}>
      <PageHeader title={title} subtitle={props.workspace.project ? subtitle : "Belum ada proyek. Tambahkan merek untuk mulai memantau."} />
      {props.workspace.projectMissing ? (
        <div className="mt-5">
          <EmptyState
            title="Halaman tidak ditemukan atau Anda tidak memiliki akses."
            body="Kembali ke dasbor untuk membuka proyek Anda."
            action={<Link href="/dasbor" className="text-sm font-medium text-primary">Kembali ke dasbor</Link>}
          />
        </div>
      ) : !props.workspace.project ? (
        <div className="mt-5">
          <EmptyState title="Belum ada proyek." body="Tambahkan merek untuk mulai memantau." action={<Link href="/onboarding" className="text-sm font-medium text-primary">Buat proyek</Link>} />
        </div>
      ) : (
        <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className={`flex flex-col gap-4 ${review ? "hidden lg:flex" : ""}`}>
            <FilterBar
              mode={props.mode}
              projectId={projectId}
              rangeKey={rangeKey}
              source={props.source}
              sentiment={sentiment}
              showMixed={showMixed}
              query={props.query}
              topik={props.topik ?? ""}
              topicLabels={props.workspace.topicLabels}
              filtersActive={filtersActive}
              cocokTeks={cocokTeks}
              buktiKrisis={props.buktiKrisis ?? false}
              adaFrasaPemicu={props.adaFrasaPemicu ?? false}
              frasa={props.frasa ?? null}
              statusIsu={statusIsu}
              entitas={entitas}
              kataKunci={props.kataKunci ?? ""}
              hasCompetitor={hasCompetitorKeyword(props.workspace.keywordRoles)}
              showGoogleNewsSourceFilter={pantauGoogleNewsSourceFilterVisible(props.workspace.sources)}
            />
            {props.buktiKrisis ? (
              <p className="text-xs text-muted-foreground">
                Menampilkan sebutan yang dihitung pada aturan krisis untuk topik ini (jendela dan deduplikasi cerita sama dengan Ringkasan).
              </p>
            ) : null}
            {props.mode === "sebutan" && !unavailableSourceFilterActive ? (
              <p className="text-xs text-muted-foreground">{formatNumber(includedBucket)} sebutan termasuk</p>
            ) : null}
            {slice.length === 0 ? (
              <EmptyState title={emptyCopy.title} body={emptyCopy.body} />
            ) : (
              <Panel>
                <TextMatchSummary counts={textMatch} links={textMatchLinks} />
                <ul className="divide-y divide-border">
                  {slice.map((mention) => (
                    <li key={mention.id} className="py-3">
                      <MentionLine
                        mention={mention}
                        now={props.now}
                        href={projectHref(pathFor(props.mode), projectId, {
                          tinjau: mention.id,
                          rentang: rangeKey,
                          sumber: props.source || undefined,
                          sentimen: sentiment || undefined,
                          q: props.query || undefined,
                          topik: props.topik || undefined,
                          entitas: entitas || undefined,
                          kata_kunci: props.kataKunci || undefined,
                          cocok_teks: cocokTeks || undefined,
                          bukti_krisis: props.buktiKrisis ? "1" : undefined,
                          ada_frasa_pemicu: props.adaFrasaPemicu ? "1" : undefined,
                          frasa: props.frasa || undefined,
                          status_isu: statusIsu || undefined,
                        })}
                        mode={props.mode}
                        projectId={projectId}
                        rangeKey={rangeKey}
                        source={props.source}
                        sentiment={sentiment}
                        query={props.query}
                        topik={props.topik ?? ""}
                        entitas={entitas}
                        kataKunci={props.kataKunci ?? ""}
                        cocokTeks={cocokTeks}
                        buktiKrisis={props.buktiKrisis ?? false}
                        adaFrasaPemicu={props.adaFrasaPemicu ?? false}
                        statusIsu={statusIsu}
                      />
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-muted-foreground">
                  {searched.length === 0 ? "0" : `${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, searched.length)}`} dari {searched.length} sebutan
                </p>
                {totalPages > 1 ? (
                  <div className="mt-3 flex gap-3 text-sm">
                    {page > 1 ? (
                      <Link
                        href={projectHref(pathFor(props.mode), projectId, {
                          ...filterParams(props, rangeKey, sentiment, entitas, cocokTeks),
                          halaman: String(page - 1),
                        })}
                        className="font-medium text-primary"
                      >
                        Sebelumnya
                      </Link>
                    ) : null}
                    {page < totalPages ? (
                      <Link
                        href={projectHref(pathFor(props.mode), projectId, {
                          ...filterParams(props, rangeKey, sentiment, entitas, cocokTeks),
                          halaman: String(page + 1),
                        })}
                        className="font-medium text-primary"
                      >
                        Berikutnya
                      </Link>
                    ) : null}
                  </div>
                ) : null}
              </Panel>
            )}
          </div>
          {missingReview ? (
            <EmptyState title="Sebutan tidak ditemukan." body="Tautan ini tidak cocok dengan sebutan pada proyek ini." action={<Link href={listHref} className="text-sm font-medium text-primary">Kembali ke daftar</Link>} />
          ) : null}
          {review ? (
            <aside className="rounded-[14px] border border-border bg-surface p-4 shadow-card lg:sticky lg:top-4 lg:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-[15px] font-semibold">Tinjau penilaian</h2>
                  {review.manualRoute ? <div className="mt-1"><ManualRouteTag destination={review.manualRoute.destination} /></div> : null}
                </div>
                <Link href={listHref} className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center text-sm font-medium text-primary">Tutup</Link>
              </div>
              <div className="mt-4">
                <ReviewForm key={review.id} mention={review} topics={props.workspace.topicLabels} />
              </div>
            </aside>
          ) : null}
        </div>
      )}
    </Frame>
  );
}

function pathFor(mode: "sebutan" | "perlu-perhatian" | "belum-yakin"): string {
  if (mode === "perlu-perhatian") return "/perlu-perhatian";
  if (mode === "belum-yakin") return "/belum-yakin";
  return "/sebutan";
}

function filterParams(
  props: {
    source: string;
    query: string;
    topik?: string;
    entitas?: string;
    kataKunci?: string;
    buktiKrisis?: boolean;
    adaFrasaPemicu?: boolean;
    frasa?: string | null;
    statusIsu?: StatusIsuListFilter | null;
  },
  rangeKey: string,
  sentiment: string,
  entitas: "" | "merek" | "pesaing",
  cocokTeks: TextMatchFilter,
): Record<string, string | undefined> {
  return {
    rentang: rangeKey,
    sumber: props.source || undefined,
    sentimen: sentiment || undefined,
    q: props.query || undefined,
    topik: props.topik || undefined,
    entitas: entitas || undefined,
    kata_kunci: props.kataKunci || undefined,
    cocok_teks: cocokTeks || undefined,
    bukti_krisis: props.buktiKrisis ? "1" : undefined,
    ada_frasa_pemicu: props.adaFrasaPemicu ? "1" : undefined,
    frasa: props.frasa || undefined,
    status_isu: props.statusIsu || undefined,
  };
}

function textMatchSummaryLinks(
  projectId: string | null,
  rangeKey: string,
  source: string,
  sentiment: string,
  query: string,
  topik: string,
  entitas: "" | "merek" | "pesaing",
  kataKunci: string,
  buktiKrisis: boolean,
  adaFrasaPemicu: boolean,
  frasa: string | null,
  statusIsu: StatusIsuListFilter | null,
) {
  const shared = {
    rentang: rangeKey,
    sumber: source || undefined,
    sentimen: sentiment || undefined,
    q: query || undefined,
    topik: topik || undefined,
    entitas: entitas || undefined,
    kata_kunci: kataKunci || undefined,
    bukti_krisis: buktiKrisis ? "1" : undefined,
    ada_frasa_pemicu: adaFrasaPemicu ? "1" : undefined,
    frasa: frasa || undefined,
    status_isu: statusIsu || undefined,
    halaman: undefined,
  };
  return {
    candidates: projectHref("/sebutan", projectId, shared),
    literal: projectHref("/sebutan", projectId, { ...shared, cocok_teks: "cocok" }),
    unknown: projectHref("/sebutan", projectId, { ...shared, cocok_teks: "belum_pasti" }),
  };
}

function FilterBar(props: {
  mode: "sebutan" | "perlu-perhatian" | "belum-yakin";
  projectId: string | null;
  rangeKey: string;
  source: string;
  sentiment: string;
  showMixed: boolean;
  query: string;
  topik: string;
  topicLabels: readonly { id: string; label: string }[];
  filtersActive: boolean;
  cocokTeks: TextMatchFilter;
  buktiKrisis: boolean;
  adaFrasaPemicu: boolean;
  frasa: string | null;
  statusIsu: StatusIsuListFilter | null;
  entitas: "" | "merek" | "pesaing";
  kataKunci: string;
  hasCompetitor: boolean;
  showGoogleNewsSourceFilter: boolean;
}) {
  const path = pathFor(props.mode);
  const sentiments: Sentiment[] = ["positive", "neutral", "negative"];
  if (props.showMixed) sentiments.push("mixed");
  const activeTopikLabel =
    props.topik &&
    (props.topicLabels.find((topic) => topic.label === props.topik)?.label ??
      props.topicLabels.find((topic) => topic.id === props.topik)?.label ??
      props.topik);
  const href = (extra: Record<string, string | undefined>) =>
    projectHref(path, props.projectId, {
      rentang: props.rangeKey,
      sumber: props.source || undefined,
      sentimen: props.sentiment || undefined,
      q: props.query || undefined,
      topik: props.topik || undefined,
      cocok_teks: props.cocokTeks || undefined,
      bukti_krisis: props.buktiKrisis ? "1" : undefined,
      ada_frasa_pemicu: props.adaFrasaPemicu ? "1" : undefined,
      frasa: props.frasa || undefined,
      status_isu: props.statusIsu || undefined,
      entitas: props.entitas || undefined,
      kata_kunci: props.kataKunci || undefined,
      ...extra,
    });
  return (
    <div className="flex flex-col gap-3">
      {props.mode === "sebutan" ? (
        <form className="flex min-w-0 flex-wrap gap-2" action={path}>
          {props.projectId ? <input type="hidden" name="proyek" value={props.projectId} /> : null}
          <input type="hidden" name="rentang" value={props.rangeKey} />
          {props.source ? <input type="hidden" name="sumber" value={props.source} /> : null}
          {props.sentiment ? <input type="hidden" name="sentimen" value={props.sentiment} /> : null}
          {activeTopikLabel ? <input type="hidden" name="topik" value={activeTopikLabel} /> : null}
          {props.cocokTeks ? <input type="hidden" name="cocok_teks" value={props.cocokTeks} /> : null}
          {props.buktiKrisis ? <input type="hidden" name="bukti_krisis" value="1" /> : null}
          {props.adaFrasaPemicu ? <input type="hidden" name="ada_frasa_pemicu" value="1" /> : null}
          {props.frasa ? <input type="hidden" name="frasa" value={props.frasa} /> : null}
          {props.statusIsu ? <input type="hidden" name="status_isu" value={props.statusIsu} /> : null}
          {props.entitas ? <input type="hidden" name="entitas" value={props.entitas} /> : null}
          {props.kataKunci ? <input type="hidden" name="kata_kunci" value={props.kataKunci} /> : null}
          <input name="q" defaultValue={props.query} placeholder="Cari sebutan" aria-label="Cari sebutan" className="h-11 w-0 min-w-0 flex-1 rounded-lg border border-input-border bg-surface px-3 text-sm" />
          <button type="submit" className="h-11 shrink-0 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">Cari</button>
        </form>
      ) : null}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Rentang tanggal">
        {(["7", "30", "90"] as const).map((key) => (
          <Link key={key} href={href({ rentang: key, halaman: undefined })} aria-current={props.rangeKey === key ? "true" : undefined} className={`inline-flex h-11 items-center rounded-lg px-3 text-sm ${props.rangeKey === key ? "bg-info-bg font-medium text-primary" : "text-muted-foreground"}`}>
            {key} hari
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Sumber">
        <FilterChip href={href({ sumber: undefined, halaman: undefined })} current={!props.source} label="Semua sumber" />
        <FilterChip href={href({ sumber: "x", halaman: undefined })} current={props.source === "x"} label="X (Twitter)" />
        <FilterChip href={href({ sumber: "threads", halaman: undefined })} current={props.source === "threads"} label="Threads" />
        <FilterChip href={href({ sumber: "instagram", halaman: undefined })} current={props.source === "instagram"} label="Instagram" />
        <FilterChip href={href({ sumber: "tiktok", halaman: undefined })} current={props.source === "tiktok"} label="TikTok" />
        <FilterChip href={href({ sumber: "youtube", halaman: undefined })} current={props.source === "youtube"} label={SOURCE_NAME.youtube} />
        {props.showGoogleNewsSourceFilter ? (
          <FilterChip
            href={href({ sumber: "google_news", halaman: undefined })}
            current={props.source === "google_news"}
            label={SOURCE_NAME.google_news}
          />
        ) : null}
      </div>
      {props.mode === "sebutan" ? (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Sentimen">
          <FilterChip href={href({ sentimen: undefined, halaman: undefined })} current={!props.sentiment} label="Semua sentimen" />
          {sentiments.map((value) => (
            <FilterChip key={value} href={href({ sentimen: value, halaman: undefined })} current={props.sentiment === value} label={SENTIMENT_LABEL[value]} />
          ))}
        </div>
      ) : null}
      {props.mode === "sebutan" ? (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Cocok teks">
          <FilterChip href={href({ cocok_teks: undefined, halaman: undefined })} current={!props.cocokTeks} label="Semua cocok teks" />
          <FilterChip href={href({ cocok_teks: "cocok", halaman: undefined })} current={props.cocokTeks === "cocok"} label="Cocok teks" />
          <FilterChip
            href={href({ cocok_teks: "belum_pasti", halaman: undefined })}
            current={props.cocokTeks === "belum_pasti"}
            label="Belum pasti"
          />
          <FilterChip
            href={href({ cocok_teks: "tidak_cocok", halaman: undefined })}
            current={props.cocokTeks === "tidak_cocok"}
            label="Tidak cocok teks"
          />
        </div>
      ) : null}
      {props.mode === "sebutan" ? (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Frasa pemicu">
          <FilterChip
            href={href({ ada_frasa_pemicu: undefined, frasa: undefined, halaman: undefined })}
            current={!props.adaFrasaPemicu && !props.frasa}
            label="Semua"
          />
          <FilterChip
            href={href({ ada_frasa_pemicu: "1", frasa: undefined, halaman: undefined })}
            current={props.adaFrasaPemicu && !props.frasa}
            label="Ada frasa pemicu"
          />
          {props.frasa ? (
            <FilterChip
              href={href({ frasa: undefined, halaman: undefined })}
              current
              label={props.frasa}
            />
          ) : null}
        </div>
      ) : null}
      {props.mode === "sebutan" ? (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Status isu">
          <FilterChip
            href={href({ status_isu: undefined, halaman: undefined })}
            current={!props.statusIsu}
            label="Semua"
          />
          <FilterChip
            href={href({ status_isu: "waspada", halaman: undefined })}
            current={props.statusIsu === "waspada"}
            label="Waspada"
          />
          <FilterChip
            href={href({ status_isu: "crisis", halaman: undefined })}
            current={props.statusIsu === "crisis"}
            label="Krisis"
          />
        </div>
      ) : null}
      {props.mode === "sebutan" ? (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Bukti aturan">
          <FilterChip
            href={href({ bukti_krisis: undefined, halaman: undefined })}
            current={!props.buktiKrisis}
            label="Semua"
          />
          <FilterChip
            href={href({ bukti_krisis: props.buktiKrisis ? undefined : "1", halaman: undefined })}
            current={props.buktiKrisis}
            label="Bukti aturan"
          />
        </div>
      ) : null}
      {props.mode === "sebutan" && props.hasCompetitor ? (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Entitas">
          <FilterChip
            href={href({ entitas: undefined, kata_kunci: undefined, halaman: undefined })}
            current={!props.entitas}
            label="Semua"
          />
          <FilterChip
            href={href({ entitas: "merek", kata_kunci: undefined, halaman: undefined })}
            current={props.entitas === "merek"}
            label="Merek"
          />
          <FilterChip
            href={href({ entitas: "pesaing", kata_kunci: undefined, halaman: undefined })}
            current={props.entitas === "pesaing"}
            label="Pesaing"
          />
        </div>
      ) : null}
      {props.mode === "sebutan" && props.kataKunci ? (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Kata kunci">
          <FilterChip
            href={href({ kata_kunci: undefined, halaman: undefined })}
            current
            label={props.kataKunci}
          />
        </div>
      ) : null}
      {props.mode === "sebutan" && props.topicLabels.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Topik">
          <FilterChip href={href({ topik: undefined, halaman: undefined })} current={!props.topik} label="Semua topik" />
          {props.topicLabels.map((topic) => (
            <FilterChip
              key={topic.id}
              href={href({ topik: topic.label, halaman: undefined })}
              current={Boolean(activeTopikLabel && activeTopikLabel === topic.label)}
              label={topic.label}
            />
          ))}
        </div>
      ) : null}
      {props.filtersActive ? (
        <Link href={projectHref(path, props.projectId)} className="inline-flex h-11 items-center text-sm font-medium text-primary">
          Hapus filter
        </Link>
      ) : null}
    </div>
  );
}

function FilterChip(props: { href: string; current: boolean; label: string }) {
  return (
    <Link href={props.href} aria-current={props.current ? "true" : undefined} className={`inline-flex h-11 items-center rounded-full border px-3 text-sm ${props.current ? "border-primary bg-info-bg font-medium text-primary" : "border-border bg-surface text-foreground"}`}>
      {props.label}
    </Link>
  );
}

function mentionMatchesTopik(
  mention: PresentedMention,
  topik: string,
  topicLabels: readonly { id: string; label: string }[],
): boolean {
  if (!topik) return true;
  if (mention.topics.includes(topik)) return true;
  const byLabel = topicLabels.find((topic) => topic.label === topik);
  if (byLabel && mention.topics.includes(byLabel.id)) return true;
  const byId = topicLabels.find((topic) => topic.id === topik);
  if (byId && mention.topics.includes(byId.id)) return true;
  return false;
}

function rowsFor(
  workspace: Workspace,
  mode: "sebutan" | "perlu-perhatian" | "belum-yakin",
  source: string,
  sentiment: Sentiment | "",
  start: Date,
  end: Date,
  drilldown: {
    topik: string;
    entitas: "" | "merek" | "pesaing";
    kataKunci: string;
    cocokTeks: TextMatchFilter;
    crisisEvidenceIds: ReadonlySet<string> | null;
    adaFrasaPemicu: boolean;
    frasa: string | null;
    statusIsuTopicIds: ReadonlySet<string> | null;
  },
): PresentedMention[] {
  const timestamp = mode === "sebutan"
    ? windowTimestamp
    : (mention: PresentedMention) => mention.manualRoute?.routedAt ?? windowTimestamp(mention);
  const crisisOnly = drilldown.crisisEvidenceIds !== null;
  const rows = workspace.mentions.filter((mention) => {
    if (crisisOnly) {
      if (!drilldown.crisisEvidenceIds!.has(mention.id)) return false;
    } else if (!inWindow(timestamp(mention), start, end)) {
      return false;
    }
    if (!mentionMatchesPantauSourceFilter(mention.source as SourceId, source || undefined)) return false;
    if (sentiment && mention.sentiment !== sentiment) return false;
    if (mode === "sebutan" && !mentionMatchesTextMatchFilter(mention, drilldown.cocokTeks)) return false;
    if (mode === "sebutan" && drilldown.adaFrasaPemicu && !mentionMatchesAdaFrasaPemicuFilter(mention)) return false;
    if (mode === "sebutan" && drilldown.frasa && !mentionMatchesFrasaDrilldown(mention, drilldown.frasa)) return false;
    if (mode === "sebutan" && drilldown.statusIsuTopicIds !== null && !mentionMatchesStatusIsuFilter(mention, drilldown.statusIsuTopicIds)) {
      return false;
    }
    if (mode === "perlu-perhatian") return mention.needsAttention;
    if (mode === "belum-yakin") return mention.bucket === "not_sure";
    if (!mentionMatchesTopik(mention, drilldown.topik, workspace.topicLabels)) return false;
    if (drilldown.kataKunci && !(mention.matchedVariants ?? []).includes(drilldown.kataKunci)) return false;
    if (
      drilldown.entitas &&
      !mentionMatchesEntityFilter(
        mention,
        drilldown.entitas,
        workspace.keywordRoles,
        competitorKeywords(workspace.keywordRoles),
      )
    ) {
      return false;
    }
    return mention.bucket === "included" || mention.bucket === "pending" || mention.bucket === "failed" || mention.bucket === "policy_unapproved";
  });
  if (mode !== "sebutan") {
    rows.sort((left, right) => Date.parse(timestamp(right)) - Date.parse(timestamp(left)));
  }
  return rows;
}

function MentionLine(props: {
  mention: PresentedMention;
  now: string;
  href: string;
  mode: string;
  projectId: string | null;
  rangeKey: string;
  source: string;
  sentiment: string;
  query: string;
  topik: string;
  entitas: "" | "merek" | "pesaing";
  kataKunci: string;
  cocokTeks: TextMatchFilter;
  buktiKrisis: boolean;
  adaFrasaPemicu: boolean;
  statusIsu: StatusIsuListFilter | null;
}) {
  const mention = props.mention;
  const phraseHref =
    props.mode === "sebutan"
      ? (phrase: string) =>
          projectHref("/sebutan", props.projectId, {
            rentang: props.rangeKey,
            sumber: props.source || undefined,
            sentimen: props.sentiment || undefined,
            q: props.query || undefined,
            topik: props.topik || undefined,
            entitas: props.entitas || undefined,
            kata_kunci: props.kataKunci || undefined,
            cocok_teks: props.cocokTeks || undefined,
            bukti_krisis: props.buktiKrisis ? "1" : undefined,
            status_isu: props.statusIsu || undefined,
            frasa: phrase,
            halaman: undefined,
          })
      : undefined;
  return (
    <div className="flex gap-3">
      <span className="grid size-9 place-items-center rounded-full bg-surface-subtle text-xs font-semibold">{mention.initials}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px]">
          <SourceMark source={mention.source} /> <span className="font-medium">{mention.authorLabel}</span>{" "}
          <span className="text-muted-foreground">{mention.handle}</span>
        </p>
        <p className="text-xs text-muted-foreground">
          {mention.postedAt ? (
            <time dateTime={mention.postedAt}>
              {formatRelative(mention.postedAt, new Date(props.now))} · {formatWibClock(mention.postedAt)}
            </time>
          ) : (
            <span>Waktu postingan tidak tersedia · Dikumpulkan {formatWib(mention.collectedAt)}</span>
          )}
          {props.mode === "perlu-perhatian" ? <span> · {mention.attentionUnread ? "Baru" : "Sudah dilihat"}</span> : null}
          {mention.read ? <span> · Dibaca</span> : <span> · Belum dibaca</span>}
        </p>
        <p className="mt-1 line-clamp-2 text-sm leading-6">{mention.excerpt}</p>
        <NegativeTriggerPhrases phrases={mention.negativeTriggerPhrases} compact phraseHref={phraseHref} />
        {storyOutletLabel(mention.storyOutletCount) ? (
          <p className="mt-1 text-xs text-muted-foreground">{storyOutletLabel(mention.storyOutletCount)}</p>
        ) : null}
        <div className="mt-2 flex flex-wrap gap-1.5">
          <SentimentTag sentiment={mention.sentiment} />
          {mention.manualRoute ? <ManualRouteTag destination={mention.manualRoute.destination} /> : null}
          <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-xs font-medium">
            {TEXT_MATCH_LABEL[mention.textMatch]}
          </span>
          {mention.needsAttention && !mention.manualRoute ? <span className="rounded-full bg-negatif-bg px-2 py-0.5 text-xs font-medium text-negatif">Perlu perhatian</span> : null}
          {mention.triage?.issueCategory ? (
            <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-xs font-medium">
              {ISSUE_CATEGORY_LABEL[mention.triage.issueCategory]}
            </span>
          ) : null}
          {mention.uncertainFields.map((field) => (
            <span key={field} className="rounded-full bg-warning-bg px-2 py-0.5 text-xs font-medium text-warning">
              {UNCERTAIN_LABEL[field]}
            </span>
          ))}
          {mention.bucket === "failed" ? <span className="text-xs text-danger">{mention.triage ? TRIAGE_STATUS_LABEL[mention.triage.status] : "Penilaian gagal"}</span> : null}
          {mention.bucket === "pending" ? <span className="text-xs text-info">{mention.triage ? TRIAGE_STATUS_LABEL[mention.triage.status] : "Menunggu penilaian"}</span> : null}
          {mention.bucket === "policy_unapproved" ? <span className="text-xs text-warning">Penilaian belum dipakai di ringkasan</span> : null}
          {mention.triage && mention.confirmed ? <span className="text-xs text-info">Dikonfirmasi oleh Anda</span> : null}
          {mention.corrected ? <span className="text-xs text-info">Dikoreksi oleh Anda</span> : null}
        </div>
        <Link href={props.href} className="mt-2 inline-flex min-h-11 min-w-11 items-center text-sm font-medium text-primary">
          Tinjau penilaian
        </Link>
      </div>
    </div>
  );
}
