import type { ProjectLens } from "@/domain/lens";
import { buildDashboard, type DashboardModel, type SourceKey } from "./dashboard";
import { buildPantauAggregateSnapshot, type PantauAggregateSnapshotV1 } from "./pantau-snapshot";
import type { PresentedMention } from "./present";
import { rangeWindow, type RangeKey } from "./range";
import type { KeywordRole } from "@/domain/keyword-role";

export type RingkasanApiV1 = {
  version: 1;
  projectId: string;
  lens: ProjectLens;
  range: RangeKey;
  source: SourceKey;
  window: { start: string; end: string; label: string };
  dashboard: {
    score: number | null;
    totals: { positif: number; netral: number; negatif: number; total: number };
    includedBucket: number;
    brandShareDenominator: number;
    attentionInRange: number;
    uncertainInRange: number;
    comparison: DashboardModel["comparison"];
  };
  snapshot: PantauAggregateSnapshotV1;
};

export function buildRingkasanApiV1(input: {
  mentions: readonly PresentedMention[];
  range: RangeKey;
  source: SourceKey;
  now: Date;
  brandName: string;
  lens: ProjectLens;
  projectId: string;
  variantRoles?: Readonly<Record<string, KeywordRole>>;
  showTopicCounts?: boolean;
  topicLabels?: readonly { id: string; label: string }[];
  attentionUnread?: number;
  uncertainOpen?: number;
  partial?: boolean;
}): RingkasanApiV1 {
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
  const snapshot = buildPantauAggregateSnapshot({
    mentions: input.mentions,
    range: input.range,
    source: input.source,
    now: input.now,
    brandName: input.brandName,
    attentionUnread: input.attentionUnread ?? 0,
    uncertainOpen: input.uncertainOpen ?? 0,
    partial: input.partial ?? false,
    variantRoles: input.variantRoles,
    showTopicCounts: input.showTopicCounts,
    topicLabels: input.topicLabels,
  });
  const window = rangeWindow(input.range, input.now);
  const score = dashboard.score.kind === "score" ? dashboard.score.value : null;
  return {
    version: 1,
    projectId: input.projectId,
    lens: input.lens,
    range: input.range,
    source: input.source,
    window: {
      start: window.start.toISOString(),
      end: window.end.toISOString(),
      label: dashboard.periodLabel,
    },
    dashboard: {
      score,
      totals: dashboard.totals,
      includedBucket: dashboard.includedBucket,
      brandShareDenominator: snapshot.brandShareDenominator,
      attentionInRange: dashboard.attentionInRange,
      uncertainInRange: dashboard.uncertainInRange,
      comparison: dashboard.comparison,
    },
    snapshot,
  };
}