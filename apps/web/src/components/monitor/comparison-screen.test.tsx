// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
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

describe("ComparisonScreen", () => {
  it("renders two competitor series and topic drill-down with kata_kunci", () => {
    render(
      <ComparisonScreen
        workspace={workspace}
        brandName="Kopi"
        range="7"
        source=""
        model={{
          entities: [
            { id: BRAND_ENTITY_ID, label: "Kopi", role: "brand" },
            { id: competitorEntityId("rival"), label: "rival", role: "competitor", keyword: "rival" },
          ],
          dailyTrend: [],
          shareOfCollected: [],
          sharedTopics: [
            { topicLabel: "Harga", byEntity: { [BRAND_ENTITY_ID]: 1, [competitorEntityId("rival")]: 2 } },
          ],
        }}
      />,
    );
    const link = screen.getByRole("link", { name: /rival/i });
    expect(link.getAttribute("href")).toContain("kata_kunci=rival");
  });
});