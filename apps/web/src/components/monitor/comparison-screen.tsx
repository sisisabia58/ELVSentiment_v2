import Link from "next/link";
import { comparisonEntityLabel, type ComparisonModel } from "@/monitor/competitor-comparison";
import { formatNumber } from "@/monitor/format";
import { lensDashboardCopy } from "@/monitor/policy";
import { projectHref } from "@/monitor/links";
import type { SourceId } from "@/monitor/sources";
import { SOURCE_NAME } from "@/monitor/sources";
import { EmptyState, PageHeader, Panel } from "./bits";
import { EntityTrendChart } from "./comparison-charts";
import { Frame } from "./shell";
import type { Workspace } from "@/monitor/load";

export function ComparisonScreen(props: {
  workspace: Workspace;
  model: ComparisonModel | null;
  range: string;
  source: string;
  brandName: string;
  logout?: React.ReactNode;
}) {
  const projectId = props.workspace.project?.id ?? null;
  const copy = lensDashboardCopy(props.workspace.lens);

  return (
    <Frame active="/banding" workspace={props.workspace} logout={props.logout}>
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
          <RangeSourceLinks projectId={projectId} range={props.range} source={props.source} />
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

function RangeSourceLinks(props: { projectId: string | null; range: string; source: string }) {
  const ranges = ["7", "30", "90"];
  const sources: { id: SourceId | ""; label: string }[] = [
    { id: "", label: "Semua sumber" },
    { id: "x", label: "X (Twitter)" },
    { id: "threads", label: "Threads" },
    { id: "instagram", label: "Instagram" },
    { id: "tiktok", label: "TikTok" },
    { id: "youtube", label: SOURCE_NAME.youtube },
  ];
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Rentang tanggal">
        {ranges.map((key) => (
          <Link
            key={key}
            href={projectHref("/banding", props.projectId, { rentang: key, sumber: props.source || undefined })}
            aria-current={props.range === key ? "true" : undefined}
            className={`inline-flex h-11 items-center rounded-lg px-3 text-sm ${props.range === key ? "bg-info-bg font-medium text-primary" : "text-muted-foreground"}`}
          >
            {key} hari
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Sumber">
        {sources.map((item) => (
          <Link
            key={item.label}
            href={projectHref("/banding", props.projectId, {
              rentang: props.range,
              sumber: item.id || undefined,
            })}
            aria-current={props.source === item.id ? "true" : undefined}
            className={`inline-flex h-11 items-center rounded-full border px-3 text-sm ${props.source === item.id ? "border-primary bg-info-bg font-medium text-primary" : "border-border"}`}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </div>
  );
}