"use server";

import { z } from "zod";
import { requireRole } from "@/lib/require-role";

/**
 * Spec U6: "الاعتراض بسبب وصورة اختيارية، مفتوح حتى 24 ساعة بعد القدوم
 * التالي، بعدها اعتماد تلقائي". A dispute flips the task to `disputed` and
 * pauses billing (FOUMN-SPEC.txt "اعتراض المضيف: disputed؛ الفوترة
 * متوقفة؛ قرار العمليات خلال 24 ساعة بالصور").
 */
export const openDisputeSchema = z.object({
  taskId: z.string().min(1),
  reason: z.string().min(3).max(500),
  photoUrl: z.string().url().optional(),
});

export type OpenDisputeInput = z.infer<typeof openDisputeSchema>;
export type OpenDisputeResult = { ok: true } | { ok: false; error: string };

/**
 * TODO(M1): replace the validated no-op below with the real state
 * transition — `SELECT fn_transition_task(task_id, 'disputed', ...)`
 * (packages/db/sql/020_functions_task_transitions.sql) via
 * `withRole("host_owner", active.userId, active.scopeId, tx => ...)` —
 * never a raw client-side UPDATE on `turnover_tasks.status`
 * (CONTRACT.md's "Canonical domain vocabulary" / spec §07 "الكتابة
 * المحكومة").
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
