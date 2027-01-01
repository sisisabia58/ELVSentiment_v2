import { describe, expect, it } from "vitest";
import type { TopicCrisisView } from "@/monitor/crisis-load";
import {
  crisisPreviewCardBody,
  crisisReportLines,
  crisisRowSummaryText,
} from "./crisis-presentation";

const waspadaRow: TopicCrisisView = {
  topicId: "harga",
  topicLabel: "Harga",
  level: "waspada",
  waspadaRule: { type: "negative_count", threshold: 3, window_days: 7 },
  crisisRule: { type: "negative_count", threshold: 5, window_days: 7 },
  manualStatus: null,
  ruleFired: "waspada",
  evidenceIds: ["m1", "m2", "m3"],
  ruleSummary: "≥3 sebutan negatif dalam 7 hari",
};

describe("crisis presentation for Laporan", () => {
  it("formats Waspada row with evidence count", () => {
    const [line] = crisisReportLines([waspadaRow]);
    expect(line?.levelLabel).toBe("Waspada");
    expect(line?.summary).toBe("≥3 sebutan negatif dalam 7 hari");
    expect(line?.evidenceLine).toBe("3 sebutan bukti");
  });

  it("uses manual override copy when no rule fired", () => {
    expect(
      crisisRowSummaryText({
        ...waspadaRow,
        ruleFired: undefined,
        manualStatus: "crisis",
      }),
    ).toBe("Override manual oleh pemilik");
  });

  it("preview card mirrors PDF lines", () => {
    const body = crisisPreviewCardBody([waspadaRow], true, "empty");
    expect(body).toContain("Harga: Waspada");
    expect(body).toContain("≥3 sebutan negatif dalam 7 hari");
  });

  it("preview uses server-provided empty copy", () => {
    const empty = "Belum ada topik yang dapat ditampilkan.";
    expect(crisisPreviewCardBody([], false, empty)).toBe(empty);
  });
});