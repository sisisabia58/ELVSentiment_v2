import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { openSession, registerOwner } from "@/auth/accounts";
import { applyMigration, pgliteQueryable, type Queryable } from "@/db/migrate";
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
  const owner = await registerOwner(db, { email: "owner-ringkasan@example.com", password: "sandi-panjang" });
  ownerToken = (await openSession(db, owner.userId, owner.customerId)).token;
  projectId = (await createProject(db, owner.customerId, "Tukuliling")).projectId;
}, 60000);

afterEach(() => {
  hoisted.token = undefined;
});

describe("GET /api/dasbor/ringkasan", () => {
  it("returns 401 without session", async () => {
    const response = await GET(new Request(`http://localhost/api/dasbor/ringkasan?proyek=${projectId}`));
    expect(response.status).toBe(401);
  });

  it("returns version 1 for signed-in owner", async () => {
    hoisted.token = ownerToken;
    const response = await GET(new Request(`http://localhost/api/dasbor/ringkasan?proyek=${projectId}&rentang=7`));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.version).toBe(1);
    expect(body.projectId).toBe(projectId);
  });

  it("returns 404 for missing project", async () => {
    hoisted.token = ownerToken;
    const response = await GET(new Request("http://localhost/api/dasbor/ringkasan?proyek=missing"));
    expect(response.status).toBe(404);
  });
});