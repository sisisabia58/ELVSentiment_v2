"use server";

import { refresh } from "next/cache";
import { withSessionDeps } from "@/auth/request-session";
import { customerIdFromSessionToken } from "@/auth/session";
import { withCustomer } from "@/db/migrate";
import { pantauNarrativeUiEnabled } from "@/monitor/pantau-narrative/feature";
import { markNarrativeReviewed, saveNarrativeEdit } from "@/monitor/pantau-narrative/load";
import { ownsProject } from "@/projects/handlers";

export async function saveNarrativeEditAction(input: {
  projectId: string;
  range: string;
  source: string;
  body: string;
}): Promise<{ ok: boolean }> {
  if (!pantauNarrativeUiEnabled()) return { ok: false };
  const saved = await withSessionDeps(async (deps) => {
    const customerId = await customerIdFromSessionToken(deps.db, await deps.readSessionToken());
    if (!(await ownsProject(deps.db, customerId, input.projectId))) return null;
    return withCustomer(deps.db, customerId, () =>
      saveNarrativeEdit(deps.db, customerId, input.projectId, { range: input.range, source: input.source }, input.body),
    );
  });
  if (!saved) return { ok: false };
  refresh();
  return { ok: true };
}

export async function markNarrativeReviewedAction(input: {
  projectId: string;
  range: string;
  source: string;
}): Promise<{ ok: boolean }> {
  if (!pantauNarrativeUiEnabled()) return { ok: false };
  const saved = await withSessionDeps(async (deps) => {
    const customerId = await customerIdFromSessionToken(deps.db, await deps.readSessionToken());
    if (!(await ownsProject(deps.db, customerId, input.projectId))) return null;
    return withCustomer(deps.db, customerId, () =>
      markNarrativeReviewed(deps.db, customerId, input.projectId, { range: input.range, source: input.source }),
    );
  });
  if (!saved) return { ok: false };
  refresh();
  return { ok: true };
}
