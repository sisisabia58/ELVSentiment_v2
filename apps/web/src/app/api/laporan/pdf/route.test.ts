import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { openSession, registerOwner } from "@/auth/accounts";
import { applyMigration, pgliteQueryable, type Queryable } from "@/db/migrate";
import { createProject } from "@/projects/handlers";
const hoisted = vi.hoisted(() => ({
  db: null as Queryable | null,
  token: undefined as string | undefined,
  renderCalled: false,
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
vi.mock("@/report/render-pdf", () => ({
  pdfFilename: () => "laporan-test.pdf",
  renderReportPdf: vi.fn(async () => {
    hoisted.renderCalled = true;
    return Buffer.from("%PDF-1.4-test", "utf8");
  }),
}));

import { GET } from "./route";

let projectId = "";
let ownerToken = "";

beforeAll(async () => {
  const db = pgliteQueryable(new PGlite());
  await applyMigration(db);
  hoisted.db = db;
  const owner = await registerOwner(db, { email: "owner-pdf@example.com", password: "sandi-panjang" });
  ownerToken = (await openSession(db, owner.userId, owner.customerId)).token;
  projectId = (await createProject(db, owner.customerId, "PDF Test")).projectId;
}, 60000);

afterEach(() => {
  hoisted.renderCalled = false;
  hoisted.token = undefined;
  vi.unstubAllEnvs();
});

describe("GET /api/laporan/pdf", () => {
  it("returns application/pdf bytes starting with %PDF", async () => {
    hoisted.token = ownerToken;
    const response = await GET(
      new Request(`http://localhost/api/laporan/pdf?proyek=${projectId}&rentang=7`),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    const bytes = new Uint8Array(await response.arrayBuffer());
    const head = new TextDecoder().decode(bytes.slice(0, 5));
    expect(head).toBe("%PDF-");
    expect(hoisted.renderCalled).toBe(true);
  });

  it("route module does not export runtime segment config", async () => {
    const routeModule = await import("./route");
    expect("runtime" in routeModule).toBe(false);
  });
});