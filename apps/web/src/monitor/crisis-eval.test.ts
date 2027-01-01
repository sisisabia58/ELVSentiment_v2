import { describe, expect, it } from "vitest";
import type { PresentedMention } from "./present";
import type { SourceId } from "./sources";
import { crisisRuleCountingMentionIds, evaluateTopicCrisis } from "./crisis-eval";
import { storyClusterKey } from "./story-cluster";

const rules = {
  waspadaRule: { type: "negative_count" as const, threshold: 3, window_days: 7 },
  crisisRule: { type: "negative_count" as const, threshold: 5, window_days: 7 },
};

const now = new Date("2026-11-07T12:00:00.000Z");

function negative(
  id: string,
  day: string,
  overrides: Partial<PresentedMention> = {},
): PresentedMention {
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
    ...overrides,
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

  it("does not fire Waspada when three negatives share one cross-outlet story cluster", () => {
    const headline = "Keluh kesah harga naik";
    const key = storyClusterKey({ title: headline, excerpt: "", url: "https://example.com/1" });
    const sources: SourceId[] = ["youtube", "threads", "google_news"];
    const mentions = sources.map((source, index) =>
      negative(`m${index}`, "2026-11-0" + (index + 1), {
        source,
        excerpt: index === 0 ? headline : `${headline}!`,
        storyClusterKey: key,
        storyOutletCount: index === 0 ? 3 : 1,
      }),
    );
    const result = evaluateTopicCrisis({
      mentions,
      topicId: "harga",
      ...rules,
      manualStatus: null,
      windowEnd: now,
    });
    expect(result.level).toBe("normal");
    expect(result.evidenceIds).toEqual([]);
  });

  it("fires Waspada when three negatives have no shared story cluster key", () => {
    const mentions = ["2026-11-01", "2026-11-03", "2026-11-05"].map((day, index) =>
      negative(`m${index}`, day, {
        excerpt: `keluhan unik ${index}`,
        url: `https://example.com/${index}`,
      }),
    );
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

  it("fires Krisis on deduped negative count and evidenceIds use canonical story ids", () => {
    const sharedHeadline = "Protes harga gila";
    const sharedKey = storyClusterKey({ title: sharedHeadline, excerpt: "", url: null });
    const days = ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05"];
    const mentions: PresentedMention[] = [
      negative("canon-yt", days[0]!, {
        source: "youtube",
        excerpt: sharedHeadline,
        storyClusterKey: sharedKey,
        storyOutletCount: 2,
      }),
      negative("dup-threads", days[0]!, {
        source: "threads",
        excerpt: `${sharedHeadline}!`,
        storyClusterKey: sharedKey,
        storyOutletCount: 1,
      }),
      ...days.slice(1).map((day, index) =>
        negative(`distinct-${index}`, day, {
          excerpt: `keluhan terpisah ${index}`,
          url: `https://example.com/distinct-${index}`,
        }),
      ),
    ];
    const result = evaluateTopicCrisis({
      mentions,
      topicId: "harga",
      ...rules,
      manualStatus: null,
      windowEnd: now,
    });
    expect(result.level).toBe("crisis");
    expect(result.evidenceIds).toHaveLength(5);
    expect(result.evidenceIds).toContain("canon-yt");
    expect(result.evidenceIds).not.toContain("dup-threads");
  });

  it("counts negatives in rule window without firing", () => {
    const mentions = [negative("m0", "2026-11-05"), negative("m1", "2026-11-06")];
    const ids = crisisRuleCountingMentionIds({
      mentions,
      topicId: "harga",
      ...rules,
      manualStatus: null,
      windowEnd: now,
    });
    expect(new Set(ids)).toEqual(new Set(["m0", "m1"]));
  });

  it("fires Waspada on mention_count including non-negative included mentions", () => {
    function mention(
      id: string,
      day: string,
      sentiment: "negative" | "positive" | "neutral",
    ): PresentedMention {
      return negative(id, day, { sentiment, excerpt: `post ${id}` });
    }
    const mentions = [
      mention("m0", "2026-11-01", "negative"),
      mention("m1", "2026-11-03", "positive"),
      mention("m2", "2026-11-05", "neutral"),
    ];
    const result = evaluateTopicCrisis({
      mentions,
      topicId: "harga",
      waspadaRule: { type: "mention_count", threshold: 3, window_days: 7 },
      crisisRule: { type: "mention_count", threshold: 5, window_days: 7 },
      manualStatus: null,
      windowEnd: now,
    });
    expect(result.level).toBe("waspada");
    expect(result.evidenceIds).toHaveLength(3);
  });

  it("does not count excluded bucket mentions for mention_count", () => {
    const mentions = [
      negative("m0", "2026-11-01"),
      negative("m1", "2026-11-03", { bucket: "excluded" }),
      negative("m2", "2026-11-05"),
    ];
    const result = evaluateTopicCrisis({
      mentions,
      topicId: "harga",
      waspadaRule: { type: "mention_count", threshold: 3, window_days: 7 },
      crisisRule: { type: "mention_count", threshold: 5, window_days: 7 },
      manualStatus: null,
      windowEnd: now,
    });
    expect(result.level).toBe("normal");
    expect(result.evidenceIds).toEqual([]);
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