import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";
import { applyMigration, pgliteQueryable } from "./migrate";

const pg = new PGlite();
const db = pgliteQueryable(pg);

beforeAll(async () => {
  await applyMigration(db);
}, 60_000);

afterAll(async () => {
  await pg.close();
});

it("grants worker_role update on negative trigger phrase columns only", async () => {
  const privileges = await db.query(`select
    has_column_privilege('worker_role', 'mentions', 'negative_trigger_phrases', 'update') as phrases_update,
    has_column_privilege('worker_role', 'mentions', 'negative_trigger_attempts', 'update') as attempts_update,
    has_column_privilege('worker_role', 'mentions', 'read_at', 'update') as read_at_update`);
  expect(privileges.rows).toEqual([{
    phrases_update: true,
    attempts_update: true,
    read_at_update: false,
  }]);
});