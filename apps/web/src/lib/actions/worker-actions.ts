"use server";

import { z } from "zod";
import { requireRole } from "@/lib/require-role";

const taskIdSchema = z.object({ taskId: z.string().min(1) });

export type ActionResult = { ok: true } | { ok: false; error: string };
export type ArrivedResult = { ok: true; accessCode: string } | { ok: false; error: string };

/**
 * "في الطريق" — spec U8. TODO(M1): `fn_transition_task(task_id,
 * 'en_route', ...)` inside `withRole("worker", active.userId, active.scopeId, tx => ...)`.
 */
export async function markEnRoute(input: z.infer<typeof taskIdSchema>): Promise<ActionResult> {
  const active = await requireRole("worker");
  const parsed = taskIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  void active;
  return { ok: true };
}

/**
 * "وصلت" — reveals the door access code. Spec U8: "الكود لا يظهر قبل
 * «وصلت» ولا خارج النافذة، وكل قراءة مسجّلة"; §07: read only through
 * `fn_reveal_access_code()` (SECURITY DEFINER,
 * packages/db/sql/021_function_reveal_access_code.sql), which itself
 * checks the `en_route`/window precondition and logs the read as a
 * `task_events` row — this action must never decrypt/return
 * `access_secret_encrypted` any other way.
 *
 * TODO(M1): call `fn_reveal_access_code(task_id)` via
 * `withRole("worker", active.userId, active.scopeId, tx => ...)`; the
 * placeholder code below is NOT a real secret and must never ship past M1.
 */
export async function markArrived(input: z.infer<typeof taskIdSchema>): Promise<ArrivedResult> {
  const active = await requireRole("worker");
  const parsed = taskIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  void active;
  return { ok: true, accessCode: "----" };
}

const issueSchema = z.object({
  taskId: z.string().min(1),
  issue: z.enum(["damage", "missing", "heavy_soiling", "cannot_enter", "guest_present"]),
  photoUrl: z.string().min(1).optional(),
});

/**
 * Icon-only problem report (spec §08: "العامل لا يكتب... اختيار من
 * أيقونات... وصورة"). TODO(M1): insert a `task_photos` row with
 * `phase = "issue"` + notify host/ops (see FOUMN-SPEC.txt's "الأخطاء
 * والحالات الحدية" table for the per-issue notification target).
 */
export async function reportIssue(input: z.infer<typeof issueSchema>): Promise<ActionResult> {
  const active = await requireRole("worker");
  const parsed = issueSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  void active;
  return { ok: true };
}

/**
 * "إنهاء" — accepted once required photos are queued locally, even if not
 * yet uploaded (spec: "الإنهاء يُقبل وتُعلَّم «بانتظار الرفع» حتى يكتمل").
 * TODO(M1): `fn_transition_task(task_id, 'completed', pending_upload = true, ...)`.
 */
export async function finishTask(input: z.infer<typeof taskIdSchema>): Promise<ActionResult> {
  const active = await requireRole("worker");
  const parsed = taskIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  void active;
  return { ok: true };
}
