import type { Queryable } from "@/db/migrate";
import type { KeywordRole } from "../../domain/keyword-role";
import type { SourceKey } from "../dashboard";
import { parseRangeKey } from "../range";
import type { PresentedMention } from "../present";
import { buildPantauAggregateSnapshot } from "../pantau-snapshot";
import { ensurePantauNarrative, type PantauNarrativeRow } from "./load";

function sourceKey(value: string | undefined): SourceKey {
  if (value === "x" || value === "threads" || value === "instagram" || value === "tiktok") return value;
  return "all";
}

export async function preparePantauNarrativeState(
  db: Queryable,
  customerId: string,
  projectId: string,
  input: {
    brandName: string;
    mentions: readonly PresentedMention[];
    rangeValue: string | undefined;
    sourceValue: string | undefined;
    now: Date;
    variantRoles?: Readonly<Record<string, KeywordRole>>;
    showTopicCounts?: boolean;
  },
): Promise<PantauNarrativeRow> {
  const range = parseRangeKey(input.rangeValue);
  const source = sourceKey(input.sourceValue);
  const keys = { range, source };
  const snapshot = buildPantauAggregateSnapshot({
    mentions: input.mentions,
    range,
    source,
    now: input.now,
    brandName: input.brandName,
    attentionUnread: input.mentions.filter((mention) => mention.attentionUnread).length,
    uncertainOpen: input.mentions.filter((mention) => mention.bucket === "not_sure").length,
    partial: false,
    variantRoles: input.variantRoles,
    showTopicCounts: input.showTopicCounts,
  });
  return ensurePantauNarrative(db, customerId, projectId, keys, snapshot);
}

export function narrativeKeys(rangeValue: string | undefined, sourceValue: string | undefined) {
  return { range: parseRangeKey(rangeValue), source: sourceKey(sourceValue) };
}