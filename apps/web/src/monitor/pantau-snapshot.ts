import { createHash } from "node:crypto";
import { buildDashboard, type SourceKey } from "./dashboard";
import type { PresentedMention } from "./present";
import type { RangeKey } from "./range";
import type { KeywordRole } from "../domain/keyword-role";
import { brandShareDenominator } from "./brand-sov";
import { includedBucketMentions } from "./window-counts";

export type PantauAggregateSnapshotV1 = {
  version: 1;
  brandName: string;
  score: number | null;
  totals: { positif: number; netral: number; negatif: number; total: number };
  includedBucket: number;
  brandShareDenominator: number;
  topics: { label: string; count: number }[];
  trend: {
    date: string;
    positif: number | null;
    netral: number | null;
    negatif: number | null;
    total: number | null;
    score: number | null;
  }[];
  shareOfCollectedMentions: { source: string; count: number; percent: number }[];
  attentionInRange: number;
  uncertainInRange: number;
  comparison: {
    score: number | null;
    mentions: number | null;
    attention: number | null;
    uncertain: number | null;
  };
};

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`).join(",")}}`;
}

export function snapshotHash(snapshot: PantauAggregateSnapshotV1): string {
  return createHash("sha256").update(stableStringify(snapshot)).digest("hex");
}

export function buildPantauAggregateSnapshot(input: {
  mentions: readonly PresentedMention[];
  range: RangeKey;
  source: SourceKey;
  now: Date;
  brandName: string;
  attentionUnread?: number;
  uncertainOpen?: number;
  partial?: boolean;
  variantRoles?: Readonly<Record<string, KeywordRole>>;
  showTopicCounts?: boolean;
  topicLabels?: readonly { id: string; label: string }[];
}): PantauAggregateSnapshotV1 {
  const dashboard = buildDashboard({
    mentions: input.mentions,
    range: input.range,
    source: input.source,
    now: input.now,
    attentionUnread: input.attentionUnread ?? 0,
    uncertainOpen: input.uncertainOpen ?? 0,
    partial: input.partial ?? false,
    showTopicCounts: input.showTopicCounts,
    topicLabels: input.topicLabels,
  });
  const included = includedBucketMentions(
    input.mentions,
    dashboard.window.start,
    dashboard.window.end,
    input.source,
  );
  const bySource = new Map<string, number>();
  for (const mention of included) {
    bySource.set(mention.source, (bySource.get(mention.source) ?? 0) + 1);
  }
  const bucket = dashboard.includedBucket;
  const shareDenominator = brandShareDenominator(included, input.variantRoles ?? {});
  const shareOfCollectedMentions = [...bySource.entries()]
    .map(([source, count]) => ({
      source,
      count,
      percent: shareDenominator === 0 ? 0 : Math.round((100 * count) / shareDenominator),
    }))
    .sort((left, right) => right.count - left.count || left.source.localeCompare(right.source, "id"));

  return {
    version: 1,
    brandName: input.brandName,
    score: dashboard.score.kind === "score" ? dashboard.score.value : null,
    totals: dashboard.totals,
    includedBucket: bucket,
    brandShareDenominator: shareDenominator,
    topics: dashboard.topics.slice(0, 8),
    trend: dashboard.points.map((point) => ({
      date: point.date,
      positif: point.positif,
      netral: point.netral,
      negatif: point.negatif,
      total: point.total,
      score: point.score,
    })),
    shareOfCollectedMentions,
    attentionInRange: dashboard.attentionInRange,
    uncertainInRange: dashboard.uncertainInRange,
    comparison: dashboard.comparison,
  };
}