// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
import { BRAND_ENTITY_ID, competitorEntityId } from "@/monitor/entity-attribution";
import { ComparisonScreen } from "./comparison-screen";

afterEach(() => cleanup());

const workspace = {
  email: "a@test.com",
  displayName: "A",
  initials: "A",
  projects: [],
  project: { id: "p1", name: "Kopi", initials: "K", sources: [], schedule: { mode: "interval", hours: 6 }, nextRunAt: null, lastCollectedAt: null, keywordCount: 2 },
  projectMissing: false,
  mentions: [],
  sources: [],
  jobs: [],
  pending: 0,
  failed: 0,
  latestStatus: null,
  lastCollectedAt: null,
  control: { manualBlocked: false, retryAt: null, lastSeenAt: null, inProgress: false },
  keywords: ["kopi", "rival"],
  keywordIntents: {},
  keywordRoles: { kopi: "brand", rival: "competitor" },
  lens: "customer_voice" as const,
  topicLabels: [{ id: "harga", label: "Harga" }],
  topicCountingApproved: true,
  highImpact: false,
  credentials: { x: true, threads: true, instagram: true, tiktok: true, youtube: true, google_news: false },
  comparisonEnabled: true,
};

const baseModel = {
  entities: [
    { id: BRAND_ENTITY_ID, label: "Kopi", role: "brand" as const },
    { id: competitorEntityId("rival"), label: "rival", role: "competitor" as const, keyword: "rival" },
  ],
  dailyTrend: [],
  shareOfCollected: [
    { entityId: BRAND_ENTITY_ID, count: 1, percent: 100 },
    { entityId: competitorEntityId("rival"), count: 0, percent: 0 },
  ],
  sharedTopics: [
    { topicLabel: "Harga", byEntity: { [BRAND_ENTITY_ID]: 1, [competitorEntityId("rival")]: 2 } },
  ],
};

describe("ComparisonScreen", () => {
  it("renders two competitor series and topic drill-down with kata_kunci", () => {
    render(
      <ComparisonScreen
        workspace={workspace}
        brandName="Kopi"
        range="7"
        source=""
        model={baseModel}
      />,
    );
    const drillLinks = screen
      .getAllByRole("link", { name: "rival (Pesaing)" })
      .filter((node) => (node.getAttribute("href") ?? "").includes("/sebutan"));
    expect(drillLinks).toHaveLength(1);
    expect(drillLinks[0]!.getAttribute("href")).toContain("kata_kunci=rival");
  });

  it("shows Kata kunci chips for Semua, brand, and competitor", () => {
    render(
      <ComparisonScreen workspace={workspace} brandName="Kopi" range="30" source="" model={baseModel} />,
    );
    const group = screen.getByRole("group", { name: "Kata kunci" });
    expect(within(group).getByRole("link", { name: "Semua" })).toBeTruthy();
    expect(within(group).getByRole("link", { name: "kopi" })).toBeTruthy();
    expect(within(group).getByRole("link", { name: "rival (Pesaing)" })).toBeTruthy();
  });

  it("marks focus keyword chip aria-current and preserves kata_kunci on rentang links", () => {
    render(
      <ComparisonScreen
        workspace={workspace}
        brandName="Kopi"
        range="30"
        source=""
        focusKeyword="kopi"
        model={baseModel}
      />,
    );
    const group = screen.getByRole("group", { name: "Kata kunci" });
    expect(within(group).getByRole("link", { name: "kopi" }).getAttribute("aria-current")).toBe("true");
    expect(within(group).getByRole("link", { name: "Semua" }).getAttribute("aria-current")).not.toBe("true");
    const seven = screen.getByRole("link", { name: "7 hari" });
    expect(seven.getAttribute("href")).toContain("kata_kunci=kopi");
    expect(seven.getAttribute("href")).toContain("rentang=7");
  });

  it("shows competitor pangsa and marks competitor chip active when focused", () => {
    const zeroRivalModel = {
      ...baseModel,
      shareOfCollected: [
        { entityId: BRAND_ENTITY_ID, count: 0, percent: 0 },
        { entityId: competitorEntityId("rival"), count: 0, percent: 0 },
      ],
    };
    render(
      <ComparisonScreen
        workspace={workspace}
        brandName="Kopi"
        range="30"
        source=""
        focusKeyword="rival"
        model={zeroRivalModel}
      />,
    );
    const group = screen.getByRole("group", { name: "Kata kunci" });
    expect(within(group).getByRole("link", { name: "rival (Pesaing)" }).getAttribute("aria-current")).toBe("true");
    expect(screen.getAllByText("0 (0%)").length).toBeGreaterThan(0);
  });
});