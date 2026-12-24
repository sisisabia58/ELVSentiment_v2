import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { authenticateOwner, openSession, registerOwner } from "../src/auth/accounts";
import { withCustomer, type Queryable } from "../src/db/migrate";
import { createProject, saveProjectConfiguration } from "../src/projects/handlers";

const MIGRATION_URL = process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;
if (!MIGRATION_URL) throw new Error("MIGRATION_DATABASE_URL or DATABASE_URL required");

const EMAIL = process.env.PHASE2_SEED_EMAIL ?? "phase2-owner@example.com";
const PASSWORD = process.env.PHASE2_SEED_PASSWORD ?? "phase2-sandi-panjang";

function asQueryable(client: Client): Queryable {
  return {
    query: async <T>(sql: string, params: unknown[] = []) => {
      const result = await client.query(sql, params);
      return { rows: result.rows as T[] };
    },
    exec: async (sql: string) => {
      await client.query(sql);
    },
  };
}

async function main() {
const client = new Client({ connectionString: MIGRATION_URL });
await client.connect();
const db = asQueryable(client);

let customerId: string;
let userId: string;
const existing = await client.query<{ id: string; customer_id: string }>(
  "select id, customer_id from users where email = $1",
  [EMAIL.toLocaleLowerCase("id-ID")],
);
if (existing.rows[0]) {
  userId = existing.rows[0].id;
  customerId = existing.rows[0].customer_id;
} else {
  const created = await registerOwner(db, { email: EMAIL, password: PASSWORD, displayName: "Phase2 Owner" });
  customerId = created.customerId;
  userId = created.userId;
}

await client.query("delete from pantau_narratives");
await client.query("delete from owner_corrections where customer_id = $1", [customerId]);
await client.query("delete from jev_results where customer_id = $1", [customerId]);
await client.query("delete from mentions where customer_id = $1", [customerId]);
await client.query("delete from keyword_variants where customer_id = $1", [customerId]);
await client.query("delete from project_schedules where customer_id = $1", [customerId]);
await client.query("delete from project_settings where customer_id = $1", [customerId]);
await client.query("delete from projects where customer_id = $1", [customerId]);

const { projectId } = await createProject(db, customerId, "Tukuliling Phase2");
await withCustomer(db, customerId, () =>
  saveProjectConfiguration(
    db,
    customerId,
    {
      projectId,
      brandName: "Tukuliling Phase2",
      variants: ["tukuliling"],
      sources: ["threads", "instagram"],
      schedule: { mode: "off", intervalHours: 6 },
    },
    undefined,
    { x: false, threads: true, instagram: true, tiktok: false },
  ),
);

const collectedAt = new Date();
await client.query(
  `update project_schedules set last_collected_at = $2::timestamptz where project_id = $1`,
  [projectId, collectedAt.toISOString()],
);
await client.query(
  `insert into jobs (id, customer_id, project_id, kind, status, status_detail, run_after, created_at)
   values ($1, $2, $3, 'manual', 'succeeded', null, $4::timestamptz, $4::timestamptz)`,
  [randomUUID(), customerId, projectId, collectedAt.toISOString()],
);
await client.query(
  `insert into source_status (customer_id, project_id, source, state, detail, last_success_at, updated_at)
   values ($1, $2, 'threads', 'ready', '', $3::timestamptz, $3::timestamptz),
          ($1, $2, 'instagram', 'ready', '', $3::timestamptz, $3::timestamptz)
   on conflict (customer_id, project_id, source) do update
     set state = excluded.state, last_success_at = excluded.last_success_at, updated_at = excluded.updated_at`,
  [customerId, projectId, collectedAt.toISOString()],
);

const now = new Date();
const samples = [
  { source: "threads", sentiment: "positive", excerpt: "Tukuliling kopinya enak" },
  { source: "threads", sentiment: "positive", excerpt: "Tukuliling ramah" },
  { source: "threads", sentiment: "neutral", excerpt: "Tukuliling di dekat kantor" },
  { source: "instagram", sentiment: "negative", excerpt: "Tukuliling antreannya panjang" },
  { source: "instagram", sentiment: "positive", excerpt: "Tukuliling recommended" },
] as const;

for (let i = 0; i < samples.length; i += 1) {
  const mentionId = randomUUID();
  const posted = new Date(now.getTime() - i * 24 * 60 * 60 * 1000).toISOString();
  const row = samples[i];
  await client.query(
    `insert into mentions (id, customer_id, project_id, source, external_id, excerpt, posted_at, collected_at, matched_variants, scoring_status)
     values ($1, $2, $3, $4, $5, $6, $7, $7, array['tukuliling'], 'succeeded')`,
    [mentionId, customerId, projectId, row.source, `phase2-${i}`, row.excerpt, posted],
  );
  await client.query(
    `insert into jev_results (mention_id, customer_id, provider, model, raw_response, relevance_noul, sentiment, sentiment_confidence, topic_nouls, created_at)
     values ($1, $2, 'typesafe', 'jev', '{}', 0.95, $3, 0.9, '[{"id":"harga","noul":0.9}]', now())`,
    [mentionId, customerId, row.sentiment],
  );
  await client.query(
    `insert into owner_corrections (mention_id, customer_id, action, relevance, sentiment, topics, created_at)
     values ($1, $2, 'confirm', 'relevant', $3, array['harga'], now())`,
    [mentionId, customerId, row.sentiment],
  );
}

const auth = await authenticateOwner(db, EMAIL, PASSWORD);
if (!auth) throw new Error("seed auth failed");
const session = await openSession(db, auth.userId, auth.customerId, { nodeEnv: "development" });

console.log(
  JSON.stringify(
    {
      email: EMAIL,
      password: PASSWORD,
      projectId,
      sessionToken: session.token,
      sessionCookie: session.cookie,
    },
    null,
    2,
  ),
);

await client.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});