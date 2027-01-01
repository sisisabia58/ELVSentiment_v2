import { Document, Page } from "@react-pdf/renderer";
import type { ReportExportDataV1 } from "../report-export-data";
import { pdfStyles } from "./styles";
import {
  ComparisonSection,
  CoverSection,
  CrisisSection,
  MediaSection,
  PdfToc,
  SentimentSection,
  TopIssuesSection,
  TrendSection,
} from "./sections";

export type PdfMetrics = {
  sectionCount: number;
  showsUnreviewedBadge: boolean;
  narrativeReviewed: boolean;
  includesComparisonSection: boolean;
};

export function buildPdfMetrics(data: ReportExportDataV1): PdfMetrics {
  const hasComparison =
    Boolean(data.comparison) && (data.comparison?.shareOfCollected.length ?? 0) > 0;
  const sectionCount = hasComparison ? 7 : 6;
  const showsUnreviewedBadge =
    Boolean(data.narrative.displayBody?.trim()) && data.narrative.reviewedAt === null;
  return {
    sectionCount,
    showsUnreviewedBadge,
    narrativeReviewed: data.narrative.reviewedAt !== null,
    includesComparisonSection: hasComparison,
  };
}

export function PantauReportDocument(props: {
  data: ReportExportDataV1;
  showTopicCounts: boolean;
}) {
  const { data, showTopicCounts } = props;
  const hasComparison =
    Boolean(data.comparison) && (data.comparison?.shareOfCollected.length ?? 0) > 0;
  return (
    <Document>
      <Page size="A4" style={pdfStyles.page}>
        <PdfToc data={data} includeComparison={hasComparison} />
        <CoverSection data={data} />
      </Page>
      <Page size="A4" style={pdfStyles.page}>
        <TrendSection data={data} />
      </Page>
      <Page size="A4" style={pdfStyles.page}>
        <TopIssuesSection data={data} showTopics={showTopicCounts} />
      </Page>
      <Page size="A4" style={pdfStyles.page}>
        <CrisisSection data={data} showTopics={showTopicCounts} />
      </Page>
      <Page size="A4" style={pdfStyles.page}>
        <MediaSection data={data} />
      </Page>
      <Page size="A4" style={pdfStyles.page}>
        <SentimentSection data={data} />
      </Page>
      {hasComparison ? (
        <Page size="A4" style={pdfStyles.page}>
          <ComparisonSection data={data} />
        </Page>
      ) : null}
    </Document>
  );
}