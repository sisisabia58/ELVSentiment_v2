import type { CrisisLevel, CrisisRule } from "../domain/crisis-status";
import type { PresentedMention } from "./present";
import { jakartaDate, jakartaStart, mentionInWindow } from "./range";
import { dedupeStoryMentions } from "./story-dedupe";

function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  utc.setUTCDate(utc.getUTCDate() + days);
  return utc.toISOString().slice(0, 10);
}

function ruleWindow(rule: CrisisRule, windowEnd: Date): { start: Date; end: Date } {
  const endDay = jakartaDate(windowEnd);
  const startDay = addDays(endDay, -(rule.window_days - 1));
  return { start: jakartaStart(startDay), end: jakartaStart(addDays(endDay, 1)) };
}

function mentionsForTopicInRuleWindow(
  mentions: readonly PresentedMention[],
  topicId: string,
  rule: CrisisRule,
  windowEnd: Date,
  source?: string,
): PresentedMention[] {
  const window = ruleWindow(rule, windowEnd);
  return mentions
    .filter((mention) => {
      if (mention.bucket !== "included") return false;
      if (!mention.topics.includes(topicId)) return false;
      if (source && source !== "all" && mention.source !== source) return false;
      return mentionInWindow(mention, window.start, window.end);
    })
    .filter((mention) => (rule.type === "negative_count" ? mention.sentiment === "negative" : true))
    .sort((left, right) => (right.postedAt ?? right.collectedAt).localeCompare(left.postedAt ?? left.collectedAt));
}

export function evaluateTopicCrisis(input: {
  mentions: readonly PresentedMention[];
  topicId: string;
  waspadaRule: CrisisRule;
  crisisRule: CrisisRule;
  manualStatus: CrisisLevel | null;
  windowEnd: Date;
  source?: string;
}): {
  level: CrisisLevel;
  ruleFired?: "waspada" | "crisis";
  evidenceIds: string[];
} {
  if (input.manualStatus) {
    return { level: input.manualStatus, evidenceIds: [] };
  }

  const crisisMatches = dedupeStoryMentions(
    mentionsForTopicInRuleWindow(
      input.mentions,
      input.topicId,
      input.crisisRule,
      input.windowEnd,
      input.source,
    ),
  );
  if (crisisMatches.length >= input.crisisRule.threshold) {
    return {
      level: "crisis",
      ruleFired: "crisis",
      evidenceIds: crisisMatches.map((mention) => mention.id),
    };
  }

  const waspadaMatches = dedupeStoryMentions(
    mentionsForTopicInRuleWindow(
      input.mentions,
      input.topicId,
      input.waspadaRule,
      input.windowEnd,
      input.source,
    ),
  );
  if (waspadaMatches.length >= input.waspadaRule.threshold) {
    return {
      level: "waspada",
      ruleFired: "waspada",
      evidenceIds: waspadaMatches.map((mention) => mention.id),
    };
  }

  return { level: "normal", evidenceIds: [] };
}

/** Deduped negative mention ids in the waspada rule window that count toward topic rules (including when no rule fired). */
export function crisisRuleCountingMentionIds(input: {
  mentions: readonly PresentedMention[];
  topicId: string;
  waspadaRule: CrisisRule;
  crisisRule: CrisisRule;
  manualStatus: CrisisLevel | null;
  windowEnd: Date;
  source?: string;
}): string[] {
  const fired = evaluateTopicCrisis(input);
  if (fired.evidenceIds.length > 0) {
    return [...fired.evidenceIds];
  }
  return dedupeStoryMentions(
    mentionsForTopicInRuleWindow(
      input.mentions,
      input.topicId,
      input.waspadaRule,
      input.windowEnd,
      input.source,
    ),
  ).map((mention) => mention.id);
}