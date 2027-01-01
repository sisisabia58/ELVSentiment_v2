import Link from "next/link";
import { parseKeywordRole, roleLabel, type KeywordRole } from "@/domain/keyword-role";
import { comparisonEntityLabel, type ComparisonModel } from "@/monitor/competitor-comparison";
import { brandKeywords, competitorKeywords } from "@/monitor/entity-attribution";
import { formatNumber } from "@/monitor/format";
import { lensDashboardCopy } from "@/monitor/policy";
import { projectHref } from "@/monitor/links";
import { EmptyState, PageHeader, Panel } from "./bits";
import { RangeSourceLinks } from "./range-source-links";
import { EntityTrendChart } from "./comparison-charts";
import { Frame } from "./shell";
import type { PantauWindow } from "@/monitor/links";
import type { Workspace } from "@/monitor/load";

function comparisonKeywordChipLabel(keyword: string, role: KeywordRole): string {
  if (role === "brand") return keyword;
  return `${keyword} (${roleLabel(role)})`;
}

function KeywordFilterChip(props: { href: string; current: boolean; label: string }) {
  return (
    <Link
      href={props.href}
      aria-current={props.current ? "true" : undefined}
      className={`inline-flex h-11 items-center rounded-full border px-3 text-sm ${props.current ? "border-primary bg-info-bg font-medium text-primary" : "border-border bg-surface text-foreground"}`}
    >
      {props.label}
    </Link>
  );
}

export function ComparisonScreen(props: {
  workspace: Workspace;
  model: ComparisonModel | null;
  range: string;
  source: string;
  focusKeyword?: string;
  brandName: string;
  logout?: React.ReactNode;
  pantauWindow?: PantauWindow;
}) {
  const projectId = props.workspace.project?.id ?? null;
  const copy = lensDashboardCopy(props.workspace.lens);

  return (
    <Frame active="/banding" workspace={props.workspace} logout={props.logout} pantauWindow={props.pantauWindow}>
      <PageHeader
        title="Banding pesaing"
        subtitle="Bandingkan tren harian dan pangsa sebutan terkumpul antara merek Anda dan kata kunci pesaing di Pengaturan."
      />
      {!props.workspace.project ? (
        <EmptyState title="Belum ada proyek." body="Buat proyek untuk membandingkan pesaing." />
      ) : !props.model ? (
        <EmptyState
          title="Belum ada kata kunci pesaing."
          body="Tambahkan setidaknya satu kata kunci peran Pesaing di pengaturan proyek."
          action={
            projectId ? (
              <Link href={projectHref(`/proyek/${projectId}/pengaturan`, null)} className="text-sm font-medium text-primary">
                Buka Pengaturan
              </Link>
            ) : null
          }
        />
      ) : (
        <div className="mt-5 space-y-4">
          <RangeSourceLinks
            projectId={projectId}
            range={props.range}
            source={props.source}
            basePath="/banding"
            kataKunci={props.focusKeyword}
          />
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Kata kunci">
            <KeywordFilterChip
              href={projectHref("/banding", projectId, {
                rentang: props.range,
                sumber: props.source || undefined,
              })}
              current={!props.focusKeyword}
              label="Semua"
            />
            {brandKeywords(props.workspace.keywordRoles).map((keyword) => {
              const role = parseKeywordRole(props.workspace.keywordRoles[keyword]);
              return (
                <KeywordFilterChip
                  key={keyword}
                  href={projectHref("/banding", projectId, {
                    rentang: props.range,
                    sumber: props.source || undefined,
                    kata_kunci: keyword,
                  })}
                  current={props.focusKeyword === keyword}
                  label={comparisonKeywordChipLabel(keyword, role)}
                />
              );
            })}
            {competitorKeywords(props.workspace.keywordRoles).map((keyword) => (
              <KeywordFilterChip
                key={keyword}
                href={projectHref("/banding", projectId, {
                  rentang: props.range,
                  sumber: props.source || undefined,
                  kata_kunci: keyword,
                })}
                current={props.focusKeyword === keyword}
                label={comparisonKeywordChipLabel(keyword, "competitor")}
              />
            ))}
          </div>
          <Panel title="Tren sebutan harian" subtitle={`Rentang ${props.range} hari · sumbu tanggal selaras`}>
            <EntityTrendChart model={props.model} />
          </Panel>
          <Panel title="Pangsa sebutan terkumpul" subtitle={copy.shareSubtitle}>
            <p className="mb-3 text-xs text-muted-foreground">Bagian dari sebutan terkumpul yang cocok dengan merek atau pesaing dalam filter ini.</p>
            <ul className="space-y-2">
              {props.model.shareOfCollected.map((row) => {
                const entity = props.model!.entities.find((item) => item.id === row.entityId);
                if (!entity) return null;
                return (
                  <li key={row.entityId} className="flex justify-between gap-3 text-sm">
                    <span>{comparisonEntityLabel(entity)}</span>
                    <span className="tabular-nums">
                      {formatNumber(row.count)} ({row.percent}%)
                    </span>
                  </li>
                );
              })}
            </ul>
          </Panel>
          <Panel title="Topik bersama" subtitle="Sebutan yang memuat topik sama, per entitas.">
            {props.model.sharedTopics.length === 0 ? (
              <p>Belum ada topik bersama dalam rentang ini.</p>
            ) : (
              <ul className="divide-y divide-border">
                {props.model.sharedTopics.map((row) => (
                  <li key={row.topicLabel} className="py-3 first:pt-0">
                    <p className="font-medium">{row.topicLabel}</p>
                    <ul className="mt-2 space-y-1 text-sm">
                      {props.model!.entities.map((entity) => (
                        <li key={entity.id} className="flex justify-between gap-3">
                          <Link
                            className="text-primary"
                            href={projectHref("/sebutan", projectId, {
                              topik: row.topicLabel,
                              entitas: entity.role === "brand" ? "merek" : "pesaing",
                              rentang: props.range,
                              sumber: props.source || undefined,
                              kata_kunci: entity.keyword,
                            })}
                          >
                            {comparisonEntityLabel(entity)}
                          </Link>
                          <span className="tabular-nums">{formatNumber(row.byEntity[entity.id] ?? 0)}</span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}
    </Frame>
  );
}