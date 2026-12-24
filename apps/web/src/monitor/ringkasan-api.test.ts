import { describe, expect, it } from "vitest";
import { buildDashboard } from "./dashboard";
import { presentMention, type StoredMention } from "./present";
import { buildPantauAggregateSnapshot, snapshotHash } from "./pantau-snapshot";
import { buildRingkasanApiV1 } from "./ringkasan-api";
import { includedBucketMentions } from "./window-counts";
import { rangeWindow } from "./range";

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
    author: "pelanggan",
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
    storyOutletCount: 1,
    negativeTriggerPhrases: [],
    ...overrides,
  };
}

describe("buildRingkasanApiV1", () => {
  it("matches buildDashboard totals and snapshot hash", () => {
    const now = new Date("2026-11-01T12:00:00.000Z");
    const mentions = [
      presentMention(stored({ id: "a", source: "threads" }), approved),
      presentMention(stored({ id: "b", source: "instagram", sentiment: "negative" }), approved),
    ];
    const api = buildRingkasanApiV1({
      mentions,
      range: "7",
      source: "all",
      now,
      brandName: "Tukuliling",
      lens: "customer_voice",
      projectId: "p1",
      showTopicCounts: true,
    });
    const dashboard = buildDashboard({
      mentions,
      range: "7",
      source: "all",
      now,
      attentionUnread: 0,
      uncertainOpen: 0,
      partial: false,
      showTopicCounts: true,
    });
    expect(api.version).toBe(1);
    expect(api.dashboard.totals).toEqual(dashboard.totals);
    const snapshot = buildPantauAggregateSnapshot({
      mentions,
      range: "7",
      source: "all",
      now,
      brandName: "Tukuliling",
    });
    expect(api.snapshot).toEqual(snapshot);
    expect(snapshotHash(api.snapshot)).toBe(snapshotHash(snapshot));
    const window = rangeWindow("7", now);
    expect(api.dashboard.includedBucket).toBe(includedBucketMentions(mentions, window.start, window.end, "all").length);
  });
});