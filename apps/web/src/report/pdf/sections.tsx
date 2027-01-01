import { Image, Text, View } from "@react-pdf/renderer";
import { lensLabel } from "@/domain/lens";
import { comparisonEntityLabel } from "@/monitor/competitor-comparison";
import { formatWib } from "@/monitor/format";
import type { ReportExportDataV1 } from "../report-export-data";
import { lensDashboardCopy } from "@/monitor/policy";
import { CRISIS_SECTION_TITLE, crisisReportLines } from "../crisis-presentation";
import {
  NEGATIVE_TRIGGER_EMPTY_COPY,
  negativeTriggerReportLines,
  negativeTriggerSectionTitle,
} from "../negative-trigger-presentation";
import { comparisonBarsSvg, sentimentStackSvg, trendLineSvg } from "../chart-svg";
import { pdfStyles } from "./styles";

function svgDataUri(markup: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
}

export function CoverSection({ data }: { data: ReportExportDataV1 }) {
  const showUnreviewed =
    data.narrative.displayBody && data.narrative.displayBody.trim().length > 0 && data.narrative.reviewedAt === null;
  return (
    <View>
      <Text style={pdfStyles.coverTitle}>Laporan Pantau</Text>
      <Text style={pdfStyles.coverMeta}>{data.snapshot.brandName}</Text>
      <Text style={pdfStyles.coverMeta}>{lensLabel(data.lens)}</Text>
      <Text style={pdfStyles.coverMeta}>
        Rentang {data.window.label} · {formatWib(data.generatedAt)}
      </Text>
      {data.narrative.displayBody ? (
        <View style={{ marginTop: 16 }}>
          {showUnreviewed ? <Text style={pdfStyles.badgeUnreviewed}>Belum ditinjau</Text> : null}
          <Text style={pdfStyles.body}>{data.narrative.displayBody}</Text>
        </View>
      ) : null}
    </View>
  );
}

export function TrendSection({ data }: { data: ReportExportDataV1 }) {
  const points = data.snapshot.trend.map((row) => ({
    date: row.date,
    total: row.total,
    score: row.score,
  }));
  const svg = trendLineSvg(points, { width: 480, height: 160 });
  return (
    <View>
      <Text style={pdfStyles.sectionTitle}>Tren sebutan</Text>
      <Image src={svgDataUri(svg)} style={{ width: 480, height: 160 }} />
    </View>
  );
}

export function TopIssuesSection({ data, showTopics }: { data: ReportExportDataV1; showTopics: boolean }) {
  return (
    <View>
      <Text style={pdfStyles.sectionTitle}>Topik utama</Text>
      {!showTopics ? (
        <Text style={pdfStyles.body}>
          Daftar topik untuk lens Merek &amp; Media belum disetujui. Bagian ini menampilkan sentimen dan pangsa sumber
          terkumpul.
        </Text>
      ) : data.snapshot.topics.length === 0 ? (
        <Text style={pdfStyles.body}>Tidak ada topik dalam rentang ini.</Text>
      ) : (
        data.snapshot.topics.slice(0, 8).map((topic) => (
          <Text key={topic.label} style={pdfStyles.body}>
            {topic.label}: {topic.count}
          </Text>
        ))
      )}
    </View>
  );
}

export function CrisisSection({
  data,
  showTopics,
}: {
  data: ReportExportDataV1;
  showTopics: boolean;
}) {
  return (
    <View>
      <Text style={pdfStyles.sectionTitle}>{CRISIS_SECTION_TITLE}</Text>
      {!showTopics || data.crisis.length === 0 ? (
        <Text style={pdfStyles.body}>{lensDashboardCopy(data.lens).topicsEmpty}</Text>
      ) : (
        crisisReportLines(data.crisis).map((line) => (
          <View key={line.topicLabel} style={{ marginBottom: 8 }}>
            <Text style={pdfStyles.body}>
              {line.topicLabel}: {line.levelLabel}
            </Text>
            <Text style={pdfStyles.body}>{line.summary}</Text>
            {line.evidenceLine ? <Text style={pdfStyles.body}>{line.evidenceLine}</Text> : null}
          </View>
        ))
      )}
    </View>
  );
}

