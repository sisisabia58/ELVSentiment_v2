import { describe, expect, it } from "vitest";
import type { PresentedMention } from "./present";
import { buildTopicCrisisViews } from "./crisis-load";
import {
  mentionMatchesStatusIsuFilter,
  parseStatusIsuFilter,
  topicIdsAtStatusIsuLevel,
} from "./crisis-status-filter";

const topicLabels = [
  { id: "reputasi", label: "Reputasi" },
  { id: "isu-produk", label: "Isu produk" },
];

const now = new Date("2026-11-07T12:00:00.000Z");

function negativeOnTopic(id: string, day: string, topicId: string): PresentedMention {
  return {
    id,
    source: "threads",
    excerpt: `keluhan ${id}`,
    url: `https://example.com/${id}`,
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
    topics: [topicId],
    relevanceConfidence: 0.9,
    sentimentConfidence: 0.9,
    corrected: false,
    confirmed: false,
    correctionAt: null,
    originalSentiment: "negative",
    originalRelevance: "relevant",
    uncertainFields: [],
    needsAttention: true,
    attentionUnread: false,
    attentionId: null,
    sourcePostUnavailable: false,
    scoringStatus: "succeeded",
    textMatch: "literal",
    keywordRolesMatched: ["brand"],
    matchedVariants: ["kopi"],
    storyOutletCount: 1,
    negativeTriggerPhrases: [],
    storedNegativeTriggerPhrases: [],
  };
}

describe("parseStatusIsuFilter", () => {
  it("parses status_isu URL values", () => {
    expect(parseStatusIsuFilter(undefined)).toBeNull();
    expect(parseStatusIsuFilter("semua")).toBeNull();
    expect(parseStatusIsuFilter("waspada")).toBe("waspada");
    expect(parseStatusIsuFilter("crisis")).toBe("crisis");
    expect(parseStatusIsuFilter("normal")).toBeNull();
    expect(parseStatusIsuFilter("invalid")).toBeNull();
  });
});

describe("mentionMatchesStatusIsuFilter", () => {
  it("includes included mentions on topics at the selected level", () => {
    const mentions = ["2026-11-01", "2026-11-03", "2026-11-05"].map((day, index) =>
      negativeOnTopic(`w${index}`, day, "reputasi"),
    );
    const views = buildTopicCrisisViews({
      mentions,
      topicLabels,
      stored: new Map(),
      windowEnd: now,
    });
    const waspadaTopics = topicIdsAtStatusIsuLevel(views, "waspada");
    expect(waspadaTopics.has("reputasi")).toBe(true);
    expect(mentionMatchesStatusIsuFilter(mentions[0]!, waspadaTopics)).toBe(true);
    const other = negativeOnTopic("other", "2026-11-06", "isu-produk");
    expect(mentionMatchesStatusIsuFilter(other, waspadaTopics)).toBe(false);
  });

  it("excludes non-included bucket rows", () => {
    const mention = { ...negativeOnTopic("p", "2026-11-05", "reputasi"), bucket: "pending" as const };
    const topics = new Set(["reputasi"]);
    expect(mentionMatchesStatusIsuFilter(mention, topics)).toBe(false);
  });

  it("matches when any tagged topic is at the level (multi-topic union)", () => {
    const mention = {
      ...negativeOnTopic("multi", "2026-11-05", "reputasi"),
      topics: ["reputasi", "isu-produk"],
    };
    const topics = new Set(["isu-produk"]);
    expect(mentionMatchesStatusIsuFilter(mention, topics)).toBe(true);
  });
});