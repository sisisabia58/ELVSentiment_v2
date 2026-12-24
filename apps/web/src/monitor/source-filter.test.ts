import { describe, expect, it } from "vitest";
import { mentionMatchesPantauSourceFilter, parsePantauSourceFilter } from "./source-filter";

describe("parsePantauSourceFilter", () => {
  it("accepts youtube and legacy social sources", () => {
    expect(parsePantauSourceFilter("youtube")).toBe("youtube");
    expect(parsePantauSourceFilter("tiktok")).toBe("tiktok");
  });

  it("treats google_news and unknown values as all", () => {
    expect(parsePantauSourceFilter("google_news")).toBe("all");
    expect(parsePantauSourceFilter("web")).toBe("all");
    expect(parsePantauSourceFilter("")).toBe("all");
  });
});

describe("mentionMatchesPantauSourceFilter", () => {
  it("filters youtube mentions when sumber=youtube", () => {
    expect(mentionMatchesPantauSourceFilter("youtube", "youtube")).toBe(true);
    expect(mentionMatchesPantauSourceFilter("threads", "youtube")).toBe(false);
  });
});