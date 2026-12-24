import { describe, expect, it } from "vitest";
import { assertWaspadaNotStricterThanCrisis } from "./crisis-validate";

const waspada = { type: "negative_count" as const, threshold: 3, window_days: 7 };
const crisis = { type: "negative_count" as const, threshold: 5, window_days: 7 };

describe("assertWaspadaNotStricterThanCrisis", () => {
  it("accepts Elevate-approved defaults", () => {
    expect(assertWaspadaNotStricterThanCrisis(waspada, crisis)).toBeNull();
  });

  it("rejects when waspada threshold is stricter than crisis", () => {
    expect(
      assertWaspadaNotStricterThanCrisis(
        { type: "negative_count", threshold: 6, window_days: 7 },
        crisis,
      ),
    ).toMatch(/tidak boleh lebih ketat/i);
  });
});