export function MediaSection({ data }: { data: ReportExportDataV1 }) {
  return (
    <View>
      <Text style={pdfStyles.sectionTitle}>Pangsa sumber terkumpul</Text>
      {data.snapshot.shareOfCollectedMentions.map((row) => (
        <Text key={row.source} style={pdfStyles.body}>
          {row.source}: {row.count} ({row.percent}%)
        </Text>
      ))}
      <Text style={pdfStyles.footnote}>Pangsa dihitung dari sebutan terkumpul di ELVsentiment, bukan volume pemberitaan nasional.</Text>
      {data.topMediaOutlets.some((row) => row.outletStories >= 2) ? (
        <View style={{ marginTop: 8 }}>
          <Text style={pdfStyles.body}>Cerita lintas outlet (≥2 outlet):</Text>
          {data.topMediaOutlets
            .filter((row) => row.outletStories >= 2)
            .map((row) => (
              <Text key={row.source} style={pdfStyles.body}>
                {row.label}: {row.outletStories}
              </Text>
            ))}
        </View>
      ) : null}
    </View>
  );
}

export function SentimentSection({ data }: { data: ReportExportDataV1 }) {
  const svg = sentimentStackSvg(data.snapshot.totals, { width: 480, height: 80 });
  return (
    <View>
      <Text style={pdfStyles.sectionTitle}>Sentimen</Text>
      <Image src={svgDataUri(svg)} style={{ width: 480, height: 80 }} />
      <Text style={pdfStyles.body}>
        Skor ringkasan: {data.snapshot.score === null ? "—" : data.snapshot.score.toFixed(1)}
      </Text>
      <Text style={pdfStyles.body}>Perlu perhatian dalam rentang: {data.snapshot.attentionInRange}</Text>
      <Text style={pdfStyles.body}>Belum yakin dalam rentang: {data.snapshot.uncertainInRange}</Text>
      <View style={{ marginTop: 12 }}>
        <Text style={pdfStyles.sectionTitle}>{negativeTriggerSectionTitle()}</Text>
        {data.negativeTriggerHighlights.length === 0 ? (
          <Text style={pdfStyles.body}>{NEGATIVE_TRIGGER_EMPTY_COPY}</Text>
        ) : (
          data.negativeTriggerHighlights.map((row) => {
            const line = negativeTriggerReportLines([row])[0]!;
            return (
            <View key={row.mentionId} style={{ marginBottom: 6 }}>
              <Text style={pdfStyles.body}>{line.headline}</Text>
              <Text style={pdfStyles.body}>{line.phraseLine}</Text>
            </View>
            );
          })
        )}
      </View>
    </View>
  );
}

export function ComparisonSection({ data }: { data: ReportExportDataV1 }) {
  if (!data.comparison || data.comparison.shareOfCollected.length === 0) {
    return (
      <View>
        <Text style={pdfStyles.sectionTitle}>Perbandingan pesaing</Text>
        <Text style={pdfStyles.body}>Tidak ada kata kunci pesaing — bagian perbandingan tidak disertakan.</Text>
      </View>
    );
  }
  const entities = data.comparison.entities;
  const bars = data.comparison.shareOfCollected.map((row) => {
    const entity = entities.find((item) => item.id === row.entityId);
    const label = entity ? comparisonEntityLabel(entity) : row.entityId;
    return { label, percent: row.percent };
  });
  const svg = comparisonBarsSvg(bars, { width: 480, height: Math.max(80, bars.length * 32 + 24) });
  return (
    <View>
      <Text style={pdfStyles.sectionTitle}>Perbandingan pesaing</Text>
      <Image src={svgDataUri(svg)} style={{ width: 480, height: Math.max(80, bars.length * 32 + 24) }} />
    </View>
  );
}

export function PdfToc({ data, includeComparison }: { data: ReportExportDataV1; includeComparison: boolean }) {
  const items = [
    "Sampul",
    "Tren sebutan",
    "Topik utama",
    CRISIS_SECTION_TITLE,
    "Pangsa sumber terkumpul",
    "Sentimen",
  ];
  if (includeComparison) items.push("Perbandingan pesaing");
  else items.push("(Perbandingan pesaing — tidak ada kata kunci pesaing)");
  return (
    <View style={{ marginBottom: 12 }}>
      {items.map((item) => (
        <Text key={item} style={pdfStyles.tocItem}>
          · {item}
        </Text>
      ))}
      <Text style={pdfStyles.footnote}>{data.projectId}</Text>
    </View>
  );
}