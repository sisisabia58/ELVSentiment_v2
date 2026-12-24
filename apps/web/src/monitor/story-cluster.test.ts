import { describe, expect, it } from "vitest";
import { normalizeStoryText, storyClusterKey, storyOutletLabel } from "./story-cluster";

describe("storyClusterKey", () => {
  it("clusters the same headline across outlets", () => {
    const first = storyClusterKey({
      title: "Indomie Raup Penghargaan Internasional",
      url: "https://kompas.com/artikel/1",
      excerpt: "",
    });
    const second = storyClusterKey({
      title: "Indomie Raup Penghargaan Internasional!",
      url: "https://detik.com/finance/2",
      excerpt: "",
    });
    expect(first).toBeTruthy();
    expect(first).toBe(second);
  });

  it("normalizes Indonesian casing for stable keys", () => {
    expect(normalizeStoryText("  Kopi  Dingin!!  ")).toBe("kopi dingin");
  });
});

describe("storyOutletLabel", () => {
  it("shows outlet count only when at least two", () => {
    expect(storyOutletLabel(1)).toBeNull();
    expect(storyOutletLabel(3)).toBe("3 media meliput");
  });
});