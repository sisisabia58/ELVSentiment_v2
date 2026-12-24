import type { Queryable } from "../db/migrate";
import { withCustomer } from "../db/migrate";
import type { CrisisLevel, CrisisRule } from "../domain/crisis-status";
import { parseCrisisLevel, parseCrisisRule } from "../domain/crisis-status";
import { assertWaspadaNotStricterThanCrisis } from "../monitor/crisis-validate";
import { defaultTopicRules } from "../monitor/crisis-policy";

export type StoredTopicCrisis = {
  topicId: string;
  waspadaRule: CrisisRule;
  crisisRule: CrisisRule;
  manualStatus: CrisisLevel | null;
};

type CrisisRow = {
  topic_id: string;
  waspada_rule: unknown;
  crisis_rule: unknown;
  manual_status: string | null;
};

function mapProjectTopicCrisisRows(rows: readonly CrisisRow[]): Map<string, StoredTopicCrisis> {
  const map = new Map<string, StoredTopicCrisis>();
  for (const row of rows) {
    const waspada = parseCrisisRule(row.waspada_rule);
    const crisis = parseCrisisRule(row.crisis_rule);
    if (!waspada || !crisis) continue;
    map.set(row.topic_id, {
      topicId: row.topic_id,
      waspadaRule: waspada,
      crisisRule: crisis,
      manualStatus: parseCrisisLevel(row.manual_status),
    });
  }
  return map;
}

/** Query crisis rules when `withCustomer` is already active on `db`. */
export async function readProjectTopicCrisisMap(db: Queryable, projectId: string): Promise<Map<string, StoredTopicCrisis>> {
  const rows = await db.query<CrisisRow>(
    `select topic_id, waspada_rule, crisis_rule, manual_status
     from project_topic_crisis
     where project_id = $1`,
    [projectId],
  );
  return mapProjectTopicCrisisRows(rows.rows);
}

export async function loadProjectTopicCrisis(
  db: Queryable,
  customerId: string,
  projectId: string,
): Promise<Map<string, StoredTopicCrisis>> {
  return withCustomer(db, customerId, () => readProjectTopicCrisisMap(db, projectId));
}

export function resolveTopicRules(
  topicId: string,
  stored: Map<string, StoredTopicCrisis>,
): { waspadaRule: CrisisRule; crisisRule: CrisisRule; manualStatus: CrisisLevel | null } | null {
  const defaults = defaultTopicRules();
  if (!defaults) return null;
  const row = stored.get(topicId);
  if (!row) {
    return { waspadaRule: defaults.waspada, crisisRule: defaults.crisis, manualStatus: null };
  }
  return { waspadaRule: row.waspadaRule, crisisRule: row.crisisRule, manualStatus: row.manualStatus };
}

export async function saveTopicCrisisRules(
  db: Queryable,
  customerId: string,
  projectId: string,
  topicId: string,
  waspada: CrisisRule,
  crisis: CrisisRule,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const invalid = assertWaspadaNotStricterThanCrisis(waspada, crisis);
  if (invalid) return { ok: false, error: invalid };
  return withCustomer(db, customerId, async () => {
    const owned = await db.query<{ id: string }>("select id from projects where id = $1", [projectId]);
    if (owned.rows.length !== 1) {
      return { ok: false as const, error: "Halaman tidak ditemukan atau Anda tidak memiliki akses." };
    }
    await db.query(
      `insert into project_topic_crisis (project_id, customer_id, topic_id, waspada_rule, crisis_rule, updated_at)
       values ($1, $2, $3, $4::jsonb, $5::jsonb, now())
       on conflict (project_id, topic_id) do update
         set waspada_rule = excluded.waspada_rule,
             crisis_rule = excluded.crisis_rule,
             updated_at = now()`,
      [projectId, customerId, topicId, JSON.stringify(waspada), JSON.stringify(crisis)],
    );
    return { ok: true as const };
  });
}

export async function saveTopicCrisisManualStatus(
  db: Queryable,
  customerId: string,
  projectId: string,
  topicId: string,
  manualStatus: CrisisLevel | null,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const defaults = defaultTopicRules();
  if (!defaults) return { ok: false, error: "Aturan krisis belum disetujui." };
  const stored = await loadProjectTopicCrisis(db, customerId, projectId);
  const current = resolveTopicRules(topicId, stored) ?? {
    waspadaRule: defaults.waspada,
    crisisRule: defaults.crisis,
    manualStatus: null,
  };
  return withCustomer(db, customerId, async () => {
    const owned = await db.query<{ id: string }>("select id from projects where id = $1", [projectId]);
    if (owned.rows.length !== 1) {
      return { ok: false as const, error: "Halaman tidak ditemukan atau Anda tidak memiliki akses." };
    }
    await db.query(
      `insert into project_topic_crisis (project_id, customer_id, topic_id, waspada_rule, crisis_rule, manual_status, updated_at)
       values ($1, $2, $3, $4::jsonb, $5::jsonb, $6, now())
       on conflict (project_id, topic_id) do update
         set manual_status = excluded.manual_status,
             updated_at = now()`,
      [
        projectId,
        customerId,
        topicId,
        JSON.stringify(current.waspadaRule),
        JSON.stringify(current.crisisRule),
        manualStatus,
      ],
    );
    return { ok: true as const };
  });
}