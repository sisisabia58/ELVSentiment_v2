import { describe, expect, it } from "vitest";
import {
  mentionMatchesTextMatchFilter,
  parseTextMatchFilter,
  TEXT_MATCH_LABEL,
  textMatchCounts,
  textMatchOf,
  textMatchWithCorrection,
} from "./relevance";
import type { PresentedMention } from "./present";

function mention(textMatch: PresentedMention["textMatch"]): PresentedMention {
  return { textMatch } as PresentedMention;
}

describe("text match", () => {
  it("maps association statuses to one honest result", () => {
    expect(textMatchOf([])).toBe("legacy_unassessed");
    expect(textMatchOf(["no_literal_match"])).toBe("no_literal_match");
    expect(textMatchOf(["no_literal_match", "literal_match"])).toBe("literal_match");
    expect(textMatchOf(["no_literal_match", "unknown_text"])).toBe("unknown_text");
  });

  it("lets owner tinjau override association-derived text match", () => {
    expect(textMatchWithCorrection([], { relevance: "relevant" })).toBe("literal_match");
    expect(textMatchWithCorrection(["unknown_text"], { relevance: "relevant" })).toBe("literal_match");
    expect(textMatchWithCorrection(["literal_match"], { relevance: "irrelevant" })).toBe("no_literal_match");
    expect(textMatchWithCorrection([], null)).toBe("legacy_unassessed");
  });

  it("names a legacy text check without sounding like a missing sentiment", () => {
    expect(TEXT_MATCH_LABEL.legacy_unassessed).toBe("Cocok teks belum dinilai");
  });

  it("counts candidates, literal matches, and undecided rows", () => {
    expect(
      textMatchCounts([
        mention("literal_match"),
        mention("no_literal_match"),
        mention("unknown_text"),
        mention("legacy_unassessed"),
      ]),
    ).toEqual({ candidates: 4, literal: 1, unknown: 2 });
  });

  it("parses cocok_teks URL filters", () => {
    expect(parseTextMatchFilter("cocok")).toBe("cocok");
    expect(parseTextMatchFilter("belum_pasti")).toBe("belum_pasti");
    expect(parseTextMatchFilter("tidak_cocok")).toBe("tidak_cocok");
    expect(parseTextMatchFilter("nope")).toBe("");
  });

  it("filters rows by derived text match", () => {
    expect(mentionMatchesTextMatchFilter(mention("literal_match"), "cocok")).toBe(true);
    expect(mentionMatchesTextMatchFilter(mention("no_literal_match"), "cocok")).toBe(false);
    expect(mentionMatchesTextMatchFilter(mention("unknown_text"), "belum_pasti")).toBe(true);
    expect(mentionMatchesTextMatchFilter(mention("legacy_unassessed"), "belum_pasti")).toBe(true);
    expect(mentionMatchesTextMatchFilter(mention("literal_match"), "belum_pasti")).toBe(false);
    expect(mentionMatchesTextMatchFilter(mention("no_literal_match"), "tidak_cocok")).toBe(true);
  });
});
