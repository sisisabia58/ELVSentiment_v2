import { describe, expect, it } from "vitest";
import { buildDashboard } from "./dashboard";
import { presentMention, type StoredMention } from "./present";
import { rangeWindow } from "./range";
import { buildPantauAggregateSnapshot, snapshotHash } from "./pantau-snapshot";
import { includedBucketMentions } from "./window-counts";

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

describe("buildPantauAggregateSnapshot", () => {
  it("matches buildDashboard totals and computes share of collected mentions", () => {
    const now = new Date("2026-11-01T12:00:00.000Z");
    const mentions = [
      presentMention(stored({ id: "a", source: "threads", excerpt: "Sebutan threads pertama" }), approved),
      presentMention(
        stored({ id: "b", source: "threads", excerpt: "Sebutan threads kedua", sentiment: "neutral" }),
        approved,
      ),
      presentMention(
        stored({ id: "c", source: "instagram", excerpt: "Sebutan instagram", sentiment: "negative" }),
        approved,
      ),
      presentMention(
        stored({ id: "d", source: "x", excerpt: "Sebutan x lama", postedAt: "2026-10-01T00:00:00.000Z" }),
        approved,
      ),
    ];
    const dashboard = buildDashboard({
      mentions,
      range: "7",
      source: "all",
      now,
      attentionUnread: 0,
      uncertainOpen: 0,
      partial: false,
    });
    const snapshot = buildPantauAggregateSnapshot({
      mentions,
      range: "7",
      source: "all",
      now,
      brandName: "Tukuliling",
    });
    expect(snapshot.version).toBe(1);
    expect(snapshot.totals).toEqual(dashboard.totals);
    expect(snapshot.includedBucket).toBe(dashboard.includedBucket);
    expect(snapshot.attentionInRange).toBe(dashboard.attentionInRange);
    expect(snapshot.comparison).toEqual(dashboard.comparison);
    const window = rangeWindow("7", now);
    const included = includedBucketMentions(mentions, window.start, window.end, "all");
    expect(snapshot.includedBucket).toBe(included.length);
    const threads = snapshot.shareOfCollectedMentions.find((row) => row.source === "threads");
    const instagram = snapshot.shareOfCollectedMentions.find((row) => row.source === "instagram");
    expect(threads).toEqual({
      source: "threads",
      count: 2,
      percent: Math.round((100 * 2) / included.length),
    });
    expect(instagram).toEqual({
      source: "instagram",
      count: 1,
      percent: Math.round((100 * 1) / included.length),
    });
    expect(snapshot.topics.length).toBeLessThanOrEqual(8);
    expect(snapshotHash(snapshot)).toMatch(/^[a-f0-9]{64}$/);
    expect(snapshot.brandShareDenominator).toBe(included.length);
  });

  it("excludes competitor-only mentions from pangsa percents", () => {
    const now = new Date("2026-11-01T12:00:00.000Z");
    const mentions = [
      presentMention(
        stored({ id: "a", source: "threads", excerpt: "Pangsa merek threads", keywordRolesMatched: ["brand"] }),
        approved,
      ),
      presentMention(
        stored({
          id: "b",
          source: "instagram",
          excerpt: "Pangsa kompetitor instagram",
          keywordRolesMatched: ["competitor"],
        }),
        approved,
      ),
      presentMention(
        stored({
          id: "c",
          source: "threads",
          excerpt: "Pangsa campuran threads",
          keywordRolesMatched: ["brand", "competitor"],
        }),
        approved,
      ),
    ];
    const snapshot = buildPantauAggregateSnapshot({
      mentions,
      range: "7",
      source: "all",
      now,
      brandName: "Tukuliling",
    });
    expect(snapshot.includedBucket).toBe(3);
    expect(snapshot.brandShareDenominator).toBe(2);
    const threads = snapshot.shareOfCollectedMentions.find((row) => row.source === "threads");
    expect(threads?.percent).toBe(Math.round((100 * 2) / 2));
  });
});