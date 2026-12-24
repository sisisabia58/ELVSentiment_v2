import { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { registerOwner } from "../auth/accounts";
import { applyMigration, pgliteQueryable, withCustomer } from "../db/migrate";
import { createProject, saveActiveVariants } from "../projects/handlers";
import { setProjectLens } from "../projects/lens";
import { loadWorkspace } from "./load";
import { readLimits } from "../projects/schedules";
import { readMonitorPolicyForLens } from "./policy";

describe("Phase 3 lens foundations", () => {
  it("defaults existing projects to customer_voice after migration", async () => {
    const db = pgliteQueryable(new PGlite());
    await applyMigration(db);
    const owner = await registerOwner(db, { email: "owner@example.com", password: "sandi-panjang" });
    const project = await createProject(db, owner.customerId, "Merek");
    const lens = await withCustomer(db, owner.customerId, () =>
      db.query<{ lens: string }>("select lens from projects where id = $1", [project.projectId]),
    );
    expect(lens.rows[0]?.lens).toBe("customer_voice");
  });

  it("switches lens without deleting mentions or owner corrections", async () => {
    const db = pgliteQueryable(new PGlite());
    await applyMigration(db);
    const owner = await registerOwner(db, { email: "owner@example.com", password: "sandi-panjang" });
    const project = await createProject(db, owner.customerId, "Merek");
    const mentionId = randomUUID();
    await saveActiveVariants(db, owner.customerId, project.projectId, ["merek"], async () => undefined);
    await withCustomer(db, owner.customerId, async () => {
      await db.query(
        `insert into mentions (id, customer_id, project_id, source, external_id, excerpt, collected_at, matched_variants, scoring_status)
         values ($1, $2, $3, 'threads', 'x', 'uji', now(), array['merek'], 'succeeded')`,
        [mentionId, owner.customerId, project.projectId],
      );
      await db.query(
        `insert into owner_corrections (customer_id, mention_id, action, relevance, sentiment, topics, created_at)
         values ($1, $2, 'correct', 'relevant', 'negative', array['layanan'], now())`,
        [owner.customerId, mentionId],
      );
    });
    const cv = await loadWorkspace(db, owner.customerId, project.projectId, new Date(), readLimits());
    expect(readMonitorPolicyForLens("customer_voice").topicLabels.length).toBeGreaterThan(0);
    await setProjectLens(db, owner.customerId, project.projectId, "brand_media");
    const bm = await loadWorkspace(db, owner.customerId, project.projectId, new Date(), readLimits());
    expect(bm.mentions.map((row) => row.id)).toEqual(cv.mentions.map((row) => row.id));
    expect(bm.topicLabels.length).toBeGreaterThan(0);
    expect(bm.topicLabels.some((t) => t.id === "reputasi")).toBe(true);
    expect(bm.lens).toBe("brand_media");
    expect(cv.topicLabels.map((t) => t.id)).not.toEqual(bm.topicLabels.map((t) => t.id));
    expect(bm.mentions[0]?.corrected).toBe(cv.mentions[0]?.corrected);
  });
});