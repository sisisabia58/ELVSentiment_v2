import type { Queryable } from "../db/migrate";
import { withCustomer } from "../db/migrate";
import { parseProjectLens, type ProjectLens } from "../domain/lens";

export async function setProjectLens(
  db: Queryable,
  customerId: string,
  projectId: string,
  lens: ProjectLens,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const resolved = parseProjectLens(lens);
  return withCustomer(db, customerId, async () => {
    const owned = await db.query<{ id: string }>("select id from projects where id = $1", [projectId]);
    if (owned.rows.length !== 1) {
      return { ok: false as const, error: "Halaman tidak ditemukan atau Anda tidak memiliki akses." };
    }
    await db.query("update projects set lens = $1 where id = $2 and customer_id = $3", [
      resolved,
      projectId,
      customerId,
    ]);
    return { ok: true as const };
  });
}