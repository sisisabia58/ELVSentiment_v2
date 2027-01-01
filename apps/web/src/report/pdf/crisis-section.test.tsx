import { describe, expect, it } from "vitest";
import type { TopicCrisisView } from "@/monitor/crisis-load";
import { lensDashboardCopy } from "@/monitor/policy";
import { crisisReportLines } from "../crisis-presentation";
import { fixtureReportExportDataV1 } from "../fixtures/export-data";

describe("CrisisSection PDF content", () => {
  it("lists topic level and rule summary when crisis rows exist", () => {
    const lines = crisisReportLines(fixtureReportExportDataV1.crisis);
    expect(lines[0]?.topicLabel).toBe("Harga");
    expect(lines[0]?.levelLabel).toBe("Normal");
    expect(lines[0]?.summary).toBe("≥3 sebutan negatif dalam 7 hari");
  });

  it("shows lens empty copy when topics are not shown", () => {
    expect(lensDashboardCopy(fixtureReportExportDataV1.lens).topicsEmpty).toBe(
      "Belum ada topik yang dapat ditampilkan.",
    );
    expect(crisisReportLines([] as TopicCrisisView[])).toEqual([]);
  });
});