import { describe, expect, it } from "vitest";
import { buildDashboard } from "./dashboard";
import { presentMention, type StoredMention } from "./present";
import { buildPantauAggregateSnapshot } from "./pantau-snapshot";
import { textMatchCountsDeduped } from "./relevance";
import { dedupeStoryMentions, storyIdentityKey } from "./story-dedupe";
import { storyClusterKey } from "./story-cluster";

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
    ...overrides,
  };
}

describe("dedupeStoryMentions", () => {
  it("collapses duplicate story rows to one mention for aggregates", () => {
    const headline = "Indomie Raup Penghargaan Internasional";
    const key = storyClusterKey({ title: headline, excerpt: "", url: "https://a.example/1" });
    const first = presentMention(
      stored({
        id: "canon",
        source: "youtube",
        excerpt: headline,
        storyClusterKey: key,
        storyOutletCount: 2,
      }),
      approved,
    );
    const second = presentMention(
      stored({
        id: "dup",
        source: "threads",
        excerpt: `${headline}!`,
        storyClusterKey: key,
        storyOutletCount: 1,
      }),
      approved,
    );
    expect(dedupeStoryMentions([first, second])).toEqual([first]);
    expect(storyIdentityKey(first)).toBe(key);
  });

  it("reduces share-of-collected mentions when two outlets share a story", () => {
    const headline = "Indomie Raup Penghargaan Internasional";
    const key = storyClusterKey({ title: headline, excerpt: "", url: null });
    const now = new Date("2026-11-01T12:00:00.000Z");
    const mentions = [
      presentMention(stored({ id: "a", source: "youtube", excerpt: headline, storyClusterKey: key }), approved),
      presentMention(
        stored({ id: "b", source: "threads", excerpt: `${headline}!`, storyClusterKey: key }),
        approved,
      ),
      presentMention(stored({ id: "c", source: "instagram", excerpt: "Posting lain" }), approved),
    ];
    const snapshot = buildPantauAggregateSnapshot({
      mentions,
      range: "7",
      source: "all",
      now,
      brandName: "Indomie",
    });
    expect(snapshot.totals.total).toBe(2);
    expect(snapshot.includedBucket).toBe(2);
    expect(snapshot.shareOfCollectedMentions.reduce((sum, row) => sum + row.count, 0)).toBe(2);
  });

  it("dedupes Relevansi teks counts for cross-outlet clusters on Ringkasan", () => {
    const headline = "Indomie Raup Penghargaan Internasional";
    const key = storyClusterKey({ title: headline, excerpt: "", url: null });
    const now = new Date("2026-11-01T12:00:00.000Z");
    const mentions = [
      presentMention(
        stored({
          id: "a",
          source: "youtube",
          excerpt: headline,
          storyClusterKey: key,
          associationStatuses: [],
        }),
        approved,
      ),
      presentMention(
        stored({
          id: "b",
          source: "threads",
          excerpt: `${headline}!`,
          storyClusterKey: key,
          associationStatuses: ["unknown_text"],
        }),
        approved,
      ),
    ];
    expect(textMatchCountsDeduped(mentions)).toEqual({ candidates: 1, literal: 0, unknown: 1 });
    const model = buildDashboard({
      mentions,
      range: "7",
      source: "all",
      now,
      attentionUnread: 0,
      uncertainOpen: 0,
      partial: false,
    });
    expect(model.textMatch).toEqual({ candidates: 1, literal: 0, unknown: 1 });
    expect(model.includedBucket).toBe(1);
  });
});