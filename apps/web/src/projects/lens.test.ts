import { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { registerOwner } from "../auth/accounts";
import { applyMigration, pgliteQueryable, withCustomer } from "../db/migrate";
import { createProject, saveActiveVariants } from "./handlers";
import { setProjectLens } from "./lens";
import { loadWorkspace } from "../monitor/load";
import { readLimits } from "./schedules";

describe("setProjectLens", () => {
  it("updates lens without changing mention rows", async () => {
    const db = pgliteQueryable(new PGlite());
    await applyMigration(db);
    const owner = await registerOwner(db, { email: "owner@example.com", password: "sandi-panjang" });
    const project = await createProject(db, owner.customerId, "Kopi Kenangan");
    const mentionId = randomUUID();
    const rescore = async () => undefined;
    await saveActiveVariants(db, owner.customerId, project.projectId, ["kopi kenangan"], rescore);
    await withCustomer(db, owner.customerId, async () => {
      await db.query(
        `insert into mentions (id, customer_id, project_id, source, external_id, excerpt, collected_at, matched_variants, scoring_status)
         values ($1, $2, $3, 'threads', '1', 'kopi enak', now(), array['kopi kenangan'], 'succeeded')`,
        [mentionId, owner.customerId, project.projectId],
      );
      await db.query(
        `insert into owner_corrections (customer_id, mention_id, action, relevance, sentiment, topics, created_at)
         values ($1, $2, 'correct', 'relevant', 'positive', array['harga'], now())`,
        [owner.customerId, mentionId],
      );
      await db.query(
        `insert into jev_results (mention_id, customer_id, provider, model, raw_response, relevance_noul, sentiment, sentiment_confidence, topic_nouls, created_at)
         values ($1, $2, 'typesafe', 'test', '{}', 0.95, 'positive', 0.9, $3::jsonb, now())`,
        [
          mentionId,
          owner.customerId,
          JSON.stringify([{ id: "reputasi", noul: 0.9 }]),
        ],
      );
    });
    const before = await loadWorkspace(db, owner.customerId, project.projectId, new Date(), readLimits());
    expect(before.lens).toBe("customer_voice");
    expect(before.mentions).toHaveLength(1);
    const saved = await setProjectLens(db, owner.customerId, project.projectId, "brand_media");
    expect(saved).toEqual({ ok: true });
    const after = await loadWorkspace(db, owner.customerId, project.projectId, new Date(), readLimits());
    expect(after.lens).toBe("brand_media");
    expect(after.mentions).toHaveLength(1);
    expect(after.mentions[0]?.id).toBe(mentionId);
    expect(after.topicLabels.some((topic) => topic.id === "reputasi")).toBe(true);
    expect(before.mentions[0]?.topics).toEqual(["harga"]);
    expect(after.mentions[0]?.topics).toEqual(["reputasi"]);
    const correction = await withCustomer(db, owner.customerId, () =>
      db.query<{ topics: string[] }>("select topics from owner_corrections where mention_id = $1", [mentionId]),
    );
    expect(correction.rows[0]?.topics).toEqual(["harga"]);
  });
});