import { describe, expect, it } from "vitest";
import { crisisRuleSummary, parseCrisisLevel, parseCrisisRule } from "./crisis-status";

describe("parseCrisisRule", () => {
  it("accepts approved Elevate defaults", () => {
    const waspada = parseCrisisRule({ type: "negative_count", threshold: 3, window_days: 7 });
    const crisis = parseCrisisRule({ type: "negative_count", threshold: 5, window_days: 7 });
    expect(waspada).toEqual({ type: "negative_count", threshold: 3, window_days: 7 });
    expect(crisis).toEqual({ type: "negative_count", threshold: 5, window_days: 7 });
    expect(crisisRuleSummary(waspada!)).toBe("≥3 sebutan negatif dalam 7 hari");
    expect(crisisRuleSummary(crisis!)).toBe("≥5 sebutan negatif dalam 7 hari");
  });

  it("accepts mention_count rules", () => {
    const rule = parseCrisisRule({ type: "mention_count", threshold: 10, window_days: 14 });
    expect(rule).toEqual({ type: "mention_count", threshold: 10, window_days: 14 });
    expect(crisisRuleSummary(rule!)).toBe("≥10 sebutan dalam 14 hari");
  });

  it("rejects invalid payloads", () => {
    expect(parseCrisisRule(null)).toBeNull();
    expect(parseCrisisRule({ type: "tier", threshold: 1, window_days: 7 })).toBeNull();
    expect(parseCrisisRule({ type: "negative_count", threshold: 0, window_days: 7 })).toBeNull();
    expect(parseCrisisRule({ type: "negative_count", threshold: 3, window_days: 31 })).toBeNull();
  });
});

describe("parseCrisisLevel", () => {
  it("parses manual override levels", () => {
    expect(parseCrisisLevel("crisis")).toBe("crisis");
    expect(parseCrisisLevel("waspada")).toBe("waspada");
    expect(parseCrisisLevel("normal")).toBe("normal");
    expect(parseCrisisLevel("urgent")).toBeNull();
  });
});