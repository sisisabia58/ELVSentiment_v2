import { describe, expect, it } from "vitest";
import { mentionMatchesPantauSourceFilter, parsePantauSourceFilter } from "./source-filter";

describe("parsePantauSourceFilter", () => {
  it("accepts youtube, google_news, and legacy social sources", () => {
    expect(parsePantauSourceFilter("youtube")).toBe("youtube");
    expect(parsePantauSourceFilter("tiktok")).toBe("tiktok");
    expect(parsePantauSourceFilter("google_news")).toBe("google_news");
  });

  it("treats unknown values as all", () => {
    expect(parsePantauSourceFilter("web")).toBe("all");
    expect(parsePantauSourceFilter("")).toBe("all");
  });
});

describe("mentionMatchesPantauSourceFilter", () => {
  it("filters youtube mentions when sumber=youtube", () => {
    expect(mentionMatchesPantauSourceFilter("youtube", "youtube")).toBe(true);
    expect(mentionMatchesPantauSourceFilter("threads", "youtube")).toBe(false);
  });

  it("filters google_news mentions when sumber=google_news", () => {
    expect(mentionMatchesPantauSourceFilter("google_news", "google_news")).toBe(true);
    expect(mentionMatchesPantauSourceFilter("threads", "google_news")).toBe(false);
  });
});