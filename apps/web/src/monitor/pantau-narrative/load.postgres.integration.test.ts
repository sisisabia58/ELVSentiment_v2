import { randomUUID } from "node:crypto";
import path from "node:path";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createProject } from "@/projects/handlers";
import type { PantauAggregateSnapshotV1 } from "../pantau-snapshot";
import { snapshotHash } from "../pantau-snapshot";
import { type Queryable, withCustomer } from "@/db/migrate";
import { migrate } from "@/db/production-migrate.mjs";
import {
  ensurePantauNarrative,
  loadPantauNarrative,
  markNarrativeReviewed,
  saveNarrativeEdit,
} from "./load";

const ADMIN_URL = process.env.POSTGRES_TEST_URL ?? "";
const DB_NAME = "sm_pantau_narrative";
const SHARED_ROLE_ADVISORY_LOCK = [814158, 649] as const;
const SQL_DIR = path.join(import.meta.dirname, "../../db/sql");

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

function parseAdminUrl() {
  const match = /^(postgres(?:ql)?:\/\/)(?:([^@/?]*)@)?([^/?]*)(?:\/([^?]*))?(?:\?(.*))?$/.exec(ADMIN_URL);
  if (!match) throw new Error("POSTGRES_TEST_URL is not a postgres URL");
  const [, scheme, userinfo = "", hostport, database = "", query = ""] = match;
  const [host] = hostport.split(":");
  return { scheme, userinfo, hostport, host, database, query: new URLSearchParams(query) };
}

function dbUrl(dbname: string): string {
  const { scheme, userinfo, hostport, host, query } = parseAdminUrl();
  if (!host && !query.has("host")) query.set("host", process.env.PGHOST ?? "/var/run/postgresql");
  const search = query.toString();
  return `${scheme}${userinfo ? `${userinfo}@` : ""}${hostport}/${dbname}${search ? `?${search}` : ""}`;
}

async function connect(url: string): Promise<Client> {
  const client = new Client({ connectionString: url });
  await client.connect();
  return client;
}

async function dropLeftoverSmDatabases(admin: Client): Promise<void> {
  const { rows } = await admin.query<{ datname: string }>(
    "select datname from pg_database where datistemplate = false and datname like 'sm\\_%' and datname <> current_database()",
  );
  for (const { datname } of rows) {
    await admin.query(
      "select pg_terminate_backend(pid) from pg_stat_activity where datname = $1 and pid <> pg_backend_pid()",
      [datname],
    );
    await admin.query(`drop database if exists ${datname}`);
  }
}

async function reset(admin: Client): Promise<void> {
  await dropLeftoverSmDatabases(admin);
  await admin.query(
    "select pg_terminate_backend(pid) from pg_stat_activity where datname = $1 and pid <> pg_backend_pid()",
    [DB_NAME],
  );
  await admin.query(`drop database if exists ${DB_NAME}`);
  await admin.query("drop role if exists app_user");
  await admin.query("drop role if exists worker_role");
}

function clientAsQueryable(client: Client): Queryable {
  return {
    async query<T>(sql: string, params: unknown[] = []) {
      const result = await client.query(sql, params);
      return { rows: result.rows as T[] };
    },
    async exec(sql: string) {
      await client.query(sql);
    },
  };
}

describe.skipIf(!ADMIN_URL)("pantau narrative load on Postgres 16", { timeout: 120_000 }, () => {
  let admin: Client | undefined;
  let rolesLocked = false;

  beforeAll(async () => {
    admin = await connect(dbUrl(parseAdminUrl().database || "postgres"));
    await admin.query("select pg_advisory_lock($1, $2)", [...SHARED_ROLE_ADVISORY_LOCK]);
    rolesLocked = true;
    const version = await admin.query<{ server_version_num: string }>("show server_version_num");
    const major = Math.floor(Number(version.rows[0].server_version_num) / 10000);
    if (major !== 16) throw new Error(`need Postgres 16, connected to ${version.rows[0].server_version_num}`);
    await reset(admin);
  });

  afterAll(async () => {
    if (!admin) return;
    try {
      if (rolesLocked) await reset(admin);
    } finally {
      if (rolesLocked) {
        await admin.query("select pg_advisory_unlock($1, $2)", [...SHARED_ROLE_ADVISORY_LOCK]);
        rolesLocked = false;
      }
      await admin.end();
    }
  });

  it("upserts pending, persists edits on reload, and resets on hash change", async () => {
    if (!admin) throw new Error("admin connection missing");
    await reset(admin);
    await admin.query(`create database ${DB_NAME}`);
    const client = await connect(dbUrl(DB_NAME));
    try {
      await migrate(client, { sqlDir: SQL_DIR });
      const db = clientAsQueryable(client);
      const customerId = randomUUID();
      await client.query("insert into customers (id, customer_id, created_at) values ($1, $1, now())", [customerId]);
      const projectId = (await createProject(db, customerId, "Tukuliling")).projectId;
      const keys = { range: "7", source: "all" };
      await withCustomer(db, customerId, async () => {
        const pending = await ensurePantauNarrative(db, customerId, projectId, keys, snapshotA);
        expect(pending.status).toBe("pending");

        await db.query(
          `update pantau_narratives set status = 'done', generated_json = $5::jsonb
           where project_id = $1 and customer_id = $2 and range_key = $3 and source_key = $4`,
          [projectId, customerId, keys.range, keys.source, JSON.stringify({ ringkasan: "Narasi awal." })],
        );

        await saveNarrativeEdit(db, customerId, projectId, keys, "Edit pemilik.");
        const reloaded = await loadPantauNarrative(db, customerId, projectId, keys);
        expect(reloaded?.displayBody).toBe("Edit pemilik.");
        expect(reloaded?.reviewedAt).toBeNull();

        await markNarrativeReviewed(db, customerId, projectId, keys);
        expect((await loadPantauNarrative(db, customerId, projectId, keys))?.reviewedAt).not.toBeNull();

        const resetState = await ensurePantauNarrative(db, customerId, projectId, keys, snapshotB);
        expect(resetState.status).toBe("pending");
        expect(resetState.displayBody).toBeNull();
        expect(snapshotHash(snapshotA)).not.toBe(snapshotHash(snapshotB));
      });
    } finally {
      await client.end();
    }
  });
});