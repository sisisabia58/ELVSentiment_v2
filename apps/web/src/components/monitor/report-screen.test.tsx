// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Workspace } from "@/monitor/load";
import type { SourceId } from "@/monitor/policy";
import { fixtureReportExportDataV1 } from "@/report/fixtures/export-data";
import { ReportScreen } from "./report-screen";

const workspace: Workspace = {
  email: "a@example.com",
  displayName: "Owner",
  initials: "OW",
  projects: [{ id: "p1", name: "QA Brand", initials: "QB", sources: ["threads"] as SourceId[], schedule: { mode: "interval", hours: 6 }, nextRunAt: null, lastCollectedAt: null, keywordCount: 1 }],
  project: { id: "p1", name: "QA Brand", initials: "QB", sources: ["threads"] as SourceId[], schedule: { mode: "interval", hours: 6 }, nextRunAt: null, lastCollectedAt: null, keywordCount: 1 },
  projectMissing: false,
  mentions: [],
  sources: [],
  jobs: [],
  pending: 0,
  failed: 0,
  latestStatus: null,
  lastCollectedAt: null,
  control: { manualBlocked: false, retryAt: null, lastSeenAt: null, inProgress: false },
  keywords: [],
  keywordIntents: {},
  keywordRoles: {},
  lens: "customer_voice" as const,
  topicLabels: [{ id: "harga", label: "Harga" }],
  topicCountingApproved: true,
  highImpact: false,
  credentials: {},
  cariEnabled: false,
  comparisonEnabled: true,
};

afterEach(() => cleanup());

describe("ReportScreen", () => {
  it("shows Belum ditinjau when narrative is unreviewed", () => {
    render(
      <ReportScreen
        workspace={workspace}
        exportData={fixtureReportExportDataV1}
        range="7"
        source="all"
        crisisTopicsEmptyCopy="Belum ada topik yang dapat ditampilkan."
        showGoogleNewsSourceFilter={false}
      />,
    );
    expect(screen.getByText(/Belum ditinjau/)).toBeTruthy();
  });

  it("export button encodes pdf query string", () => {
    render(
      <ReportScreen
        workspace={workspace}
        exportData={fixtureReportExportDataV1}
        range="7"
        source="all"
        crisisTopicsEmptyCopy="Belum ada topik yang dapat ditampilkan."
        showGoogleNewsSourceFilter={false}
      />,
    );
    const button = screen.getByTestId("unduh-pdf");
    expect(button.getAttribute("data-pdf-href")).toContain("/api/laporan/pdf");
    expect(button.getAttribute("data-pdf-href")).toContain("proyek=p1");
    expect(button.getAttribute("data-pdf-href")).toContain("rentang=7");
  });

  it("preview Sentimen card shows frasa pemicu from export data", () => {
    render(
      <ReportScreen
        workspace={workspace}
        exportData={fixtureReportExportDataV1}
        range="7"
        source="all"
        crisisTopicsEmptyCopy="Belum ada topik yang dapat ditampilkan."
        showGoogleNewsSourceFilter={false}
      />,
    );
    expect(screen.getByText(/antreannya panjang/)).toBeTruthy();
  });

  it("preview shows empty frasa copy when highlights empty", () => {
    render(
      <ReportScreen
        workspace={workspace}
        exportData={{ ...fixtureReportExportDataV1, negativeTriggerHighlights: [] }}
        range="7"
        source="all"
        crisisTopicsEmptyCopy="Belum ada topik yang dapat ditampilkan."
        showGoogleNewsSourceFilter={false}
      />,
    );
    expect(screen.getByText(/Tidak ada frasa pemicu pada sebutan negatif/)).toBeTruthy();
  });

  it("preview card shows crisis levels from export data", () => {
    render(
      <ReportScreen
        workspace={workspace}
        exportData={fixtureReportExportDataV1}
        range="7"
        source="all"
        crisisTopicsEmptyCopy="Belum ada topik yang dapat ditampilkan."
        showGoogleNewsSourceFilter={false}
      />,
    );
    expect(screen.getByText(/Status isu per topik/)).toBeTruthy();
    expect(screen.getByText(/Harga: Normal/)).toBeTruthy();
  });

  it("marks active rentang chip and encodes sumber in pdf href", () => {
    render(
      <ReportScreen
        workspace={workspace}
        exportData={fixtureReportExportDataV1}
        range="30"
        source="threads"
        crisisTopicsEmptyCopy="Belum ada topik yang dapat ditampilkan."
        showGoogleNewsSourceFilter={false}
      />,
    );
    expect(screen.getByRole("link", { name: "30 hari" }).getAttribute("aria-current")).toBe("true");
    const button = screen.getByTestId("unduh-pdf");
    expect(button.getAttribute("data-pdf-href")).toContain("rentang=30");
    expect(button.getAttribute("data-pdf-href")).toContain("sumber=threads");
  });

  it("hides Google News source chip when Serper is not configured", () => {
    render(
      <ReportScreen
        workspace={workspace}
        exportData={fixtureReportExportDataV1}
        range="7"
        source=""
        crisisTopicsEmptyCopy="Belum ada topik yang dapat ditampilkan."
        showGoogleNewsSourceFilter={false}
      />,
    );
    expect(screen.queryByRole("link", { name: "Google News" })).toBeNull();
  });

  it("brand_media empty topics copy in section cards", () => {
    render(
      <ReportScreen
        workspace={{ ...workspace, lens: "brand_media", topicLabels: [] }}
        exportData={fixtureReportExportDataV1}
        range="7"
        source=""
        crisisTopicsEmptyCopy="Belum ada topik dalam rentang ini."
        showGoogleNewsSourceFilter={false}
      />,
    );
    expect(screen.getByText(/belum disetujui untuk lens ini/)).toBeTruthy();
  });
});