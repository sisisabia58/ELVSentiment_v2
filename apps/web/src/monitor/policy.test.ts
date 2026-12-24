import { describe, expect, it } from "vitest";
import { buildDashboard } from "./dashboard";
import { buildTopicCrisisViews } from "./crisis-load";
import {
  brandMediaSampleTopicListActive,
  lensDashboardCopy,
  readMonitorPolicy,
  readMonitorPolicyForLens,
} from "./policy";
import { presentMention, type StoredMention } from "./present";

const PROPOSED_NUMBERS = {
  relevanceExcludeMax: 0.35,
  relevanceIncludeMin: 0.75,
  sentimentConfidenceMin: 0.7,
  topicNoulMin: 0.65,
  attentionNegativeConfidenceMin: 0.85,
};

const TOPIC_IDS = [
  "harga",
  "kualitas",
  "layanan",
  "pengiriman",
  "promo",
  "stok",
  "kemasan",
  "pengalaman",
];

describe("readMonitorPolicy", () => {
  it("returns the five proposed threshold numbers", () => {
    const { scoring } = readMonitorPolicy();
    expect(scoring.relevanceExcludeMax).toBe(PROPOSED_NUMBERS.relevanceExcludeMax);
    expect(scoring.relevanceIncludeMin).toBe(PROPOSED_NUMBERS.relevanceIncludeMin);
    expect(scoring.sentimentConfidenceMin).toBe(PROPOSED_NUMBERS.sentimentConfidenceMin);
    expect(scoring.topicNoulMin).toBe(PROPOSED_NUMBERS.topicNoulMin);
    expect(scoring.attentionNegativeConfidenceMin).toBe(PROPOSED_NUMBERS.attentionNegativeConfidenceMin);
  });

  it("keeps high impact off per launch config", () => {
    expect(readMonitorPolicy().highImpact).toBe(false);
  });

  it("loads eight topic labels and lainnya fallback from repo config", () => {
    const policy = readMonitorPolicy();
    expect(policy.scoring.fallbackTopicId).toBe("lainnya");
    expect(policy.topicLabels).toHaveLength(8);
    expect(policy.topicLabels.map((label) => label.id)).toEqual(TOPIC_IDS);
    for (const label of policy.topicLabels) {
      expect(label).toEqual(expect.objectContaining({ id: expect.any(String), label: expect.any(String) }));
      expect(label).not.toHaveProperty("instructions");
    }
  });

  it("exposes topicQuestions for scoring without the fallback id", () => {
    const { topicQuestions } = readMonitorPolicy();
    expect(topicQuestions).toHaveLength(8);
    expect(topicQuestions.map((question) => question.id)).toEqual(TOPIC_IDS);
    expect(topicQuestions.some((question) => question.id === "lainnya")).toBe(false);
    for (const question of topicQuestions) {
      expect(question.instructions.trim().length).toBeGreaterThan(0);
    }
  });
});

describe("readMonitorPolicyForLens", () => {
  it("returns eight customer-voice topics unchanged", () => {
    const policy = readMonitorPolicyForLens("customer_voice");
    expect(policy.topicLabels).toHaveLength(8);
    expect(policy.topicLabels.map((label) => label.id)).toEqual(TOPIC_IDS);
    expect(policy.topicCountingApproved).toBe(true);
  });

  it("exposes sample brand-media topics while approval stays off", () => {
    expect(brandMediaSampleTopicListActive()).toBe(true);
    const policy = readMonitorPolicyForLens("brand_media");
    expect(policy.topicLabels.length).toBeGreaterThanOrEqual(4);
    expect(policy.topicLabels.map((label) => label.id)).toContain("reputasi");
    expect(policy.topicQuestions.length).toBe(policy.topicLabels.length);
    expect(policy.topicCountingApproved).toBe(true);
    expect(policy.scoring.approved).toBe(true);
    expect(policy.scoring.fallbackTopicId).toBe("lainnya");
  });

  it("routes a scored judgment onto a sample topic for Ringkasan counts", () => {
    const policy = readMonitorPolicyForLens("brand_media");
    const stored: StoredMention = {
      id: "bm-score",
      source: "threads",
      excerpt: "Skandal merusak reputasi",
      url: null,
      author: "media",
      postedAt: "2026-11-05T00:00:00.000Z",
      collectedAt: "2026-11-05T00:05:00.000Z",
      scoringStatus: "succeeded",
      sourcePostUnavailable: false,
      readAt: null,
      relevanceNoul: 0.95,
      sentiment: "negative",
      sentimentConfidence: 0.92,
      topicNouls: [{ id: "reputasi", noul: 0.88 }],
      correction: null,
      correctionAt: null,
      attentionId: null,
      attentionUnread: false,
      associationStatuses: [],
      keywordRolesMatched: ["brand"],
      matchedVariants: ["merek"],
    };
    const mention = presentMention(stored, policy.scoring);
    expect(mention.bucket).toBe("included");
    expect(mention.topics).toEqual(["reputasi"]);

    const model = buildDashboard({
      mentions: [mention],
      range: "7",
      source: "all",
      now: new Date("2026-11-07T12:00:00.000Z"),
      attentionUnread: 0,
      uncertainOpen: 0,
      partial: false,
      showTopicCounts: policy.topicLabels.length > 0,
    });
    expect(model.topics).toEqual([{ label: "reputasi", count: 1 }]);
  });

  it("uses sample dashboard copy instead of pending-approval empty state", () => {
    const copy = lensDashboardCopy("brand_media");
    expect(copy.topicsSubtitle).toMatch(/belum disetujui/i);
    expect(copy.topicsEmpty).not.toContain("menunggu persetujuan");
    expect(lensDashboardCopy("customer_voice").topicsEmpty).not.toContain("menunggu persetujuan");
  });

  it("builds crisis rows from sample topic labels with default Waspada/Krisis rules", () => {
    const policy = readMonitorPolicyForLens("brand_media");
    const stored: StoredMention = {
      id: "bm1",
      source: "threads",
      excerpt: "Skandal",
      url: null,
      author: "media",
      postedAt: "2026-11-05T00:00:00.000Z",
      collectedAt: "2026-11-05T00:05:00.000Z",
      scoringStatus: "succeeded",
      sourcePostUnavailable: false,
      readAt: null,
      relevanceNoul: 0.95,
      sentiment: "negative",
      sentimentConfidence: 0.9,
      topicNouls: [{ id: "reputasi", noul: 0.9 }],
      correction: null,
      correctionAt: null,
      attentionId: null,
      attentionUnread: false,
      associationStatuses: [],
      keywordRolesMatched: ["brand"],
      matchedVariants: ["merek"],
    };
    const scoring = {
      approved: true,
      relevanceExcludeMax: 0.35,
      relevanceIncludeMin: 0.75,
      sentimentConfidenceMin: 0.7,
      topicNoulMin: 0.65,
      attentionNegativeConfidenceMin: 0.85,
      fallbackTopicId: "lainnya",
    };
    const mention = presentMention(stored, scoring);
    const crisis = buildTopicCrisisViews({
      mentions: [mention],
      topicLabels: policy.topicLabels,
      stored: new Map(),
      windowEnd: new Date("2026-11-07T12:00:00.000Z"),
    });
    const reputasi = crisis.find((row) => row.topicId === "reputasi");
    expect(reputasi?.topicLabel).toBe("Reputasi merek");
    expect(reputasi?.level).toBe("normal");
    expect(reputasi?.waspadaRule.threshold).toBe(3);
    expect(reputasi?.crisisRule.threshold).toBe(5);
  });
});
