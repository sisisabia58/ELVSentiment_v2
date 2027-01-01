import { describe, expect, it } from "vitest";
import { presentMention, type StoredMention } from "./present";
import { readMonitorPolicy } from "./policy";
import {
  mentionMatchesAdaFrasaPemicuFilter,
  mentionMatchesFrasaDrilldown,
  normalizeStoredTriggerPhrases,
  NEGATIVE_TRIGGER_PHRASES_LABEL,
  parseAdaFrasaPemicuFilter,
  parseFrasaDrilldownFilter,
  resolveNegativeTriggerPhrases,
  storedTriggerPhrasesForListFilter,
} from "./negative-trigger-phrases";

const baseRow: StoredMention = {
  id: "m1",
  source: "threads",
  excerpt: "Saldo kepotong di Tukuliling, minumannya nggak keluar",
  url: null,
  author: null,
  postedAt: "2026-01-01T00:00:00Z",
  collectedAt: "2026-01-01T00:00:00Z",
  scoringStatus: "succeeded",
  sourcePostUnavailable: false,
  readAt: null,
  relevanceNoul: 1,
  sentiment: "negative",
  sentimentConfidence: 1,
  topicNouls: [],
  correction: null,
  correctionAt: null,
  attentionId: null,
  attentionUnread: false,
  associationStatuses: [],
  keywordRolesMatched: [],
  matchedVariants: [],
  storyOutletCount: 1,
  negativeTriggerPhrases: ["minumannya nggak keluar"],
};

describe("negative trigger phrases", () => {
  it("exposes Indonesian label constant", () => {
    expect(NEGATIVE_TRIGGER_PHRASES_LABEL).toBe("Frasa pemicu");
  });

  it("returns phrases only for negative sentiment", () => {
    expect(
      resolveNegativeTriggerPhrases({
        sentiment: "negative",
        stored: ["stok habis"],
        triageVerifiedExcerpt: null,
      }),
    ).toEqual(["stok habis"]);
    expect(
      resolveNegativeTriggerPhrases({
        sentiment: "neutral",
        stored: ["stok habis"],
        triageVerifiedExcerpt: "stok habis",
      }),
    ).toEqual([]);
  });

  it("falls back to triage excerpt when stored list is empty", () => {
    expect(
      resolveNegativeTriggerPhrases({
        sentiment: "negative",
        stored: [],
        triageVerifiedExcerpt: "  stok habis  ",
      }),
    ).toEqual(["stok habis"]);
  });

  it("deduplicates normalized stored phrases", () => {
    expect(normalizeStoredTriggerPhrases(["stok habis", "STOK HABIS", "a"])).toEqual(["stok habis"]);
  });

  it("maps stored phrases through presentMention for Jev negatives", () => {
    const presented = presentMention(baseRow, readMonitorPolicy().scoring);
    expect(presented.negativeTriggerPhrases).toEqual(["minumannya nggak keluar"]);
    expect(presented.storedNegativeTriggerPhrases).toEqual(["minumannya nggak keluar"]);
  });

  it("parses ada_frasa_pemicu URL values", () => {
    expect(parseAdaFrasaPemicuFilter("1")).toBe(true);
    expect(parseAdaFrasaPemicuFilter("true")).toBe(true);
    expect(parseAdaFrasaPemicuFilter("0")).toBe(false);
    expect(parseAdaFrasaPemicuFilter(undefined)).toBe(false);
  });

  it("parses frasa drill-down URL values", () => {
    expect(parseFrasaDrilldownFilter("antreannya panjang")).toBe("antreannya panjang");
    expect(parseFrasaDrilldownFilter("  dua   kata  ")).toBe("dua kata");
    expect(parseFrasaDrilldownFilter("")).toBeNull();
  });

  it("list filter uses stored phrases only, not triage excerpt fallback", () => {
    expect(
      storedTriggerPhrasesForListFilter({
        sentiment: "negative",
        storedNegativeTriggerPhrases: [],
      }),
    ).toEqual([]);
    expect(
      storedTriggerPhrasesForListFilter({
        sentiment: "negative",
        storedNegativeTriggerPhrases: ["stok habis"],
      }),
    ).toEqual(["stok habis"]);
    expect(
      mentionMatchesAdaFrasaPemicuFilter({
        bucket: "included",
        sentiment: "positive",
        storedNegativeTriggerPhrases: ["stok habis"],
      }),
    ).toBe(false);
    expect(
      mentionMatchesAdaFrasaPemicuFilter({
        bucket: "included",
        sentiment: "negative",
        storedNegativeTriggerPhrases: [],
      }),
    ).toBe(false);
    expect(
      mentionMatchesAdaFrasaPemicuFilter({
        bucket: "excluded",
        sentiment: "negative",
        storedNegativeTriggerPhrases: ["stok habis"],
      }),
    ).toBe(false);
    expect(
      mentionMatchesAdaFrasaPemicuFilter({
        bucket: "included",
        sentiment: "negative",
        storedNegativeTriggerPhrases: ["stok habis"],
      }),
    ).toBe(true);
  });

  it("matches frasa drill-down with Indonesian case folding", () => {
    const mention = {
      sentiment: "negative" as const,
      storedNegativeTriggerPhrases: ["Antreannya Panjang"],
    };
    expect(mentionMatchesFrasaDrilldown(mention, "antreannya panjang")).toBe(true);
    expect(mentionMatchesFrasaDrilldown(mention, "lain")).toBe(false);
  });
});