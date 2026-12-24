import type { Queryable } from "@/db/migrate";
import type { PantauAggregateSnapshotV1 } from "../pantau-snapshot";
import { snapshotHash } from "../pantau-snapshot";

export type NarrativeStatus = "pending" | "running" | "done" | "failed";

export type PantauNarrativeRow = {
  status: NarrativeStatus;
  failureCode: string | null;
  displayBody: string | null;
  reviewedAt: string | null;
  editedBody: string | null;
  generatedRingkasan: string | null;
};

type DbRow = {
  status: NarrativeStatus;
  failure_code: string | null;
  edited_body: string | null;
  reviewed_at: Date | string | null;
  generated_json: { ringkasan?: string } | null;
};

function iso(value: Date | string | null): string | null {
  if (value == null) return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function present(row: DbRow): PantauNarrativeRow {
  const generatedRingkasan =
    row.generated_json && typeof row.generated_json.ringkasan === "string" ? row.generated_json.ringkasan : null;
  const displayBody = row.edited_body ?? generatedRingkasan;
  return {
    status: row.status,
    failureCode: row.failure_code,
    displayBody,
    reviewedAt: iso(row.reviewed_at),
    editedBody: row.edited_body,
    generatedRingkasan,
  };
}

export async function ensurePantauNarrative(
  db: Queryable,
  customerId: string,
  projectId: string,
  keys: { range: string; source: string },
  snapshot: PantauAggregateSnapshotV1,
): Promise<PantauNarrativeRow> {
  const hash = snapshotHash(snapshot);
  const existing = await db.query<DbRow>(
    `select status, failure_code, edited_body, reviewed_at, generated_json
     from pantau_narratives
     where project_id = $1 and customer_id = $2 and range_key = $3 and source_key = $4`,
    [projectId, customerId, keys.range, keys.source],
  );
  if (existing.rows[0]) {
    const current = await db.query<{ snapshot_hash: string }>(
      `select snapshot_hash from pantau_narratives
       where project_id = $1 and customer_id = $2 and range_key = $3 and source_key = $4`,
      [projectId, customerId, keys.range, keys.source],
    );
    if (current.rows[0]?.snapshot_hash !== hash) {
      await db.query(
        `update pantau_narratives
         set snapshot_hash = $5, snapshot_json = $6::jsonb,
             status = 'pending', failure_code = null, generated_json = null,
             edited_body = null, reviewed_at = null, model = null, updated_at = now()
         where project_id = $1 and customer_id = $2 and range_key = $3 and source_key = $4`,
        [projectId, customerId, keys.range, keys.source, hash, JSON.stringify(snapshot)],
      );
      return {
        status: "pending",
        failureCode: null,
        displayBody: null,
        reviewedAt: null,
        editedBody: null,
        generatedRingkasan: null,
      };
    }
    return present(existing.rows[0]);
  }
  await db.query(
    `insert into pantau_narratives (
       project_id, customer_id, range_key, source_key, snapshot_hash, snapshot_json, status
     ) values ($1, $2, $3, $4, $5, $6::jsonb, 'pending')`,
    [projectId, customerId, keys.range, keys.source, hash, JSON.stringify(snapshot)],
  );
  return {
    status: "pending",
    failureCode: null,
    displayBody: null,
    reviewedAt: null,
    editedBody: null,
    generatedRingkasan: null,
  };
}

export async function loadPantauNarrative(
  db: Queryable,
  customerId: string,
  projectId: string,
  keys: { range: string; source: string },
): Promise<PantauNarrativeRow | null> {
  const result = await db.query<DbRow>(
    `select status, failure_code, edited_body, reviewed_at, generated_json
     from pantau_narratives
     where project_id = $1 and customer_id = $2 and range_key = $3 and source_key = $4`,
    [projectId, customerId, keys.range, keys.source],
  );
  if (!result.rows[0]) return null;
  return present(result.rows[0]);
}

export async function saveNarrativeEdit(
  db: Queryable,
  customerId: string,
  projectId: string,
  keys: { range: string; source: string },
  body: string,
): Promise<PantauNarrativeRow | null> {
  const trimmed = body.trim();
  if (!trimmed) return null;
  const result = await db.query<DbRow>(
    `update pantau_narratives
     set edited_body = $5, reviewed_at = null, updated_at = now()
     where project_id = $1 and customer_id = $2 and range_key = $3 and source_key = $4
     returning status, failure_code, edited_body, reviewed_at, generated_json`,
    [projectId, customerId, keys.range, keys.source, trimmed],
  );
  if (!result.rows[0]) return null;
  return present(result.rows[0]);
}

export async function markNarrativeReviewed(
  db: Queryable,
  customerId: string,
  projectId: string,
  keys: { range: string; source: string },
): Promise<PantauNarrativeRow | null> {
  const result = await db.query<DbRow>(
    `update pantau_narratives
     set reviewed_at = now(), updated_at = now()
     where project_id = $1 and customer_id = $2 and range_key = $3 and source_key = $4
       and coalesce(edited_body, generated_json->>'ringkasan', '') <> ''
     returning status, failure_code, edited_body, reviewed_at, generated_json`,
    [projectId, customerId, keys.range, keys.source],
  );
  if (!result.rows[0]) return null;
  return present(result.rows[0]);
}