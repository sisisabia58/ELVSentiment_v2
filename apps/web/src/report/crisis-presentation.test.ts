import { describe, expect, it } from "vitest";
import type { TopicCrisisView } from "@/monitor/crisis-load";
import {
  crisisPreviewCardBody,
  crisisReportLines,
  crisisRowSummaryText,
  crisisTopicsEmptyCopy,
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
    const body = crisisPreviewCardBody([waspadaRow], "customer_voice", true);
    expect(body).toContain("Harga: Waspada");
    expect(body).toContain("≥3 sebutan negatif dalam 7 hari");
  });

  it("empty copy matches Ringkasan lens policy", () => {
    expect(crisisTopicsEmptyCopy("customer_voice")).toBe("Belum ada topik yang dapat ditampilkan.");
    expect(crisisPreviewCardBody([], "customer_voice", false)).toBe(crisisTopicsEmptyCopy("customer_voice"));
  });
});