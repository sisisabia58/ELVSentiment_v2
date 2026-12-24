import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { openSession, registerOwner } from "@/auth/accounts";
import { applyMigration, pgliteQueryable, type Queryable, withCustomer } from "@/db/migrate";
import { createProject } from "@/projects/handlers";

const hoisted = vi.hoisted(() => ({
  db: null as Queryable | null,
  token: undefined as string | undefined,
}));

vi.mock("@/db/pg", () => ({
  withClient: async (fn: (db: Queryable) => Promise<unknown>) => fn(hoisted.db as Queryable),
}));
vi.mock("@/auth/request-session", () => ({
  readSessionToken: async () => hoisted.token,
}));
vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return { ...actual, connection: async () => undefined };
});

import { GET } from "./route";

let projectId = "";
let ownerToken = "";

beforeAll(async () => {
  const db = pgliteQueryable(new PGlite());
  await applyMigration(db);
  hoisted.db = db;
  const owner = await registerOwner(db, { email: "owner-narrative@example.com", password: "sandi-panjang" });
  ownerToken = (await openSession(db, owner.userId, owner.customerId)).token;
  projectId = (await createProject(db, owner.customerId, "Tukuliling")).projectId;
}, 60000);

beforeEach(() => {
  vi.stubEnv("PANTAU_NARRATIVE_ENABLED", "1");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

function call(query: string) {
  return GET(new Request(`http://localhost/api/dasbor/narrative?${query}`));
}

describe("GET /api/dasbor/narrative", () => {
  it("returns 404 when the feature flag is off", async () => {
    vi.stubEnv("PANTAU_NARRATIVE_ENABLED", "");
    hoisted.token = ownerToken;
    const response = await call(`proyek=${projectId}`);
    expect(response.status).toBe(404);
  });

  it("returns pending shape for a project window", async () => {
    hoisted.token = ownerToken;
    const response = await call(`proyek=${projectId}&rentang=7&sumber=all`);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "pending",
      displayBody: null,
      reviewedAt: null,
    });
  });

  it("returns 404 when the project belongs to another tenant", async () => {
    const other = await registerOwner(hoisted.db!, {
      email: "other-narrative@example.com",
      password: "sandi-panjang",
    });
    const otherToken = (await openSession(hoisted.db!, other.userId, other.customerId)).token;
    hoisted.token = otherToken;
    const response = await call(`proyek=${projectId}&rentang=7`);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "not_found" });
  });

  it("returns failed narrative state for the signed-in owner", async () => {
    hoisted.token = ownerToken;
    const customerId = (
      await hoisted.db!.query<{ customer_id: string }>("select customer_id from projects where id = $1", [projectId])
    ).rows[0].customer_id;
    await withCustomer(hoisted.db!, customerId, async () => {
      await hoisted.db!.query(
        `insert into pantau_narratives (
           project_id, customer_id, range_key, source_key, snapshot_hash, snapshot_json, status, failure_code
         ) values ($1, $2, '7', 'all', 'h', '{"version":1}'::jsonb, 'failed', 'provider_unavailable')
         on conflict (project_id, range_key, source_key) do update
         set status = excluded.status, failure_code = excluded.failure_code, generated_json = null`,
        [projectId, customerId],
      );
    });
    const response = await call(`proyek=${projectId}&rentang=7`);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "failed",
      failureCode: "provider_unavailable",
      displayBody: null,
      reviewedAt: null,
    });
  });

  it("returns done display body after worker update", async () => {
    hoisted.token = ownerToken;
    const customerId = (
      await hoisted.db!.query<{ customer_id: string }>("select customer_id from projects where id = $1", [projectId])
    ).rows[0].customer_id;
    await withCustomer(hoisted.db!, customerId, async () => {
      await hoisted.db!.query(
        `insert into pantau_narratives (
           project_id, customer_id, range_key, source_key, snapshot_hash, snapshot_json, status, generated_json
         ) values ($1, $2, '7', 'all', 'h', '{"version":1}'::jsonb, 'done', $3::jsonb)
         on conflict (project_id, range_key, source_key) do update
         set status = excluded.status, generated_json = excluded.generated_json`,
        [projectId, customerId, JSON.stringify({ ringkasan: "Siap ditinjau." })],
      );
    });
    const response = await call(`proyek=${projectId}&rentang=7`);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "done",
      displayBody: "Siap ditinjau.",
    });
  });
});