import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyMigration, pgliteQueryable, withCustomer } from "@/db/migrate";
import { createProject } from "@/projects/handlers";
import type { PantauAggregateSnapshotV1 } from "../pantau-snapshot";
import { snapshotHash } from "../pantau-snapshot";
import {
  ensurePantauNarrative,
  loadPantauNarrative,
  markNarrativeReviewed,
  saveNarrativeEdit,
} from "./load";

const pg = new PGlite();
const db = pgliteQueryable(pg);
const customerId = randomUUID();
let projectId: string;

const snapshotA: PantauAggregateSnapshotV1 = {
  version: 1,
  brandName: "Tukuliling",
  score: 40,
  totals: { positif: 4, netral: 1, negatif: 0, total: 5 },
  includedBucket: 6,
  brandShareDenominator: 6,
  topics: [{ label: "harga", count: 2 }],
  trend: [],
  shareOfCollectedMentions: [{ source: "threads", count: 6, percent: 100 }],
  attentionInRange: 0,
  uncertainInRange: 0,
  comparison: { score: null, mentions: null, attention: null, uncertain: null },
};

const snapshotB: PantauAggregateSnapshotV1 = { ...snapshotA, totals: { positif: 5, netral: 1, negatif: 0, total: 6 } };

const keys = { range: "7", source: "all" };

beforeAll(async () => {
  await applyMigration(db);
  await db.query("insert into customers (id, customer_id, created_at) values ($1, $1, now())", [customerId]);
  projectId = (await createProject(db, customerId, "Tukuliling")).projectId;
}, 60000);

afterAll(() => pg.close());

describe("pantau narrative persistence", () => {
  it("upserts pending, keeps edits across reload, and resets on hash change", async () => {
    await withCustomer(db, customerId, async () => {
      const pending = await ensurePantauNarrative(db, customerId, projectId, keys, snapshotA);
      expect(pending.status).toBe("pending");
      expect(pending.displayBody).toBeNull();

      await db.query(
        `update pantau_narratives
         set status = 'done', generated_json = $5::jsonb, model = 'demo'
         where project_id = $1 and customer_id = $2 and range_key = $3 and source_key = $4`,
        [projectId, customerId, keys.range, keys.source, JSON.stringify({ ringkasan: "Narasi awal." })],
      );

      const afterWorker = await loadPantauNarrative(db, customerId, projectId, keys);
      expect(afterWorker?.displayBody).toBe("Narasi awal.");
      expect(afterWorker?.reviewedAt).toBeNull();

      const saved = await saveNarrativeEdit(db, customerId, projectId, keys, "Edit pemilik.");
      expect(saved?.displayBody).toBe("Edit pemilik.");
      expect(saved?.reviewedAt).toBeNull();

      const reloaded = await loadPantauNarrative(db, customerId, projectId, keys);
      expect(reloaded?.displayBody).toBe("Edit pemilik.");

      await markNarrativeReviewed(db, customerId, projectId, keys);
      const reviewed = await loadPantauNarrative(db, customerId, projectId, keys);
      expect(reviewed?.reviewedAt).not.toBeNull();

      const hashBefore = snapshotHash(snapshotA);
      const hashAfter = snapshotHash(snapshotB);
      expect(hashBefore).not.toBe(hashAfter);

      const reset = await ensurePantauNarrative(db, customerId, projectId, keys, snapshotB);
      expect(reset.status).toBe("pending");
      expect(reset.displayBody).toBeNull();
      const cleared = await loadPantauNarrative(db, customerId, projectId, keys);
      expect(cleared?.editedBody).toBeNull();
      expect(cleared?.reviewedAt).toBeNull();
    });
  });
});