/**
 * Dispatch — predictive escalation.
 *
 * Spec: "التصعيد بالتنبؤ: إذا الآن + زمن الطريق + مدة التنفيذ > نهاية
 * النافذة ولم يُضغط «في الطريق»، تُنبَّه الشركة ثم العمليات." (Predictive
 * escalation: if now + travel time + execution duration > window end and
 * "en route" hasn't been pressed, alert the company then ops.) Also
 * error-table row "لم يُضغط «في الطريق» قبل النافذة بـ30 دقيقة ... إن
 * صار التنبؤ سلبياً تُعلَّم متعثرة وتُبث للاحتياطي."
 */

export interface WillMissWindowInput {
  now: Date;
  /** Estimated minutes for the worker to reach the unit. */
  travelMinutes: number;
  /** Expected execution duration in minutes (see `turnover/window.ts`). */
  durationMinutes: number;
  windowEnd: Date;
  /**
   * When the worker pressed "في الطريق" (en route), or `null` if they
   * haven't yet. Once en route, travel is already underway/sunk, so only
   * the remaining execution time is projected forward — the raw spec
   * rule (now + travel + duration) is the pre-en-route case.
   */
  enRouteAt: Date | null;
}

/** Will this task miss its window if nothing changes right now? Drives the predictive-escalation alert. */
export function willMissWindow(input: WillMissWindowInput): boolean {
  const effectiveTravelMinutes = input.enRouteAt ? 0 : input.travelMinutes;
  const predictedFinish = input.now.getTime() + (effectiveTravelMinutes + input.durationMinutes) * 60_000;
  return predictedFinish > input.windowEnd.getTime();
}
