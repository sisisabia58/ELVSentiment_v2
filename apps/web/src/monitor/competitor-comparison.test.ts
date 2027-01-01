import { describe, expect, it } from "vitest";
import type { PresentedMention } from "./present";
import { BRAND_ENTITY_ID, competitorEntityId } from "./entity-attribution";
import { buildComparisonModel } from "./competitor-comparison";

const now = new Date("2026-11-07T12:00:00.000Z");

function mention(
  id: string,
  day: string,
  roles: PresentedMention["keywordRolesMatched"],
  variants: string[],
  topics: string[] = ["harga"],
): PresentedMention {
  return {
    id,
    source: "threads",
    excerpt: "teks",
    url: null,
    authorLabel: "a",
    handle: "@a",
    initials: "A",
    postedAt: `${day}T08:00:00.000Z`,
    collectedAt: `${day}T09:00:00.000Z`,
    occurredAt: `${day}T08:00:00.000Z`,
    read: false,
    bucket: "included",
    sentiment: "neutral",
    relevance: "relevant",
    topics,
    relevanceConfidence: 0.9,
    sentimentConfidence: 0.9,
    corrected: false,
    confirmed: false,
    correctionAt: null,
    originalSentiment: "neutral",
    originalRelevance: "relevant",
    uncertainFields: [],
    needsAttention: false,
    attentionUnread: false,
    attentionId: null,
    sourcePostUnavailable: false,
    scoringStatus: "succeeded",
    textMatch: "literal",
    keywordRolesMatched: roles,
    matchedVariants: variants,
    storyOutletCount: 1,
    negativeTriggerPhrases: [],
  };
}

describe("buildComparisonModel", () => {
  const variantRoles = { kopi: "brand" as const, murni: "competitor" as const, seru: "competitor" as const };
  const mentions = [
    mention("b1", "2026-11-05", ["brand"], ["kopi"]),
    mention("c1", "2026-11-05", ["competitor"], ["murni"]),
    mention("c2", "2026-11-06", ["competitor"], ["seru"]),
  ];

  it("builds aligned daily trend and entity pangsa for brand plus two competitors", () => {
    const model = buildComparisonModel({
      mentions,
      range: "7",
      source: "",
      now,
      variantRoles,
      brandName: "Kopi Kita",
      topicLabelById: { harga: "Harga" },
    });
    expect(model).not.toBeNull();
    expect(model!.entities).toHaveLength(3);
    expect(model!.dailyTrend).toHaveLength(7);
    expect(model!.dailyTrend.every((row) => Object.keys(row.entities).length === 3)).toBe(true);
    const brandShare = model!.shareOfCollected.find((row) => row.entityId === BRAND_ENTITY_ID);
    expect(brandShare?.count).toBe(1);
    expect(model!.shareOfCollected.find((row) => row.entityId === competitorEntityId("murni"))?.count).toBe(1);
  });

  it("narrows pangsa to mentions matching focusKeyword", () => {
    const model = buildComparisonModel({
      mentions,
      range: "7",
      source: "",
      now,
      variantRoles,
      brandName: "Kopi Kita",
      topicLabelById: { harga: "Harga" },
      focusKeyword: "kopi",
    });
    const brandShare = model!.shareOfCollected.find((row) => row.entityId === BRAND_ENTITY_ID);
    expect(brandShare?.count).toBe(1);
    expect(brandShare?.percent).toBe(100);
    expect(model!.shareOfCollected.find((row) => row.entityId === competitorEntityId("murni"))?.count).toBe(0);
    expect(model!.shareOfCollected.find((row) => row.entityId === competitorEntityId("seru"))?.count).toBe(0);
  });

  it("shows honest zero pangsa when focusing a competitor with no rows", () => {
    const soloBrand = [mention("b1", "2026-11-05", ["brand"], ["kopi"])];
    const model = buildComparisonModel({
      mentions: soloBrand,
      range: "7",
      source: "",
      now,
      variantRoles,
      brandName: "Kopi Kita",
      focusKeyword: "murni",
    });
    const competitorShare = model!.shareOfCollected.find((row) => row.entityId === competitorEntityId("murni"));
    expect(competitorShare?.count).toBe(0);
    expect(competitorShare?.percent).toBe(0);
  });

  it("returns null without competitor keywords", () => {
    expect(
      buildComparisonModel({
        mentions,
        range: "7",
        source: "",
        now,
        variantRoles: { kopi: "brand" },
        brandName: "Kopi Kita",
      }),
    ).toBeNull();
  });
});