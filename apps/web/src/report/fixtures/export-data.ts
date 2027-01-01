import type { ReportExportDataV1 } from "../report-export-data";

export const fixtureReportExportDataV1: ReportExportDataV1 = {
  version: 1,
  projectId: "p-fixture",
  lens: "customer_voice",
  range: "7",
  source: "all",
  window: {
    start: "2026-10-31T17:00:00.000Z",
    end: "2026-11-07T17:00:00.000Z",
    label: "7 hari",
  },
  dashboard: {
    score: 12.5,
    totals: { positif: 10, netral: 5, negatif: 3, total: 18 },
    includedBucket: 20,
    brandShareDenominator: 18,
    attentionInRange: 2,
    uncertainInRange: 1,
    comparison: { score: null, mentions: null, attention: null, uncertain: null },
  },
  snapshot: {
    version: 1,
    brandName: "QA Brand",
    score: 12.5,
    totals: { positif: 10, netral: 5, negatif: 3, total: 18 },
    includedBucket: 20,
    brandShareDenominator: 18,
    topics: [{ label: "Harga", count: 4 }],
    trend: [{ date: "2026-11-01", positif: 1, netral: 0, negatif: 0, total: 1, score: 10 }],
    shareOfCollectedMentions: [{ source: "threads", count: 12, percent: 67 }],
    attentionInRange: 2,
    uncertainInRange: 1,
    comparison: { score: null, mentions: null, attention: null, uncertain: null },
  },
  comparison: {
    entities: [
      { id: "brand", label: "QA Brand", role: "brand" },
      { id: "competitor:rival", label: "Rival", role: "competitor", keyword: "rival" },
    ],
    dailyTrend: [],
    shareOfCollected: [
      { entityId: "brand", count: 12, percent: 60 },
      { entityId: "competitor:rival", count: 8, percent: 40 },
    ],
    sharedTopics: [],
  },
  negativeTriggerHighlights: [
    {
      mentionId: "m-fixture-neg",
      excerpt: "Antrean panjang di outlet",
      topicLabel: "Harga",
      phrases: ["antreannya panjang"],
    },
  ],
  crisis: [
    {
      topicId: "harga",
      topicLabel: "Harga",
      level: "normal",
      waspadaRule: { type: "negative_count", threshold: 3, window_days: 7 },
      crisisRule: { type: "negative_count", threshold: 5, window_days: 7 },
      manualStatus: null,
      evidenceIds: [],
      ruleSummary: "≥3 sebutan negatif dalam 7 hari",
    },
  ],
  narrative: {
    status: "done",
    displayBody: "Narasi uji.",
    reviewedAt: null,
    failureCode: null,
  },
  topMediaOutlets: [{ source: "threads", label: "Threads", count: 12, outletStories: 2 }],
  generatedAt: "2026-11-07T12:00:00.000Z",
};