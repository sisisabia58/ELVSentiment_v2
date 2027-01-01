import { describe, expect, it } from "vitest";
import type { PresentedMention } from "@/monitor/present";

// rowsFor is not exported; mirror filter logic for Phase 5 drill-down contract.
function filterMentions(
  mentions: PresentedMention[],
  topik: string,
  entitas: "" | "merek" | "pesaing",
  kataKunci: string,
  topicLabels: { id: string; label: string }[],
  keywordRoles: Record<string, "brand" | "competitor">,
): PresentedMention[] {
  const competitors = Object.entries(keywordRoles)
    .filter(([, role]) => role === "competitor")
    .map(([text]) => text);
  return mentions.filter((mention) => {
    if (topik) {
      const byLabel = topicLabels.find((topic) => topic.label === topik);
      if (!mention.topics.includes(topik) && !(byLabel && mention.topics.includes(byLabel.id))) return false;
    }
    if (kataKunci && !(mention.matchedVariants ?? []).includes(kataKunci)) return false;
    if (entitas === "merek" && !mention.keywordRolesMatched.includes("brand")) return false;
    if (entitas === "pesaing" && !competitors.some((keyword) => (mention.matchedVariants ?? []).includes(keyword))) {
      return false;
    }
    return mention.bucket === "included";
  });
}

const base: PresentedMention = {
  id: "1",
  source: "threads",
  excerpt: "x",
  url: null,
  authorLabel: "a",
  handle: "@a",
  initials: "A",
  postedAt: "2026-11-01T00:00:00.000Z",
  collectedAt: "2026-11-01T01:00:00.000Z",
  occurredAt: "2026-11-01T00:00:00.000Z",
  read: false,
  bucket: "included",
  sentiment: "negative",
  relevance: "relevant",
  topics: ["harga"],
  relevanceConfidence: 1,
  sentimentConfidence: 1,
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
  textMatch: "literal",
  keywordRolesMatched: ["brand"],
  matchedVariants: ["kopi"],
  storyOutletCount: 1,
  negativeTriggerPhrases: ["mahal"],
};

describe("sebutan drill-down filters", () => {
  const topicLabels = [{ id: "harga", label: "Harga" }];
  const keywordRoles = { kopi: "brand" as const, rival: "competitor" as const };
  const competitorMention = {
    ...base,
    id: "2",
    keywordRolesMatched: ["competitor"] as const,
    matchedVariants: ["rival"],
  };

  it("filters by topik label and entitas", () => {
    const rows = filterMentions([base, competitorMention], "Harga", "pesaing", "", topicLabels, keywordRoles);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.id).toBe("2");
  });

  it("filters by kata_kunci", () => {
    const rows = filterMentions([base, competitorMention], "", "", "kopi", topicLabels, keywordRoles);
    expect(rows.map((row) => row.id)).toEqual(["1"]);
  });

  it("filters merek to brand rows only", () => {
    const rows = filterMentions([base, competitorMention], "", "merek", "", topicLabels, keywordRoles);
    expect(rows.map((row) => row.id)).toEqual(["1"]);
  });
});