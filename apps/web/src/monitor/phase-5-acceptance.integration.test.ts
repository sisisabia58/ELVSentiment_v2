import { describe, expect, it } from "vitest";
import { assertWaspadaNotStricterThanCrisis } from "./crisis-validate";
import { evaluateTopicCrisis } from "./crisis-eval";
import { buildComparisonModel } from "./competitor-comparison";
import { projectHref } from "./links";
import type { PresentedMention } from "./present";

const rules = {
  waspadaRule: { type: "negative_count" as const, threshold: 3, window_days: 7 },
  crisisRule: { type: "negative_count" as const, threshold: 5, window_days: 7 },
};

const now = new Date("2026-11-07T12:00:00.000Z");

function negativeMention(id: string, day: string): PresentedMention {
  return {
    id,
    source: "threads",
    excerpt: "mahal",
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

describe("Phase 5 acceptance", () => {
  it("comparison view aligns dates and drill-down href includes kata_kunci", () => {
    const variantRoles = { kopi: "brand" as const, rival: "competitor" as const, lain: "competitor" as const };
    const mentions = [
      negativeMention("b1", "2026-11-05"),
      {
        ...negativeMention("c1", "2026-11-06"),
        sentiment: "neutral" as const,
        keywordRolesMatched: ["competitor"] as const,
        matchedVariants: ["rival"],
      },
    ];
    const model = buildComparisonModel({
      mentions,
      range: "7",
      source: "",
      now,
      variantRoles,
      brandName: "Kopi",
    });
    expect(model!.dailyTrend).toHaveLength(7);
    const href = projectHref("/sebutan", "p1", { kata_kunci: "rival", topik: "Harga", entitas: "pesaing" });
    expect(href).toContain("kata_kunci=rival");
  });

  it("topic rule yields Waspada with evidence and respects manual override", () => {
    const mentions = ["2026-11-03", "2026-11-04", "2026-11-05"].map((day, index) => negativeMention(`n${index}`, day));
    const waspada = evaluateTopicCrisis({
      mentions,
      topicId: "harga",
      ...rules,
      manualStatus: null,
      windowEnd: now,
    });
    expect(waspada.level).toBe("waspada");
    expect(waspada.evidenceIds).toHaveLength(3);
    const override = evaluateTopicCrisis({
      mentions,
      topicId: "harga",
      ...rules,
      manualStatus: "normal",
      windowEnd: now,
    });
    expect(override.level).toBe("normal");
  });

  it("Waspada cannot be stricter than Crisis", () => {
    expect(assertWaspadaNotStricterThanCrisis(rules.waspadaRule, rules.crisisRule)).toBeNull();
    expect(
      assertWaspadaNotStricterThanCrisis(
        { type: "negative_count", threshold: 6, window_days: 7 },
        rules.crisisRule,
      ),
    ).not.toBeNull();
  });
});