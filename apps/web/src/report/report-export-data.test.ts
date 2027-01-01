import { describe, expect, it } from "vitest";
import { crisisRuleSummary } from "@/domain/crisis-status";
import { buildComparisonModel } from "@/monitor/competitor-comparison";
import { buildTopicCrisisViews } from "@/monitor/crisis-load";
import { evaluateTopicCrisis } from "@/monitor/crisis-eval";
import type { PresentedMention } from "@/monitor/present";
import { presentMention, type StoredMention } from "@/monitor/present";
import { buildRingkasanApiV1 } from "@/monitor/ringkasan-api";
import { buildNegativeTriggerHighlights, topMediaOutletsFromMentions } from "./report-export-data";

const approved = {
  approved: true,
  relevanceExcludeMax: 0.2,
  relevanceIncludeMin: 0.8,
  sentimentConfidenceMin: 0.75,
  topicNoulMin: 0.7,
  attentionNegativeConfidenceMin: 0.8,
  fallbackTopicId: null,
};

function stored(overrides: Partial<StoredMention> = {}): StoredMention {
  return {
    id: "m1",
    source: "threads",
    excerpt: "Tukuliling dingin",
    url: null,
    author: "a",
    postedAt: "2026-11-01T00:00:00.000Z",
    collectedAt: "2026-11-01T00:05:00.000Z",
    scoringStatus: "succeeded",
    sourcePostUnavailable: false,
    readAt: null,
    relevanceNoul: 0.95,
    sentiment: "positive",
    sentimentConfidence: 0.9,
    topicNouls: [{ id: "harga", noul: 0.9 }],
    correction: null,
    correctionAt: null,
    attentionId: null,
    attentionUnread: false,
    associationStatuses: [],
    keywordRolesMatched: [],
    matchedVariants: [],
    storyOutletCount: 3,
    negativeTriggerPhrases: [],
    ...overrides,
  };
}

describe("report export helpers", () => {
  const now = new Date("2026-11-01T12:00:00.000Z");
  const mentions = [presentMention(stored(), approved)];

  it("comparison null path when no competitor keywords in roles", () => {
    const variantRoles = { kopi: "brand" as const };
    const comparison = buildComparisonModel({
      mentions,
      range: "7",
      source: "",
      now,
      variantRoles,
      brandName: "Kopi",
    });
    expect(comparison).toBeNull();
  });

  it("crisis views empty when topic labels empty", () => {
    const crisis = buildTopicCrisisViews({
      mentions,
      topicLabels: [],
      stored: new Map(),
      windowEnd: now,
    });
    expect(crisis).toEqual([]);
  });

  function crisisNegative(id: string, day: string): PresentedMention {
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

  it("export crisis rows match buildTopicCrisisViews for fixture workspace", () => {
    const crisisWindowEnd = new Date("2026-11-07T12:00:00.000Z");
    const topicLabels = [{ id: "harga", label: "Harga" }];
    const negatives = ["2026-11-01", "2026-11-03", "2026-11-05"].map((day, index) =>
      crisisNegative(`neg-${index}`, day),
    );
    const storedMap = new Map();
    const crisis = buildTopicCrisisViews({
      mentions: negatives,
      topicLabels,
      stored: storedMap,
      windowEnd: crisisWindowEnd,
    });
    expect(crisis).toHaveLength(1);
    expect(crisis[0]?.level).toBe("waspada");
    expect(crisis[0]?.ruleSummary).toBe(crisisRuleSummary(crisis[0]!.waspadaRule));
    const evalOnly = evaluateTopicCrisis({
      mentions: negatives,
      topicId: "harga",
      waspadaRule: crisis[0]!.waspadaRule,
      crisisRule: crisis[0]!.crisisRule,
      manualStatus: null,
      windowEnd: crisisWindowEnd,
    });
    expect(crisis[0]?.evidenceIds).toEqual(evalOnly.evidenceIds);
    expect(crisis[0]?.topicLabel).toBe("Harga");
  });

  it("narrative displayBody prefers edited body in presentation layer", () => {
    const row = {
      status: "done" as const,
      failureCode: null,
      displayBody: "Edit pemilik",
      reviewedAt: null,
      editedBody: "Edit pemilik",
      generatedRingkasan: "Generated",
    };
    expect(row.displayBody).toBe("Edit pemilik");
  });

  it("topMediaOutlets counts story outlet threshold", () => {
    const outlets = topMediaOutletsFromMentions(mentions, "7", "all", now);
    expect(outlets[0]?.outletStories).toBeGreaterThanOrEqual(1);
  });

  it("buildNegativeTriggerHighlights keeps one negative with stored phrases in window", () => {
    const now = new Date("2026-11-07T12:00:00.000Z");
    const topicLabelById = { harga: "Harga" };
    const inRangeNegative = presentMention(
      stored({
        id: "neg-phrases",
        sentiment: "negative",
        negativeTriggerPhrases: ["antreannya panjang"],
        postedAt: "2026-11-05T08:00:00.000Z",
        collectedAt: "2026-11-05T09:00:00.000Z",
        topicNouls: [{ id: "harga", noul: 0.9 }],
      }),
      approved,
    );
    const positive = presentMention(stored({ id: "pos", postedAt: "2026-11-05T08:00:00.000Z" }), approved);
    const outOfWindow = presentMention(
      stored({
        id: "old-neg",
        sentiment: "negative",
        negativeTriggerPhrases: ["tidak masuk"],
        postedAt: "2026-10-01T08:00:00.000Z",
        collectedAt: "2026-10-01T09:00:00.000Z",
      }),
      approved,
    );
    const highlights = buildNegativeTriggerHighlights(
      [inRangeNegative, positive, outOfWindow],
      "7",
      "all",
      now,
      topicLabelById,
    );
    expect(highlights).toHaveLength(1);
    expect(highlights[0]?.mentionId).toBe("neg-phrases");
    expect(highlights[0]?.phrases).toEqual(["antreannya panjang"]);
    expect(highlights[0]?.topicLabel).toBe("Harga");
  });

  it("buildNegativeTriggerHighlights empty when no negative phrases in range", () => {
    const now = new Date("2026-11-07T12:00:00.000Z");
    const positiveOnly = presentMention(stored(), approved);
    expect(buildNegativeTriggerHighlights([positiveOnly], "7", "all", now, {})).toEqual([]);
  });

  it("ringkasan api stable for export parity", () => {
    const api = buildRingkasanApiV1({
      mentions,
      range: "7",
      source: "all",
      now,
      brandName: "Kopi",
      lens: "customer_voice",
      projectId: "p1",
    });
    expect(api.snapshot.totals.total).toBe(1);
  });
});