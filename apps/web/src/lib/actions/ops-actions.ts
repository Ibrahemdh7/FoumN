"use server";

import { requireRole } from "@/lib/require-role";
import {
  blockDecisionSchema,
  disputeDecisionSchema,
  type BlockDecisionInput,
  type DisputeDecisionInput,
} from "@/lib/schemas/ops";

export type ActionResult = { ok: true } | { ok: false; error: string };

/**
 * Ops's dispute resolution (spec U14): "قرار خلال 24 ساعة بالصور: اعتماد،
 * خصم بإشعار دائن، أو مهمة إعادة على حساب الشريك؛ الفوترة تستأنف تلقائياً".
 * TODO(M1): the three decisions map to three different writes —
 * `verified` transition, a `price_adjustments` credit-note row, or a new
 * `reclean` child task (`parent_task_id`) billed to the partner — all
 * inside `withOps(active.userId, tx => ...)` with an `audit_log` row
 * (every ops write is "بسبب وتسجيل في audit_log").
 */
export async function decideDispute(input: DisputeDecisionInput): Promise<ActionResult> {
  const active = await requireRole("ops");
  const parsed = disputeDecisionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "invalid" };
  void active;
  return { ok: true };
}

/**
 * Manual booking-block confirmation (spec: "تأكيد الحجوبات المشكوك
 * فيها"). TODO(M1): `UPDATE bookings SET status = 'confirmed' | 'cancelled'
 * WHERE id = ...` inside `withOps(...)`, with an audit_log row.
 */
export async function decideBlock(input: BlockDecisionInput): Promise<ActionResult> {
  const active = await requireRole("ops");
  const parsed = blockDecisionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  void active;
  return { ok: true };
}
