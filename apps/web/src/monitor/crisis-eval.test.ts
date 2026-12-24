import { describe, expect, it } from "vitest";
import type { PresentedMention } from "./present";
import { evaluateTopicCrisis } from "./crisis-eval";

const rules = {
  waspadaRule: { type: "negative_count" as const, threshold: 3, window_days: 7 },
  crisisRule: { type: "negative_count" as const, threshold: 5, window_days: 7 },
};

const now = new Date("2026-11-07T12:00:00.000Z");

function negative(id: string, day: string): PresentedMention {
  return {
    id,
    source: "threads",
    excerpt: "keluhan",
    url: null,
    authorLabel: "a",
    handle: "@a",
    initials: "A",
    postedAt: `${day}T08:00:00.000Z`,
    collectedAt: `${day}T09:00:00.000Z`,
    occurredAt: `${day}T08:00:00.000Z`,
    read: false,
    bucket: "included",
    sentiment: "negative",
    relevance: "relevant",
    topics: ["harga"],
    relevanceConfidence: 0.9,
    sentimentConfidence: 0.9,
    corrected: false,
    confirmed: false,
    correctionAt: null,
    originalSentiment: "negative",
    originalRelevance: "relevant",
    uncertainFields: [],
    needsAttention: false,
    attentionUnread: false,
    attentionId: null,
    sourcePostUnavailable: false,
    scoringStatus: "succeeded",
    textMatch: "literal",
    keywordRolesMatched: ["brand"],
    matchedVariants: ["kopi"],
    storyOutletCount: 1,
    negativeTriggerPhrases: [],
  };
}

describe("evaluateTopicCrisis", () => {
  it("fires Waspada at three negatives in seven days", () => {
    const mentions = ["2026-11-01", "2026-11-03", "2026-11-05"].map((day, index) => negative(`m${index}`, day));
    const result = evaluateTopicCrisis({
      mentions,
      topicId: "harga",
      ...rules,
      manualStatus: null,
      windowEnd: now,
    });
    expect(result.level).toBe("waspada");
    expect(result.evidenceIds).toHaveLength(3);
  });

  it("fires Krisis at five negatives", () => {
    const mentions = ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05"].map((day, index) =>
      negative(`m${index}`, day),
    );
    const result = evaluateTopicCrisis({
      mentions,
      topicId: "harga",
      ...rules,
      manualStatus: null,
      windowEnd: now,
    });
    expect(result.level).toBe("crisis");
    expect(result.ruleFired).toBe("crisis");
  });

  it("honors manual override over evaluation", () => {
    const mentions = ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05"].map((day, index) =>
      negative(`m${index}`, day),
    );
    const result = evaluateTopicCrisis({
      mentions,
      topicId: "harga",
      ...rules,
      manualStatus: "normal",
      windowEnd: now,
    });
    expect(result.level).toBe("normal");
    expect(result.evidenceIds).toEqual([]);
  });
});