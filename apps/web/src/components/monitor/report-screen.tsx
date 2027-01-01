"use client";

import { useMemo, useState } from "react";
import type { ReportExportDataV1 } from "@/report/report-export-data";
import { formatNumber } from "@/monitor/format";
import { projectHref, type PantauWindow } from "@/monitor/links";
import type { Workspace } from "@/monitor/load";
import { pantauNarrativeUiEnabled } from "@/monitor/pantau-narrative/feature";
import { crisisPreviewCardBody, CRISIS_SECTION_TITLE } from "@/report/crisis-presentation";
import { negativeTriggerPreviewLines } from "@/report/negative-trigger-presentation";
import { PantauNarrativePanel } from "./pantau-narrative-panel";
import { EmptyState, PageHeader, Panel } from "./bits";
import { RangeSourceLinks } from "./range-source-links";
import { Frame } from "./shell";

function sectionCards(data: ReportExportDataV1, showTopics: boolean, crisisTopicsEmptyCopy: string) {
  const cards = [
    { title: "Sampul", body: data.snapshot.brandName },
    { title: "Tren sebutan", body: `${data.snapshot.trend.length} titik data` },
    {
      title: "Topik utama",
      body: showTopics
        ? data.snapshot.topics.slice(0, 3).map((topic) => `${topic.label} (${topic.count})`).join(" · ") || "—"
        : "Daftar topik belum disetujui untuk lens ini.",
    },
    {
      title: CRISIS_SECTION_TITLE,
      body: crisisPreviewCardBody(data.crisis, showTopics, crisisTopicsEmptyCopy),
    },
    {
      title: "Pangsa sumber terkumpul",
      body: data.snapshot.shareOfCollectedMentions.map((row) => `${row.source} ${row.percent}%`).join(" · ") || "—",
    },
    {
      title: "Sentimen",
      body: [
        `Positif ${data.snapshot.totals.positif} · Netral ${data.snapshot.totals.netral} · Negatif ${data.snapshot.totals.negatif}`,
        negativeTriggerPreviewLines(data.negativeTriggerHighlights),
      ].join(" · "),
    },
  ];
  if (data.comparison && data.comparison.shareOfCollected.length > 0) {
    cards.push({
      title: "Perbandingan pesaing",
      body: data.comparison.shareOfCollected
        .map((row) => `${row.percent}%`)
        .join(" · "),
    });
  } else {
    cards.push({ title: "Perbandingan pesaing", body: "Tidak ada kata kunci pesaing — bagian ini dihilangkan dari PDF." });
  }
  return cards;
}

export function ReportScreen(props: {
  workspace: Workspace;
  exportData: ReportExportDataV1 | null;
  range: string;
  source: string;
  crisisTopicsEmptyCopy: string;
  showGoogleNewsSourceFilter: boolean;
  logout?: React.ReactNode;
  pantauWindow?: PantauWindow;
}) {
  const projectId = props.workspace.project?.id ?? null;
  const [downloading, setDownloading] = useState(false);
  const showTopics = props.workspace.topicLabels.length > 0;
  const cards = props.exportData
    ? sectionCards(props.exportData, showTopics, props.crisisTopicsEmptyCopy)
    : [];
  const showUnreviewed =
    props.exportData?.narrative.displayBody &&
    props.exportData.narrative.displayBody.trim().length > 0 &&
    props.exportData.narrative.reviewedAt === null;
  const pdfHref = useMemo(() => {
    if (!projectId) return "";
    return projectHref("/api/laporan/pdf", projectId, { rentang: props.range, sumber: props.source || undefined });
  }, [projectId, props.range, props.source]);

  async function downloadPdf() {
    if (!pdfHref) return;
    setDownloading(true);
    try {
      const response = await fetch(pdfHref, { credentials: "same-origin" });
      if (!response.ok) return;
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `laporan-${props.range}.pdf`;
      anchor.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Frame active="/laporan" workspace={props.workspace} logout={props.logout} pantauWindow={props.pantauWindow}>
      <PageHeader
        title="Laporan"
        subtitle="Ekspor PDF vector dari angka yang sama dengan Ringkasan Pantau. Narasi Gemini dapat ditinjau sebelum dibagikan."
      />
      {!props.workspace.project ? (
        <EmptyState title="Belum ada proyek." body="Buat proyek untuk mengekspor laporan." />
      ) : !props.exportData ? (
        <EmptyState title="Data belum tersedia." body="Kumpulkan sebutan terlebih dahulu." />
      ) : (
        <div className="mt-5 space-y-4">
          <RangeSourceLinks
            projectId={projectId}
            range={props.range}
            source={props.source}
            basePath="/laporan"
            showGoogleNewsSourceFilter={props.showGoogleNewsSourceFilter}
          />
          {showUnreviewed ? (
            <p className="rounded-lg border border-warning bg-warning-bg px-3 py-2 text-sm text-warning" role="status">
              Belum ditinjau — narasi akan ditandai di PDF hingga Anda menandai sudah ditinjau.
            </p>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((card) => (
              <Panel key={card.title} title={card.title}>
                <p className="text-sm text-muted-foreground">{card.body}</p>
              </Panel>
            ))}
          </div>
          <Panel title="Narasi ringkasan" subtitle="Dihasilkan dari angka terkumpul (Gemini)">
            <PantauNarrativePanel
              projectId={projectId!}
              range={props.range}
              source={props.source}
              enabled={pantauNarrativeUiEnabled()}
            />
          </Panel>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={!projectId || downloading}
              className="min-h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
              data-testid="unduh-pdf"
              data-pdf-href={pdfHref}
              onClick={() => void downloadPdf()}
            >
              {downloading ? "Menyiapkan…" : "Unduh PDF"}
            </button>
            <p className="self-center text-xs text-muted-foreground">
              Skor {props.exportData.dashboard.score === null ? "—" : formatNumber(props.exportData.dashboard.score)} ·{" "}
              {props.exportData.dashboard.includedBucket} sebutan dihitung
            </p>
          </div>
        </div>
      )}
    </Frame>
  );
}