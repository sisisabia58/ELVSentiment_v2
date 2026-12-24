import type { CrisisLevel, CrisisRule } from "../domain/crisis-status";
import { crisisRuleSummary } from "../domain/crisis-status";
import { evaluateTopicCrisis } from "./crisis-eval";
import { defaultTopicRules } from "./crisis-policy";
import type { PresentedMention } from "./present";
import { resolveTopicRules, type StoredTopicCrisis } from "../projects/crisis-handlers";

export type TopicCrisisView = {
  topicId: string;
  topicLabel: string;
  level: CrisisLevel;
  waspadaRule: CrisisRule;
  crisisRule: CrisisRule;
  manualStatus: CrisisLevel | null;
  ruleFired?: "waspada" | "crisis";
  evidenceIds: string[];
  ruleSummary: string;
};

export function buildTopicCrisisViews(input: {
  mentions: readonly PresentedMention[];
  topicLabels: readonly { id: string; label: string }[];
  stored: Map<string, StoredTopicCrisis>;
  windowEnd: Date;
  source?: string;
}): TopicCrisisView[] {
  if (!defaultTopicRules() || input.topicLabels.length === 0) return [];
  const views: TopicCrisisView[] = [];
  for (const topic of input.topicLabels) {
    const rules = resolveTopicRules(topic.id, input.stored);
    if (!rules) continue;
    const evalResult = evaluateTopicCrisis({
      mentions: input.mentions,
      topicId: topic.id,
      waspadaRule: rules.waspadaRule,
      crisisRule: rules.crisisRule,
      manualStatus: rules.manualStatus,
      windowEnd: input.windowEnd,
      source: input.source,
    });
    const firedRule = evalResult.ruleFired === "crisis" ? rules.crisisRule : rules.waspadaRule;
    views.push({
      topicId: topic.id,
      topicLabel: topic.label,
      level: evalResult.level,
      waspadaRule: rules.waspadaRule,
      crisisRule: rules.crisisRule,
      manualStatus: rules.manualStatus,
      ruleFired: evalResult.ruleFired,
      evidenceIds: evalResult.evidenceIds,
      ruleSummary: evalResult.ruleFired ? crisisRuleSummary(firedRule) : crisisRuleSummary(rules.waspadaRule),
    });
  }
  return views.sort((left, right) => left.topicLabel.localeCompare(right.topicLabel, "id"));
}