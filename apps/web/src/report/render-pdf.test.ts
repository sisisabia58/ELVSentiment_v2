import { describe, expect, it, vi } from "vitest";
import { buildPdfMetrics } from "./pdf/document";
import { fixtureReportExportDataV1 } from "./fixtures/export-data";

vi.mock("@react-pdf/renderer", () => ({
  renderToBuffer: vi.fn(async () => Buffer.alloc(2048, 1)),
  Font: { register: vi.fn() },
  Document: "Document",
  Page: "Page",
  Text: "Text",
  View: "View",
  Image: "Image",
  StyleSheet: { create: (styles: unknown) => styles },
}));

import { renderReportPdf } from "./render-pdf";

describe("renderReportPdf", () => {
  it("returns a buffer and metrics show unreviewed narrative", async () => {
    const metrics = buildPdfMetrics(fixtureReportExportDataV1);
    expect(metrics.sectionCount).toBe(7);
    expect(metrics.showsUnreviewedBadge).toBe(true);
    expect(metrics.narrativeReviewed).toBe(false);
    const buffer = await renderReportPdf(fixtureReportExportDataV1, { showTopicCounts: true });
    expect(buffer.length).toBeGreaterThan(1000);
  });
});