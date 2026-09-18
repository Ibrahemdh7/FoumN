"use server";

import { z } from "zod";
import { requireRole } from "@/lib/require-role";

const offerIdSchema = z.object({ offerId: z.string().min(1) });
const taskIdSchema = z.object({ taskId: z.string().min(1) });
const assignSchema = z.object({ taskId: z.string().min(1), workerId: z.string().min(1) });

export type ActionResult = { ok: true } | { ok: false; error: string };

/**
 * Offer accept/decline — spec U7: "القبول يقفل العرض على الاحتياطي فوراً".
 * TODO(M1): `SELECT fn_transition_task(task_id, 'accepted', ...)` (see
 * packages/db/sql/020_functions_task_transitions.sql) inside
 * `withRole("partner_admin", active.userId, active.scopeId, tx => ...)`,
 * which must also close the sibling offer to the other partner.
 */
export async function acceptOffer(input: z.infer<typeof offerIdSchema>): Promise<ActionResult> {
  const active = await requireRole("partner_admin");
  const parsed = offerIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  void active;
  return { ok: true };
}

/** TODO(M1): same transition path as acceptOffer, target status `declined` on the offer row (not the task). */
export async function declineOffer(input: z.infer<typeof offerIdSchema>): Promise<ActionResult> {
  const active = await requireRole("partner_admin");
  const parsed = offerIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  void active;
  return { ok: true };
}

/**
 * Assign a worker to an accepted task (spec: "المهمة → تعيين عامل").
 * TODO(M1): `UPDATE turnover_tasks SET assigned_worker_id = ...` guarded
 * by the same state-transition function family, plus the worker's
 * WhatsApp assignment notification (spec: "التعيين يُشعر العامل بلغته").
 */
export async function assignWorker(input: z.infer<typeof assignSchema>): Promise<ActionResult> {
  const active = await requireRole("partner_admin");
  const parsed = assignSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  void active;
  return { ok: true };
}

/**
 * "بث للاحتياطي" — the partner board's one-tap broadcast when the
 * predicted-late warning fires (spec: "المهمة التي لن تلحق بحسب التنبؤ
 * تحمّر... مع زر بث للاحتياطي من مكانها").
 * TODO(M1): create a `broadcast` task_offer to the unit's backup_partner_id
 * and log a task_event, inside `withRole("partner_admin", ...)`.
 */
export async function broadcastToBackup(
  input: z.infer<typeof taskIdSchema>,
): Promise<ActionResult> {
  const active = await requireRole("partner_admin");
  const parsed = taskIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  void active;
  return { ok: true };
}
