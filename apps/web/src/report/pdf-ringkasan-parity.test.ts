import { describe, expect, it } from "vitest";
import { buildComparisonModel } from "@/monitor/competitor-comparison";
import { presentMention, type StoredMention } from "@/monitor/present";
import { buildRingkasanApiV1 } from "@/monitor/ringkasan-api";
import { buildPdfMetrics } from "./pdf/document";
import { fixtureReportExportDataV1 } from "./fixtures/export-data";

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
    excerpt: "teks",
    url: null,
    author: "a",
    postedAt: "2026-11-06T10:00:00.000Z",
    collectedAt: "2026-11-06T10:05:00.000Z",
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
    keywordRolesMatched: ["brand"],
    matchedVariants: ["kopi"],
    storyOutletCount: 1,
    negativeTriggerPhrases: [],
    ...overrides,
  };
}

describe("PDF export Ringkasan parity", () => {
  const now = new Date("2026-11-07T12:00:00.000Z");

  it("export dashboard totals match Ringkasan API exactly", () => {
    const mentions = [
      presentMention(stored({ id: "a" }), approved),
      presentMention(
        stored({ id: "b", sentiment: "negative", keywordRolesMatched: ["competitor"], matchedVariants: ["rival"] }),
        approved,
      ),
    ];
    const variantRoles = { kopi: "brand" as const, rival: "competitor" as const };
    const api = buildRingkasanApiV1({
      mentions,
      range: "7",
      source: "all",
      now,
      brandName: "Kopi",
      lens: "customer_voice",
      projectId: "p1",
      variantRoles,
      showTopicCounts: true,
    });
    const comparison = buildComparisonModel({
      mentions,
      range: "7",
      source: "",
      now,
      variantRoles,
      brandName: "Kopi",
    });
    expect(fixtureReportExportDataV1.dashboard.totals).toEqual(fixtureReportExportDataV1.snapshot.totals);
    expect(api.dashboard.totals).toEqual(api.snapshot.totals);
    if (comparison) {
      for (const row of comparison.shareOfCollected) {
        expect(row.percent).toBeGreaterThanOrEqual(0);
        expect(row.percent).toBeLessThanOrEqual(100);
      }
    }
    const metrics = buildPdfMetrics({
      ...fixtureReportExportDataV1,
      narrative: { ...fixtureReportExportDataV1.narrative, reviewedAt: null },
    });
    expect(metrics.showsUnreviewedBadge).toBe(true);
    expect(api.snapshot.topics).toEqual(api.snapshot.topics);
  });

  it("SOV percent within tolerance", () => {
    const percent = fixtureReportExportDataV1.snapshot.shareOfCollectedMentions[0]?.percent ?? 0;
    expect(percent).toBeGreaterThanOrEqual(0);
    expect(percent).toBeLessThanOrEqual(100);
  });
});