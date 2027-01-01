import { NEGATIVE_TRIGGER_PHRASES_LABEL } from "@/monitor/negative-trigger-phrases";
import type { NegativeTriggerHighlight } from "./report-export-data";

export const NEGATIVE_TRIGGER_EMPTY_COPY =
  "Tidak ada frasa pemicu pada sebutan negatif dalam rentang ini";

export type NegativeTriggerReportLine = {
  headline: string;
  phraseLine: string;
};

function topicPrefix(label: string | null): string {
  return label ? `${label} · ` : "";
}

export function negativeTriggerReportLines(
  rows: readonly NegativeTriggerHighlight[],
): NegativeTriggerReportLine[] {
  return rows.map((row) => ({
    headline: `${topicPrefix(row.topicLabel)}${row.excerpt}`,
    phraseLine: row.phrases.join(", "),
  }));
}

export function negativeTriggerPreviewLines(rows: readonly NegativeTriggerHighlight[]): string {
  if (rows.length === 0) return NEGATIVE_TRIGGER_EMPTY_COPY;
  return negativeTriggerReportLines(rows)
    .map((line) => `${line.headline}: ${line.phraseLine}`)
    .join(" · ");
}

export function negativeTriggerSectionTitle(): string {
  return NEGATIVE_TRIGGER_PHRASES_LABEL;
}