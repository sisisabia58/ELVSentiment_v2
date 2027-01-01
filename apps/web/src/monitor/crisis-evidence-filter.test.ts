import { describe, expect, it } from "vitest";
import type { PresentedMention } from "./present";
import { crisisEvidenceMentionIds, parseCrisisEvidenceFilter } from "./crisis-evidence-filter";

const topicLabels = [
  { id: "harga", label: "Harga" },
  { id: "reputasi", label: "Reputasi" },
];

const now = new Date("2026-11-07T12:00:00.000Z");

function negative(id: string, day: string, topicId = "harga"): PresentedMention {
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
    needsAttention: false,
    attentionUnread: false,
    attentionId: null,
    sourcePostUnavailable: false,
    scoringStatus: "succeeded",
    textMatch: "literal_match",
    keywordRolesMatched: ["brand"],
    matchedVariants: ["kopi"],
    negativeTriggerPhrases: [],
  };
}

describe("parseCrisisEvidenceFilter", () => {
  it("parses bukti_krisis URL values", () => {
    expect(parseCrisisEvidenceFilter("1")).toBe(true);
    expect(parseCrisisEvidenceFilter("true")).toBe(true);
    expect(parseCrisisEvidenceFilter(undefined)).toBe(false);
    expect(parseCrisisEvidenceFilter("0")).toBe(false);
  });
});

describe("crisisEvidenceMentionIds", () => {
  it("returns deduped negative ids for the fired rule when topik matches label", () => {
    const mentions = ["2026-11-01", "2026-11-03", "2026-11-05"].map((day, index) =>
      negative(`m${index}`, day),
    );
    const ids = crisisEvidenceMentionIds({
      mentions,
      topik: "Harga",
      topicLabels,
      stored: new Map(),
      windowEnd: now,
    });
    expect(ids).toHaveLength(3);
    expect(new Set(ids)).toEqual(new Set(["m0", "m1", "m2"]));
  });

  it("returns counting negatives under threshold when status is still Normal", () => {
    const mentions = ["2026-11-05", "2026-11-06"].map((day, index) => negative(`m${index}`, day));
    const ids = crisisEvidenceMentionIds({
      mentions,
      topik: "Harga",
      topicLabels,
      stored: new Map(),
      windowEnd: now,
    });
    expect(new Set(ids)).toEqual(new Set(["m0", "m1"]));
  });

  it("excludes negatives outside the rule window", () => {
    const mentions = [negative("old", "2026-10-20")];
    const ids = crisisEvidenceMentionIds({
      mentions,
      topik: "Harga",
      topicLabels,
      stored: new Map(),
      windowEnd: now,
    });
    expect(ids).toEqual([]);
  });

  it("includes non-negative mentions when stored rules use mention_count", () => {
    const mentions = [
      negative("m0", "2026-11-01"),
      { ...negative("m1", "2026-11-03"), sentiment: "positive" as const },
      negative("m2", "2026-11-05"),
    ];
    const ids = crisisEvidenceMentionIds({
      mentions,
      topik: "Harga",
      topicLabels,
      stored: new Map([
        [
          "harga",
          {
            topicId: "harga",
            waspadaRule: { type: "mention_count", threshold: 3, window_days: 7 },
            crisisRule: { type: "mention_count", threshold: 5, window_days: 7 },
            manualStatus: null,
          },
        ],
      ]),
      windowEnd: now,
    });
    expect(new Set(ids)).toEqual(new Set(["m0", "m1", "m2"]));
  });

  it("still returns counting mentions when manual override keeps status Normal", () => {
    const mentions = ["2026-11-01", "2026-11-02", "2026-11-03"].map((day, index) =>
      negative(`m${index}`, day),
    );
    const ids = crisisEvidenceMentionIds({
      mentions,
      topik: "Harga",
      topicLabels,
      stored: new Map([
        [
          "harga",
          {
            topicId: "harga",
            waspadaRule: { type: "negative_count", threshold: 3, window_days: 7 },
            crisisRule: { type: "negative_count", threshold: 5, window_days: 7 },
            manualStatus: "normal",
          },
        ],
      ]),
      windowEnd: now,
    });
    expect(ids).toHaveLength(3);
  });
});