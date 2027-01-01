import type { ReactNode } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import type { ProjectLens } from "@/domain/lens";
import { emptyCollectionBody, SCORE_FORMULA_LABEL, scoringFailureCopy } from "@/monitor/copy";
import { lensDashboardCopy } from "@/monitor/policy";
import { collectionSentence, type CollectionOutcome } from "@/projects/dashboard-status";
import type { DashboardModel } from "@/monitor/dashboard";
import { formatNumber, formatWib } from "@/monitor/format";
import { pantauHandoffParams, projectHref, type PantauWindow } from "@/monitor/links";
import { SOURCE_NAME, type SourceId } from "@/monitor/onboarding-draft";
import type { PresentedMention } from "@/monitor/present";
import { SENTIMENT_LABEL } from "@/monitor/present";
import { ChangeLine, EmptyState, PageHeader, Panel, ScoreValue, SentimentTag, SourceMark, Sparkline } from "./monitor/bits";
import { CompositionChart, TrendChart, VolumeChart } from "./monitor/charts";
import { RunButton } from "./monitor/run-button";
import { LensWorkspaceShell } from "./monitor/lens-shell";
import type { TopicCrisisView } from "@/monitor/crisis-load";
import { CrisisStatusPanel } from "./monitor/crisis-status-panel";
import { DashboardNarrativeSlot } from "./monitor/dashboard-narrative-slot";
import { TextMatchSummary } from "./monitor/text-match-summary";

function sourceStateText(state: string): string {
  return state.trim() === "Tidak tersedia" ? "Status sumber: Tidak tersedia" : state;
}

