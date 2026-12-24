import { describe, expect, it } from "vitest";
import { buildDashboard } from "./dashboard";
import { presentMention, type StoredMention } from "./present";
import { mentionInWindow, rangeWindow } from "./range";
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

describe("included bucket window", () => {
  it("counts included rows in the 7-day window and leaves mixed out of the score", () => {
    const now = new Date("2026-11-01T12:00:00.000Z");
    const window = rangeWindow("7", now);
    const positive = presentMention(stored({ id: "positive" }), approved);
    const mixed = presentMention(stored({
      id: "mixed",
      scoringStatus: "succeeded",
      sentiment: null,
      relevanceNoul: null,
      triage: {
        status: "completed",
        judgment: {
          destination: "mention",
          origin: "opencode",
          relevanceTier: "literal_match",
          sentiment: "mixed",
          reason: "non_actionable",
          issueCategory: null,
          verifiedExcerpt: null,
        },
      },
    }), approved);
    const pending = presentMention(stored({
      id: "pending",
      scoringStatus: "pending",
      sentiment: null,
      relevanceNoul: null,
      sentimentConfidence: null,
    }), approved);
    const older = presentMention(stored({ id: "older", postedAt: "2026-10-01T00:00:00.000Z" }), approved);
    const mentions = [positive, mixed, pending, older];
    const included = includedBucketMentions(mentions, window.start, window.end, "all");
    const model = buildDashboard({
      mentions,
      range: "7",
      source: "all",
      now,
      attentionUnread: 0,
      uncertainOpen: 0,
      partial: false,
    });

    expect(positive.bucket).toBe("included");
    expect(mixed.bucket).toBe("included");
    expect(mixed.sentiment).toBe("mixed");
    expect(pending.bucket).toBe("pending");
    expect(included.map((mention) => mention.id).sort()).toEqual(["mixed", "positive"]);
    expect(model.includedBucket).toBe(2);
    expect(model.score.kind).toBe("score");
    if (model.score.kind === "score") expect(model.score.included).toBe(1);
  });

  it("uses postedAt for the 7-day window so parsed Serper ages beat fresh collection time", () => {
    const now = new Date("2026-11-09T12:00:00.000Z");
    const window = rangeWindow("7", now);
    const parsedPublication = presentMention(
      stored({
        id: "gn-dated",
        source: "google_news",
        postedAt: "2026-11-07T12:00:00.000Z",
        collectedAt: "2026-11-09T12:00:00.000Z",
      }),
      approved,
    );
    const undatedButCollectedToday = presentMention(
      stored({
        id: "gn-undated",
        source: "google_news",
        postedAt: null,
        collectedAt: "2026-11-09T12:00:00.000Z",
      }),
      approved,
    );
    const olderThanWindow = presentMention(
      stored({
        id: "gn-old",
        source: "google_news",
        postedAt: "2026-10-20T12:00:00.000Z",
        collectedAt: "2026-11-09T12:00:00.000Z",
      }),
      approved,
    );

    expect(mentionInWindow(parsedPublication, window.start, window.end)).toBe(true);
    expect(mentionInWindow(undatedButCollectedToday, window.start, window.end)).toBe(true);
    expect(mentionInWindow(olderThanWindow, window.start, window.end)).toBe(false);
    expect(includedBucketMentions([parsedPublication, olderThanWindow], window.start, window.end, "all").map((m) => m.id))
      .toEqual(["gn-dated"]);
  });
});