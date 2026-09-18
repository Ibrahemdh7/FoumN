"use server";

import { requireRole } from "@/lib/require-role";
import { openDisputeSchema, type OpenDisputeInput } from "@/lib/schemas/dispute";

export type OpenDisputeResult = { ok: true } | { ok: false; error: string };

/**
 * TODO(M1): replace the validated no-op below with the real state
 * transition — `SELECT fn_transition_task(task_id, 'disputed', ...)`
 * (packages/db/sql/020_functions_task_transitions.sql) via
 * `withRole("host_owner", active.userId, active.scopeId, tx => ...)` —
 * never a raw client-side UPDATE on `turnover_tasks.status`
 * (CONTRACT.md's "Canonical domain vocabulary" / spec §07 "الكتابة
 * المحكومة"). This also must pause billing on the task (spec: "الفوترة
 * متوقفة") and notify ops per the escalation table.
 */
export async function openDispute(input: OpenDisputeInput): Promise<OpenDisputeResult> {
  const active = await requireRole("host_owner");
  const parsed = openDisputeSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "invalid" };
  }

  void active; // scopes the transition once persistence lands (TODO(M1) above)

  return { ok: true };
}
