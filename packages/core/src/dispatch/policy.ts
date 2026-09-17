/**
 * Dispatch — offer sequencing and deadlines.
 *
 * Spec: "تعرض المهمة على primary_partner_id للوحدة بمهلة = الأدنى من 30
 * دقيقة أو ثلث هامش الوقت، ثم على backup_partner_id؛ المهام التي هامشها
 * أقل من 24 ساعة تُبث للاثنين معاً وأول قبول يفوز؛ بعد الاثنين
 * escalated للعمليات." (Offer to the primary with a deadline of the
 * lesser of 30 minutes or a third of the slack, then the backup; tasks
 * with slack under 24h broadcast to both at once, first acceptance
 * wins; after both, escalate to ops.)
 */

export const MAX_OFFER_DEADLINE_MINUTES = 30;
export const BROADCAST_SLACK_THRESHOLD_MINUTES = 24 * 60;

/** Offer deadline in minutes: the lesser of 30 minutes or a third of the remaining slack. Never negative. */
export function offerDeadline(slackMinutes: number): number {
  const third = slackMinutes / 3;
  return Math.max(0, Math.min(MAX_OFFER_DEADLINE_MINUTES, third));
}

/** Should this task be broadcast to primary + backup simultaneously instead of sequentially? */
export function shouldBroadcast(slackMinutes: number): boolean {
  return slackMinutes < BROADCAST_SLACK_THRESHOLD_MINUTES;
}

export type DispatchRecipient = "primary" | "backup" | "ops";

export interface DispatchState {
  /** True once the primary has declined, or its offer deadline has expired unanswered. */
  primaryDeclinedOrExpired: boolean;
  /** True once the backup has declined, or its offer deadline has expired unanswered. */
  backupDeclinedOrExpired: boolean;
}

/**
 * Who should receive (or be broadcast) the next offer: primary first,
 * then backup, then escalate to ops once both have been exhausted.
 * Deliberately state-only (no "already accepted" concept here) — the
 * caller stops calling this once someone has accepted.
 */
export function nextRecipient(state: DispatchState): DispatchRecipient {
  if (!state.primaryDeclinedOrExpired) return "primary";
  if (!state.backupDeclinedOrExpired) return "backup";
  return "ops";
}
