import { describe, expect, it } from "vitest";
import { isCompetitorOnly, parseKeywordRole, roleLabel } from "./keyword-role";

describe("keyword role", () => {
  it("parses valid roles and defaults unknown to brand", () => {
    expect(parseKeywordRole("brand")).toBe("brand");
    expect(parseKeywordRole("product")).toBe("product");
    expect(parseKeywordRole("spokesperson")).toBe("spokesperson");
    expect(parseKeywordRole("competitor")).toBe("competitor");
    expect(parseKeywordRole("other")).toBe("brand");
    expect(parseKeywordRole(null)).toBe("brand");
  });

  it("labels roles in Indonesian", () => {
    expect(roleLabel("brand")).toBe("Merek");
    expect(roleLabel("competitor")).toBe("Pesaing");
  });

  it("detects competitor-only role sets", () => {
    expect(isCompetitorOnly(["competitor"])).toBe(true);
    expect(isCompetitorOnly(["competitor", "competitor"])).toBe(true);
    expect(isCompetitorOnly(["brand", "competitor"])).toBe(false);
    expect(isCompetitorOnly([])).toBe(false);
  });
});