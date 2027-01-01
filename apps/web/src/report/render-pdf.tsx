import { renderToBuffer } from "@react-pdf/renderer";
import type { ReportExportDataV1 } from "./report-export-data";
import { buildPdfMetrics, PantauReportDocument, type PdfMetrics } from "./pdf/document";
import { registerPdfFonts } from "./pdf/register-fonts";

export { buildPdfMetrics, type PdfMetrics };

export async function renderReportPdf(
  data: ReportExportDataV1,
  options: { showTopicCounts: boolean },
): Promise<Buffer> {
  registerPdfFonts();
  return renderToBuffer(
    <PantauReportDocument data={data} showTopicCounts={options.showTopicCounts} />,
  );
}

export function pdfFilename(data: ReportExportDataV1): string {
  const slug = data.snapshot.brandName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  const safeSlug = slug.length > 0 ? slug : data.projectId.slice(0, 8);
  return `laporan-${safeSlug}-${data.range}.pdf`;
}