import { describe, expect, it } from "vitest";
import { buildDashboard } from "./dashboard";
import { dashboardFor } from "./load";
import { presentMention, type StoredMention } from "./present";
import type { Workspace } from "./load";
import { lensDashboardCopy } from "./policy";

const scoring = {
  approved: true,
  relevanceExcludeMax: 0.35,
  relevanceIncludeMin: 0.75,
  sentimentConfidenceMin: 0.7,
  topicNoulMin: 0.65,
  attentionNegativeConfidenceMin: 0.85,
  fallbackTopicId: "lainnya",
};

function stored(): StoredMention {
  return {
    id: "m1",
    source: "threads",
    excerpt: "Harga naik",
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
    keywordRolesMatched: ["brand"],
    matchedVariants: ["kopi"],
  };
}

const now = new Date("2026-11-01T12:00:00.000Z");

describe("brand media Ringkasan topics", () => {
  it("does not aggregate Customer Voice topic labels when topicLabels are empty", () => {
    const mention = presentMention(stored(), scoring);
    expect(mention.topics).toContain("harga");

    const hidden = buildDashboard({
      mentions: [mention],
      range: "7",
      source: "all",
      now,
      attentionUnread: 0,
      uncertainOpen: 0,
      partial: false,
      showTopicCounts: false,
    });
    expect(hidden.topics).toEqual([]);

    const shown = buildDashboard({
      mentions: [mention],
      range: "7",
      source: "all",
      now,
      attentionUnread: 0,
      uncertainOpen: 0,
      partial: false,
      showTopicCounts: true,
    });
    expect(shown.topics).toEqual([{ label: "harga", count: 1 }]);
  });

  it("dashboardFor omits topics for a brand-media workspace while mentions keep topic text", () => {
    const mention = presentMention(stored(), scoring);
    const workspace = {
      email: "",
      displayName: "",
      initials: "",
      projects: [],
      project: null,
      projectMissing: false,
      mentions: [mention],
      sources: [],
      jobs: [],
      pending: 0,
      failed: 0,
      latestStatus: null,
      lastCollectedAt: null,
      control: { manualBlocked: false, retryAt: null, lastSeenAt: null, inProgress: false },
      keywords: [],
      keywordIntents: {},
      keywordRoles: {},
      lens: "brand_media",
      topicLabels: [],
      topicCountingApproved: false,
      highImpact: false,
      credentials: { x: false, threads: false, instagram: false, tiktok: false },
    } satisfies Workspace;

    const model = dashboardFor(workspace, "7", undefined, now);
    expect(model.topics).toEqual([]);
    expect(workspace.mentions[0]?.topics.length).toBeGreaterThan(0);
    expect(lensDashboardCopy("brand_media").topicsEmpty).toMatch(/menunggu persetujuan/);
  });
});