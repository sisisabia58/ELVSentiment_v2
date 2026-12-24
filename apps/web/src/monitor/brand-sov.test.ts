import { describe, expect, it } from "vitest";
import { brandShareDenominator, keywordRolesForMention } from "./brand-sov";

describe("brandShareDenominator", () => {
  const variantRoles = { "Kopi A": "brand", "Kopi B": "competitor" } as const;

  it("excludes competitor-only mentions from the denominator", () => {
    const mentions = [
      { keywordRolesMatched: ["brand"] as const },
      { keywordRolesMatched: ["brand", "competitor"] as const },
      { keywordRolesMatched: ["competitor"] as const },
    ];
    expect(brandShareDenominator(mentions, variantRoles)).toBe(2);
  });

  it("falls back to matched variants when associations are empty", () => {
    const mention = { matchedVariants: ["Kopi B"] };
    expect(keywordRolesForMention(mention, variantRoles)).toEqual(["competitor"]);
    expect(brandShareDenominator([mention], variantRoles)).toBe(0);
  });

  it("uses brand default when a variant role is unknown", () => {
    expect(keywordRolesForMention({ matchedVariants: ["unknown"] }, {})).toEqual(["brand"]);
  });
});