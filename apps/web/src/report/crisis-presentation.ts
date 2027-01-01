import { crisisLevelLabel } from "@/domain/crisis-status";
import type { TopicCrisisView } from "@/monitor/crisis-load";
import { formatNumber } from "@/monitor/format";

export const CRISIS_SECTION_TITLE = "Status isu per topik";

export function crisisRowSummaryText(row: TopicCrisisView): string {
  if (row.ruleFired) return row.ruleSummary;
  if (row.manualStatus) return "Override manual oleh pemilik";
  return row.ruleSummary;
}

export type CrisisReportLine = {
  topicLabel: string;
  levelLabel: string;
  summary: string;
  evidenceLine: string | null;
};

export function crisisReportLines(rows: readonly TopicCrisisView[]): CrisisReportLine[] {
  return rows.map((row) => ({
    topicLabel: row.topicLabel,
    levelLabel: crisisLevelLabel(row.level),
    summary: crisisRowSummaryText(row),
    evidenceLine:
      row.evidenceIds.length > 0
        ? `${formatNumber(row.evidenceIds.length)} sebutan bukti${
            row.evidenceIds.length > 50 ? " (menampilkan 50 terbaru)" : ""
          }`
        : null,
  }));
}

export function crisisPreviewCardBody(
  rows: readonly TopicCrisisView[],
  showTopics: boolean,
  topicsEmptyCopy: string,
): string {
  if (!showTopics || rows.length === 0) {
    return topicsEmptyCopy;
  }
  return crisisReportLines(rows)
    .map((line) => `${line.topicLabel}: ${line.levelLabel} — ${line.summary}`)
    .join(" · ");
}