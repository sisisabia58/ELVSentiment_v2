import type { Queryable } from "@/db/migrate";
import { buildComparisonModel, type ComparisonModel } from "@/monitor/competitor-comparison";
import { buildTopicCrisisViews, type TopicCrisisView } from "@/monitor/crisis-load";
import type { SourceKey } from "@/monitor/dashboard";
import { dashboardFor, workspaceSourcesPartial, type Workspace } from "@/monitor/load";
import { preparePantauNarrativeState } from "@/monitor/pantau-narrative/api";
import type { PantauNarrativeRow } from "@/monitor/pantau-narrative/load";
import { parsePantauSourceFilter } from "@/monitor/source-filter";
import { SOURCE_NAME } from "@/monitor/policy";
import type { PresentedMention } from "@/monitor/present";
import { isOpenUncertain } from "@/monitor/present";
import { buildRingkasanApiV1, type RingkasanApiV1 } from "@/monitor/ringkasan-api";
import { parseRangeKey, rangeWindow, type RangeKey } from "@/monitor/range";
import { includedBucketMentions } from "@/monitor/window-counts";
import { readProjectTopicCrisisMap } from "@/projects/crisis-handlers";

export type ReportExportDataV1 = RingkasanApiV1 & {
  comparison: ComparisonModel | null;
  crisis: TopicCrisisView[];
  narrative: {
    status: PantauNarrativeRow["status"];
    displayBody: string | null;
    reviewedAt: string | null;
    failureCode: string | null;
  };
  topMediaOutlets: { source: string; label: string; count: number; outletStories: number }[];
  generatedAt: string;
};

export function topMediaOutletsFromMentions(
  mentions: readonly PresentedMention[],
  range: RangeKey,
  source: SourceKey,
  now: Date,
): ReportExportDataV1["topMediaOutlets"] {
  const window = rangeWindow(range, now);
  const included = includedBucketMentions(mentions, window.start, window.end, source);
  const bySource = new Map<string, { count: number; outletStories: number }>();
  for (const mention of included) {
    const current = bySource.get(mention.source) ?? { count: 0, outletStories: 0 };
    current.count += 1;
    if (mention.storyOutletCount >= 2) current.outletStories += 1;
    bySource.set(mention.source, current);
  }
  return [...bySource.entries()]
    .map(([sourceId, stats]) => ({
      source: sourceId,
      label: SOURCE_NAME[sourceId as keyof typeof SOURCE_NAME] ?? sourceId,
      count: stats.count,
      outletStories: stats.outletStories,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
}

export type ReportFilters = { rentang?: string; sumber?: string };

/** Must run inside an active `withCustomer` transaction (no nested tenant wrappers). */
export async function buildReportExportData(
  db: Queryable,
  customerId: string,
  workspace: Workspace,
  filters: ReportFilters,
  now: Date,
): Promise<ReportExportDataV1 | null> {
  const project = workspace.project;
  if (!project) return null;
  const range = parseRangeKey(filters.rentang);
  const sourceKey = parsePantauSourceFilter(filters.sumber);
  const model = dashboardFor(workspace, filters.rentang, filters.sumber, now);
  const ringkasan = buildRingkasanApiV1({
    mentions: workspace.mentions,
    range,
    source: sourceKey,
    now,
    brandName: project.name,
    lens: workspace.lens,
    projectId: project.id,
    variantRoles: workspace.keywordRoles,
    showTopicCounts: workspace.topicLabels.length > 0,
    topicLabels: workspace.topicLabels,
    attentionUnread: workspace.mentions.filter((mention) => mention.attentionUnread).length,
    uncertainOpen: workspace.mentions.filter(isOpenUncertain).length,
    partial: workspaceSourcesPartial(workspace.sources),
  });
  const topicLabelById = Object.fromEntries(workspace.topicLabels.map((topic) => [topic.id, topic.label]));
  const comparison = workspace.comparisonEnabled
    ? buildComparisonModel({
        mentions: workspace.mentions,
        range,
        source: filters.sumber ?? "",
        now,
        variantRoles: workspace.keywordRoles,
        brandName: project.name,
        topicLabelById,
      })
    : null;
  const crisisStored = await readProjectTopicCrisisMap(db, project.id);
  const crisis = buildTopicCrisisViews({
    mentions: workspace.mentions,
    topicLabels: workspace.topicLabels,
    stored: crisisStored,
    windowEnd: now,
    source: sourceKey === "all" ? undefined : sourceKey,
  });
  const narrativeRow = await preparePantauNarrativeState(db, customerId, project.id, {
    brandName: project.name,
    mentions: workspace.mentions,
    rangeValue: filters.rentang,
    sourceValue: filters.sumber,
    now,
    variantRoles: workspace.keywordRoles,
    showTopicCounts: workspace.topicLabels.length > 0,
  });
  return {
    ...ringkasan,
    comparison,
    crisis,
    narrative: {
      status: narrativeRow.status,
      displayBody: narrativeRow.displayBody,
      reviewedAt: narrativeRow.reviewedAt,
      failureCode: narrativeRow.failureCode,
    },
    topMediaOutlets: topMediaOutletsFromMentions(workspace.mentions, range, sourceKey, now),
    generatedAt: now.toISOString(),
  };
}