export function DashboardScreen(props: {
  brandName: string | null;
  projectId?: string | null;
  from: string;
  to: string;
  source: string;
  outcome: CollectionOutcome;
  lastSuccess?: string;
  pending?: number;
  failed?: number;
  sourceState?: string;
  onRunNow: () => void | Promise<{ ok: boolean } | void>;
  logout?: ReactNode;
  collection: {
    lastSeenAt: string | null;
    now: string;
    staleSeconds: number;
    manualBlocked: boolean;
    retryAt?: string | null;
    inProgress?: boolean;
  } | null;
  accountName?: string;
  accountEmail?: string;
  initials?: string;
  projects?: { id: string; name: string; initials: string }[];
  attention?: number;
  uncertain?: number;
  model?: DashboardModel | null;
  updatedAt?: string | null;
  denied?: boolean;
  runNote?: string | null;
  sourceLines?: string[];
  cariEnabled?: boolean;
  cariAiEnabled?: boolean;
  isAdmin?: boolean;
  sources?: SourceId[];
  triageEnabled?: boolean;
  hasOlderMentions?: boolean;
  pantauNarrativeEnabled?: boolean;
  lens?: ProjectLens;
  shareOfCollectedMentions?: { source: string; count: number; percent: number }[];
  crisisRows?: TopicCrisisView[];
  comparisonEnabled?: boolean;
  topicLabelsEmpty?: boolean;
  pantauWindow?: PantauWindow;
}) {
  const copy = lensDashboardCopy(props.lens ?? "customer_voice");
  const stale =
    props.collection !== null &&
    (props.collection.lastSeenAt === null ||
      new Date(props.collection.now).getTime() - new Date(props.collection.lastSeenAt).getTime() >
        props.collection.staleSeconds * 1000);
  const projectId = props.projectId ?? null;
  const range = props.model?.range ?? "7";
  const sourceParam = props.source || undefined;
  const scoreValue = props.model?.score.kind === "score" ? props.model.score.value : null;
  const mixedInRange = props.model?.mixedInRange ?? 0;
  const included = props.model?.score.kind === "score" ? props.model.score.included : mixedInRange > 0 ? 0 : null;
  const failureCopy = scoringFailureCopy(props.failed ?? 0);
  const runAvailable = !props.runNote;
  const hasInRangeDashboardData =
    (props.model?.score.kind === "score" && props.model.score.included > 0) ||
    (props.model?.mixedInRange ?? 0) > 0;
  const showCollectionEmptyState = props.outcome === "none" && !hasInRangeDashboardData;

  return (
    <LensWorkspaceShell
      active="/dasbor"
      projectId={projectId}
      projectName={props.brandName}
      projects={props.projects ?? (props.brandName && projectId ? [{ id: projectId, name: props.brandName, initials: props.initials ?? "?" }] : [])}
      accountName={props.accountName ?? "Pemilik"}
      accountEmail={props.accountEmail ?? ""}
      initials={props.initials ?? "P"}
      attention={props.attention ?? 0}
      uncertain={props.uncertain ?? 0}
      logout={props.logout}
      searchEnabled={props.cariEnabled ?? false}
      aiEnabled={props.cariAiEnabled ?? false}
      admin={props.isAdmin ?? false}
      comparisonEnabled={props.comparisonEnabled ?? false}
      pantauWindow={props.pantauWindow}
    >
      <div className="mx-auto w-full max-w-[1320px] px-4 pb-28 pt-5 lg:px-8 lg:pt-8">
        <PageHeader
          title={props.brandName ? "Ringkasan" : "Dasbor"}
          subtitle={
            props.brandName
              ? `Gambaran sentimen percakapan tentang ${props.brandName}.`
              : "Belum ada proyek. Tambahkan merek untuk mulai memantau."
          }
          meta={props.updatedAt ? `Terakhir diperbarui ${formatWib(props.updatedAt)}` : undefined}
          actions={
            props.collection ? (
              <RunButton
                stale={stale}
                disabled={props.collection.manualBlocked || Boolean(props.runNote)}
                inProgress={props.collection.inProgress}
                retryAt={props.collection.retryAt}
                note={props.runNote}
                onRun={props.onRunNow}
              />
            ) : (
              <Link href="/onboarding" className={buttonVariants()}>
                Buat proyek
              </Link>
            )
          }
        />
        {props.denied ? (
          <div className="mt-5">
            <EmptyState
              title="Halaman tidak ditemukan atau Anda tidak memiliki akses."
              body="Kembali ke dasbor untuk membuka proyek Anda."
              action={
                <Link href="/dasbor" className={buttonVariants()}>
                  Kembali ke dasbor
                </Link>
              }
            />
          </div>
        ) : !props.brandName ? (
          <div className="mt-5">
            <EmptyState
              title="Belum ada proyek."
              body="Tambahkan merek untuk mulai memantau."
              action={
                <Link href="/onboarding" className={buttonVariants()}>
                  Siapkan pemantauan
                </Link>
              }
            />
          </div>
        ) : (
          <div className="mt-5 flex flex-col gap-4 lg:gap-5">
            <div className="flex flex-wrap items-center gap-2">
              {(["7", "30", "90"] as const).map((item) => (
                <Link
                  key={item}
                  href={projectHref("/dasbor", projectId, { rentang: item, sumber: props.source || undefined })}
                  className={
                    range === item
                      ? "inline-flex min-h-[44px] min-w-[44px] max-w-full items-center rounded-lg bg-info-bg px-3 text-sm font-medium text-primary"
                      : "inline-flex min-h-[44px] min-w-[44px] max-w-full items-center rounded-lg px-3 text-sm text-muted-foreground"
                  }
                  aria-current={range === item ? "page" : undefined}
                >
                  {item} hari
                </Link>
              ))}
              <span className="inline-flex min-h-[44px] min-w-[44px] max-w-full items-center text-sm text-muted-foreground">Sumber</span>
              <Link href={projectHref("/dasbor", projectId, { rentang: range })} className="inline-flex min-h-[44px] min-w-[44px] max-w-full items-center text-sm font-medium text-primary">
                Semua sumber
              </Link>
              {(props.sources ?? []).map((source) => (
                <Link
                  key={source}
                  href={projectHref("/dasbor", projectId, { rentang: range, sumber: source })}
                  aria-current={props.source === source ? "page" : undefined}
                  className={
                    props.source === source
                      ? "inline-flex min-h-[44px] min-w-[44px] max-w-full items-center rounded-lg bg-info-bg px-3 text-sm font-medium text-primary"
                      : "inline-flex min-h-[44px] min-w-[44px] max-w-full items-center rounded-lg px-3 text-sm text-muted-foreground"
                  }
                >
                  {source === "x" ? "X (Twitter)" : SOURCE_NAME[source]}
                </Link>
              ))}
            </div>
            {props.hasOlderMentions ? (
              <p className="text-sm text-muted-foreground">
                Tidak ada sebutan dalam {range} hari. Coba{" "}
                {(range === "7" ? ["30", "90"] : range === "30" ? ["7", "90"] : ["7", "30"]).map((item, index, list) => (
                  <span key={item}>
                    <Link
                      className="inline-flex min-h-[44px] min-w-[44px] items-center font-medium text-primary"
                      href={projectHref("/dasbor", projectId, { rentang: item, sumber: props.source || undefined })}
                    >
                      Coba {item} hari
                    </Link>
                    {index < list.length - 1 ? " atau " : ""}
                  </span>
                ))}
                .
              </p>
            ) : null}
            {showCollectionEmptyState ? (
              <EmptyState
                title="Belum ada data."
                body={emptyCollectionBody(runAvailable)}
                note="Akses sumber dikelola oleh kami. Anda tidak perlu menghubungkan akun."
              />
            ) : null}
            {projectId && props.pantauNarrativeEnabled ? (
              <DashboardNarrativeSlot
                projectId={projectId}
                range={range}
                source={props.source}
                enabled={props.pantauNarrativeEnabled}
              />
            ) : null}
            <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-4 lg:gap-5">
              <Panel>
                <p className="text-[13px] font-medium text-muted-foreground">Skor sentimen</p>
                <div className="mt-2 flex items-end justify-between gap-3">
                  <ScoreValue value={scoreValue} />
                  <Sparkline values={props.model?.points.map((point) => point.score) ?? []} className="h-9 w-24 text-primary" />
                </div>
                <details className="mt-2">
                  <summary className="inline-flex min-h-[44px] min-w-[44px] max-w-full cursor-pointer items-center text-xs text-muted-foreground">{SCORE_FORMULA_LABEL}</summary>
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">
                    Dihitung dari 100 × (positif − negatif) ÷ seluruh sebutan yang dinilai. Rentang −100 sampai +100. Ini bukan tingkat keyakinan penilaian otomatis.
                  </p>
                </details>
                {included === null ? (
                  <p className="mt-1 text-sm">Belum ada sebutan yang dinilai</p>
                ) : (
                  <p className="mt-1 text-sm tabular-nums">{formatNumber(included)} {mixedInRange > 0 ? "sebutan dalam skor" : "sebutan dinilai"}</p>
                )}
                {mixedInRange > 0 ? (
                  <p className="mt-1 text-xs text-muted-foreground">{formatNumber(mixedInRange)} sebutan campuran dapat dilihat di Sebutan.</p>
                ) : null}
                <ChangeLine change={props.model?.comparison.score ?? null} higherIsBetter periodLabel={`${range} hari sebelumnya`} unit="poin" />
              </Panel>
              <Panel>
                <p className="text-[13px] font-medium text-muted-foreground">Sebutan dinilai</p>
                <p className="mt-2 text-[32px] font-semibold leading-none tabular-nums">{included === null ? "—" : formatNumber(included)}</p>
                {props.model ? (
                  <p className="mt-2 text-xs text-muted-foreground">{formatNumber(props.model.includedBucket)} sebutan termasuk</p>
                ) : null}
                <ChangeLine change={props.model?.comparison.mentions ?? null} higherIsBetter periodLabel={`${range} hari sebelumnya`} />
              </Panel>
              <Panel>
                <p className="text-[13px] font-medium text-muted-foreground">Perlu perhatian</p>
                <p className="mt-2 text-[32px] font-semibold leading-none tabular-nums">
                  {formatNumber(props.model?.attentionInRange ?? props.attention ?? 0)}
                </p>
                <ChangeLine change={props.model?.comparison.attention ?? null} higherIsBetter={false} periodLabel={`${range} hari sebelumnya`} />
                <Link
                  className="mt-3 inline-flex min-h-[44px] min-w-[44px] max-w-full items-center text-sm font-medium text-primary"
                  href={projectHref("/perlu-perhatian", projectId, { rentang: range, sumber: sourceParam })}
                >
                  Dalam filter ini
                </Link>
              </Panel>
              <Panel>
                <p className="text-[13px] font-medium text-muted-foreground">Belum yakin</p>
                <p className="mt-2 text-[32px] font-semibold leading-none tabular-nums">
                  {formatNumber(props.model?.uncertainInRange ?? props.uncertain ?? 0)}
                </p>
                <ChangeLine change={props.model?.comparison.uncertain ?? null} higherIsBetter={false} periodLabel={`${range} hari sebelumnya`} />
                <Link
                  className="mt-3 inline-flex min-h-[44px] min-w-[44px] max-w-full items-center text-sm font-medium text-primary"
                  href={projectHref("/belum-yakin", projectId, { rentang: range, sumber: sourceParam })}
                >
                  Tinjau
                </Link>
              </Panel>
            </div>
            <Panel title="Relevansi teks">
              <TextMatchSummary
                counts={props.model?.textMatch ?? { candidates: 0, literal: 0, unknown: 0 }}
                links={
                  projectId
                    ? {
                        candidates: projectHref("/sebutan", projectId, {
                          rentang: range,
                          sumber: props.source || undefined,
                        }),
                        literal: projectHref("/sebutan", projectId, {
                          rentang: range,
                          sumber: props.source || undefined,
                          cocok_teks: "cocok",
                        }),
                        unknown: projectHref("/sebutan", projectId, {
                          rentang: range,
                          sumber: props.source || undefined,
                          cocok_teks: "belum_pasti",
                        }),
                      }
                    : undefined
                }
              />
              {props.model && props.model.unknownPostedAt > 0 ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatNumber(props.model.unknownPostedAt)} sebutan tanpa waktu posting; dihitung dalam rentang dan ringkasan berdasarkan waktu pengumpulan, bukan waktu posting.
                </p>
              ) : null}
            </Panel>
            {props.model ? (
              <div className="grid min-w-0 gap-4 xl:grid-cols-3 lg:gap-5">
                <Panel title="Tren sentimen" subtitle={props.model.periodLabel} className="xl:col-span-2">
                  <TrendChart points={props.model.points} periodLabel={props.model.periodLabel} />
                </Panel>
                <Panel title="Komposisi sentimen" subtitle="Hanya sebutan yang sudah dinilai.">
                  <CompositionChart positif={props.model.totals.positif} netral={props.model.totals.netral} negatif={props.model.totals.negatif} />
                </Panel>
              </div>
            ) : null}
            <CrisisStatusPanel
              projectId={projectId}
              topicsEmpty={props.topicLabelsEmpty === true}
              topicsEmptyCopy={copy.topicsEmpty}
              rows={props.crisisRows ?? []}
              range={range}
              source={sourceParam}
            />
            {props.model ? (
              <div className="grid min-w-0 gap-4 lg:grid-cols-2 xl:grid-cols-3 lg:gap-5">
                <Panel title="Jumlah sebutan dinilai">
                  <VolumeChart points={props.model.points} />
                </Panel>
                <Panel title={copy.topicsTitle} subtitle={copy.topicsSubtitle || undefined}>
                  {props.model.topics.length === 0 ? (
                    <p>{copy.topicsEmpty}</p>
                  ) : (
                    <ul className="space-y-2">
                      {props.model.topics.map((topic) => (
                        <li key={topic.label}>
                          <Link
                            className="flex min-h-[44px] w-full min-w-0 max-w-full items-center justify-between gap-3 text-sm"
                            href={projectHref("/sebutan", projectId, { topik: topic.label, rentang: range, sumber: sourceParam })}
                          >
                            <span className="min-w-0 break-words">{topic.label}</span>
                            <span className="tabular-nums">{formatNumber(topic.count)}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </Panel>
                <Panel title={copy.shareTitle} subtitle={copy.shareSubtitle}>
                  {props.shareOfCollectedMentions && props.shareOfCollectedMentions.length > 0 ? (
                    <ul className="space-y-2">
                      {props.shareOfCollectedMentions.map((row) => (
                        <li key={row.source} className="flex justify-between gap-3 text-sm">
                          <span>{SOURCE_NAME[row.source as SourceId] ?? row.source}</span>
                          <span className="tabular-nums">
                            {formatNumber(row.count)} ({row.percent}%)
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>Belum ada pangsa sebutan dalam filter ini.</p>
                  )}
                </Panel>
                <AttentionPreview items={props.model.attentionItems} projectId={projectId} range={range} source={sourceParam} />
              </div>
            ) : (
              <Panel title={copy.topicsTitle}>
                <p>{copy.topicsEmpty}</p>
                {copy.topicsSubtitle ? (
                  <p className="mt-2 text-sm text-muted-foreground">{copy.topicsSubtitle}</p>
                ) : null}
              </Panel>
            )}
            <Panel title="Status data">
              <p>{collectionSentence(props.outcome, props.lastSuccess ?? "")}</p>
              <p className="mt-2">{props.triageEnabled ? "Menunggu tinjauan" : "Menunggu penilaian"} {formatNumber(props.pending ?? 0)}</p>
              {failureCopy ? <p>{failureCopy}</p> : null}
              {props.sourceLines && props.sourceLines.length > 0 ? (
                props.sourceLines.map((line) => <p key={line}>{line}</p>)
              ) : (
                <p>{sourceStateText(props.sourceState ?? "")}</p>
              )}
              <Link
                className="mt-3 inline-flex min-h-[44px] min-w-[44px] max-w-full items-center text-sm font-medium text-primary"
                href={projectHref("/pengumpulan", projectId, pantauHandoffParams(props.pantauWindow))}
              >
                Lihat pengumpulan
              </Link>
            </Panel>
            <Link href={projectId ? projectHref(`/proyek/${projectId}/pengaturan`, null) : "/onboarding"} className="inline-flex min-h-[44px] min-w-[44px] max-w-full items-center text-sm font-medium text-primary">
              Ubah kata kunci merek
            </Link>
          </div>
        )}
      </div>
    </LensWorkspaceShell>
  );
}

function AttentionPreview(props: { items: PresentedMention[]; projectId: string | null; range: string; source?: string }) {
  return (
    <Panel title="Perlu perhatian" subtitle="Dalam filter ini">
      {props.items.length === 0 ? (
        <p>Tidak ada sebutan yang perlu perhatian dalam filter ini.</p>
      ) : (
        <ul className="space-y-3">
          {props.items.map((item) => (
            <li key={item.id} className="border-b border-border pb-3 last:border-0">
              <p className="text-[13px] font-medium">
                <SourceMark source={item.source} /> {item.authorLabel}
              </p>
              <p className="mt-1 line-clamp-2 text-sm">{item.excerpt}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <SentimentTag sentiment={item.sentiment} />
                {item.attentionUnread ? <span className="text-xs">Baru</span> : <span className="text-xs">Sudah dilihat</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Link
        className="mt-3 inline-flex min-h-[44px] min-w-[44px] max-w-full items-center text-sm font-medium text-primary"
        href={projectHref("/perlu-perhatian", props.projectId, { rentang: props.range, sumber: props.source })}
      >
        Lihat semua
      </Link>
      <p className="sr-only">{SENTIMENT_LABEL.negative}</p>
    </Panel>
  );
}
