import { describe, expect, it } from "vitest";
import { extractText } from "unpdf";
import { fixtureReportExportDataV1 } from "./fixtures/export-data";
import { renderReportPdf } from "./render-pdf";

describe("renderReportPdf crisis rule glyphs", () => {
  it("extracted PDF text includes ≥3 spacing for crisis rule lines", async () => {
    const buffer = await renderReportPdf(fixtureReportExportDataV1, { showTopicCounts: true });
    const { text } = await extractText(new Uint8Array(buffer));
    const joined = Array.isArray(text) ? text.join("\n") : text;
    expect(joined).toContain("≥3 sebutan negatif dalam 7 hari");
    expect(joined).not.toMatch(/e3sebutan/);
  });

  it("extracted PDF text includes Frasa pemicu verbatim from export", async () => {
    const buffer = await renderReportPdf(fixtureReportExportDataV1, { showTopicCounts: true });
    const { text } = await extractText(new Uint8Array(buffer));
    const joined = Array.isArray(text) ? text.join("\n") : text;
    expect(joined).toContain("Frasa pemicu");
    expect(joined).toContain("antreannya panjang");
  });
});