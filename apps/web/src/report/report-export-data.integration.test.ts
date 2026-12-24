import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { registerOwner, openSession } from "@/auth/accounts";
import { applyMigration, pgliteQueryable, withCustomer, type Queryable } from "@/db/migrate";
import { createProject } from "@/projects/handlers";
import { loadWorkspace } from "@/monitor/load";
import { readLimits } from "@/projects/schedules";
import { buildRingkasanApiV1 } from "@/monitor/ringkasan-api";
import { buildReportExportData } from "./report-export-data";

let db: Queryable;
let customerId = "";
let projectId = "";

beforeAll(async () => {
  db = pgliteQueryable(new PGlite());
  await applyMigration(db);
  const owner = await registerOwner(db, { email: "laporan-export@example.com", password: "sandi-panjang-panjang" });
  customerId = owner.customerId;
  projectId = (await createProject(db, customerId, "Tukuliling Export")).projectId;
}, 60000);

describe("buildReportExportData under withCustomer", () => {
  it("does not throw when crisis + narrative run in the same tenant transaction", async () => {
    const now = new Date();
    const exportData = await withCustomer(db, customerId, async () => {
      const workspace = await loadWorkspace(db, customerId, projectId, now, readLimits());
      return buildReportExportData(db, customerId, workspace, { rentang: "7" }, now);
    });
    expect(exportData).not.toBeNull();
    expect(exportData!.projectId).toBe(projectId);
    expect(exportData!.narrative.status).toBe("pending");
  });

  it("dashboard totals match Ringkasan API for the same workspace inputs", async () => {
    const now = new Date();
    const { exportData, ringkasan } = await withCustomer(db, customerId, async () => {
      const workspace = await loadWorkspace(db, customerId, projectId, now, readLimits());
      const exportData = await buildReportExportData(db, customerId, workspace, { rentang: "30" }, now);
      const ringkasan = buildRingkasanApiV1({
        mentions: workspace.mentions,
        range: "30",
        source: "all",
        now,
        brandName: workspace.project!.name,
        lens: workspace.lens,
        projectId: workspace.project!.id,
        variantRoles: workspace.keywordRoles,
        showTopicCounts: workspace.topicLabels.length > 0,
        attentionUnread: 0,
        uncertainOpen: 0,
        partial: false,
      });
      return { exportData, ringkasan };
    });
    expect(exportData!.dashboard.totals).toEqual(ringkasan.dashboard.totals);
    expect(exportData!.snapshot.totals).toEqual(ringkasan.snapshot.totals);
  });
});