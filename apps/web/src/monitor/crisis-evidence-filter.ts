import { evaluateTopicCrisis } from "./crisis-eval";
import type { PresentedMention } from "./present";
import { resolveTopicRules, type StoredTopicCrisis } from "../projects/crisis-handlers";

export function parseCrisisEvidenceFilter(value: string | undefined): boolean {
  return value === "1" || value === "true";
}

export function resolveTopikToTopicId(
  topik: string,
  topicLabels: readonly { id: string; label: string }[],
): string | null {
  if (!topik) return null;
  const byLabel = topicLabels.find((topic) => topic.label === topik);
  if (byLabel) return byLabel.id;
  const byId = topicLabels.find((topic) => topic.id === topik);
  if (byId) return byId.id;
  return topik;
}

/** Mention ids that count toward the fired crisis rule for this topik (same window and dedupe as evaluation). */
export function crisisEvidenceMentionIds(input: {
  mentions: readonly PresentedMention[];
  topik: string;
  topicLabels: readonly { id: string; label: string }[];
  stored: Map<string, StoredTopicCrisis>;
  windowEnd: Date;
  source?: string;
}): readonly string[] {
  const topicId = resolveTopikToTopicId(input.topik, input.topicLabels);
  if (!topicId) return [];
  const rules = resolveTopicRules(topicId, input.stored);
  if (!rules) return [];
  const result = evaluateTopicCrisis({
    mentions: input.mentions,
    topicId,
    waspadaRule: rules.waspadaRule,
    crisisRule: rules.crisisRule,
    manualStatus: rules.manualStatus,
    windowEnd: input.windowEnd,
    source: input.source,
  });
  return result.evidenceIds;
}

export function crisisEvidenceIdSet(ids: readonly string[] | null): ReadonlySet<string> | null {
  if (ids === null) return null;
  return new Set(ids);
}