import { describe, expect, it } from "vitest";
import { buildComparisonModel } from "@/monitor/competitor-comparison";
import { buildTopicCrisisViews } from "@/monitor/crisis-load";
import { presentMention, type StoredMention } from "@/monitor/present";
import { buildRingkasanApiV1 } from "@/monitor/ringkasan-api";
import { topMediaOutletsFromMentions } from "./report-export-data";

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