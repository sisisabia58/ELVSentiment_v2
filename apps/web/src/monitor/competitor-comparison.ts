import type { KeywordRole } from "../domain/keyword-role";
import { roleLabel } from "../domain/keyword-role";
import { sentimentKey } from "./dashboard";
import {
  attributeMentionToEntities,
  BRAND_ENTITY_ID,
  competitorEntityId,
  competitorKeywords,
  mentionMatchesBrandEntity,
  mentionMatchesCompetitorKeyword,
} from "./entity-attribution";
import type { PresentedMention } from "./present";
import type { RangeKey } from "./range";
import { jakartaDate, rangeWindow } from "./range";
import { includedBucketMentions } from "./window-counts";

export type ComparisonEntity = {
  id: string;
  label: string;
  role: "brand" | "competitor";
  keyword?: string;
};

export type ComparisonModel = {
  entities: ComparisonEntity[];
  dailyTrend: {
    date: string;
    label: string;
    entities: Record<string, { total: number; positif: number; netral: number; negatif: number }>;
  }[];
  shareOfCollected: { entityId: string; count: number; percent: number }[];
  sharedTopics: { topicLabel: string; byEntity: Record<string, number> }[];
};

const SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function dayLabel(iso: string): string {
  const [, month, day] = iso.split("-");
  return `${Number(day)} ${SHORT[Number(month) - 1] ?? month}`;
}

function emptyCounts(): { total: number; positif: number; netral: number; negatif: number } {
  return { total: 0, positif: 0, netral: 0, negatif: 0 };
}

function addSentiment(
  counts: { total: number; positif: number; netral: number; negatif: number },
  mention: PresentedMention,
): void {
  if (mention.sentiment === null || mention.sentiment === "mixed") return;
  counts.total += 1;
  counts[sentimentKey(mention.sentiment)] += 1;
}

export function buildComparisonModel(input: {
  mentions: readonly PresentedMention[];
  range: RangeKey;
  source: string;
  now: Date;
  variantRoles: Readonly<Record<string, KeywordRole>>;
  brandName: string;
  topicLabelById?: Readonly<Record<string, string>>;
  focusKeyword?: string;
}): ComparisonModel | null {
  const competitors = competitorKeywords(input.variantRoles);
  if (competitors.length === 0) return null;

  const entities: ComparisonEntity[] = [
    { id: BRAND_ENTITY_ID, label: input.brandName, role: "brand" },
    ...competitors.map((keyword) => ({
      id: competitorEntityId(keyword),
      label: keyword,
      role: "competitor" as const,
      keyword,
    })),
  ];

  const window = rangeWindow(input.range, input.now);
  let included = includedBucketMentions(input.mentions, window.start, window.end, input.source).filter((mention) => {
    return (
      mentionMatchesBrandEntity(mention, input.variantRoles) ||
      competitors.some((keyword) => mentionMatchesCompetitorKeyword(mention, keyword, input.variantRoles))
    );
  });

  const focusKeyword = input.focusKeyword?.trim() ?? "";
  if (focusKeyword && focusKeyword in input.variantRoles) {
    included = included.filter((mention) => (mention.matchedVariants ?? []).includes(focusKeyword));
  }

  const denominator = included.length;
  const entityCounts = new Map<string, number>();
  for (const entity of entities) entityCounts.set(entity.id, 0);

  const byDay = new Map<string, Map<string, ReturnType<typeof emptyCounts>>>();
  for (const date of window.days) {
    const perEntity = new Map<string, ReturnType<typeof emptyCounts>>();
    for (const entity of entities) perEntity.set(entity.id, emptyCounts());
    byDay.set(date, perEntity);
  }

  const topicEntityCounts = new Map<string, Map<string, number>>();

  for (const mention of included) {
    const entityIds = attributeMentionToEntities(mention, input.variantRoles, competitors);
    const day = jakartaDate(new Date(mention.postedAt ?? mention.collectedAt));
    const dayMap = byDay.get(day);
    for (const entityId of entityIds) {
      entityCounts.set(entityId, (entityCounts.get(entityId) ?? 0) + 1);
      if (dayMap) {
        const counts = dayMap.get(entityId) ?? emptyCounts();
        addSentiment(counts, mention);
        dayMap.set(entityId, counts);
      }
    }
    for (const topicId of mention.topics) {
      const label = input.topicLabelById?.[topicId] ?? topicId;
      const row = topicEntityCounts.get(label) ?? new Map<string, number>();
      for (const entityId of entityIds) {
        row.set(entityId, (row.get(entityId) ?? 0) + 1);
      }
      topicEntityCounts.set(label, row);
    }
  }

  const dailyTrend = window.days.map((date) => {
    const perEntity = byDay.get(date) ?? new Map();
    const entitiesRecord: ComparisonModel["dailyTrend"][number]["entities"] = {};
    for (const entity of entities) {
      entitiesRecord[entity.id] = perEntity.get(entity.id) ?? emptyCounts();
    }
    return { date, label: dayLabel(date), entities: entitiesRecord };
  });

  const shareOfCollected = entities.map((entity) => {
    const count = entityCounts.get(entity.id) ?? 0;
    const percent = denominator === 0 ? 0 : Math.round((1000 * count) / denominator) / 10;
    return { entityId: entity.id, count, percent };
  });

  const sharedTopics = [...topicEntityCounts.entries()]
    .map(([topicLabel, byEntityMap]) => ({
      topicLabel,
      byEntity: Object.fromEntries(entities.map((entity) => [entity.id, byEntityMap.get(entity.id) ?? 0])),
    }))
    .filter((row) => entities.some((entity) => (row.byEntity[entity.id] ?? 0) > 0))
    .sort((left, right) => {
      const sum = (row: typeof left) =>
        entities.reduce((total, entity) => total + (row.byEntity[entity.id] ?? 0), 0);
      return sum(right) - sum(left) || left.topicLabel.localeCompare(right.topicLabel, "id");
    });

  return { entities, dailyTrend, shareOfCollected, sharedTopics };
}

export function comparisonEntityLabel(entity: ComparisonEntity): string {
  if (entity.role === "brand") return entity.label;
  return `${entity.label} (${roleLabel("competitor")})`;
}