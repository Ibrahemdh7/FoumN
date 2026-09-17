/**
 * Task state machine, as data.
 *
 * MUST agree with CONTRACT.md's canonical status list exactly:
 * `scheduled | offered | accepted | en_route | in_progress | completed |
 * verified | billed` plus side states `escalated | cancelled | disputed`.
 * This is the pure-TS mirror of the RPC transition functions in
 * `packages/db` (spec: "الانتقالات كلها دوال RPC تتحقق من الحالة
 * السابقة" — no client UPDATE ever changes status directly; every
 * transition is a checked RPC). `packages/db`'s PL/pgSQL functions and
 * this table must be kept in lockstep by hand — there is no shared
 * codegen (core stays framework/DB-free).
 *
 * Flow, from the spec's task lifecycle diagram and error table:
 *  - scheduled -> offered: Turnover Engine hands the task to Dispatch (system).
 *  - offered -> accepted: a partner accepts within its offer deadline (partner_admin).
 *  - offered -> escalated: both primary and backup exhausted without acceptance (system/ops).
 *  - accepted -> en_route: worker/partner presses "في الطريق" (worker or partner_admin).
 *  - accepted|en_route -> escalated: predictive escalation, or the partner
 *    never went en route in time (system/ops).
 *  - en_route -> in_progress: worker arrives, starts the checklist (worker).
 *  - in_progress -> completed: worker finishes ("إنهاء"); `pending_upload`
 *    is a separate boolean flag, not a status (worker).
 *  - completed -> verified: ops approves (or the auto-approve path) (ops/system).
 *  - completed -> disputed: host raises an objection (host_owner).
 *  - disputed -> verified: ops resolves in the host's/partner's favor,
 *    billing resumes (ops).
 *  - disputed -> cancelled: ops resolves by voiding the task (ops).
 *  - verified -> billed: invoice issued (system/ops).
 *  - escalated -> offered: ops manually re-dispatches (ops).
 *  - escalated -> cancelled: ops gives up on the task (ops).
 *  - {scheduled, offered, accepted, en_route} -> cancelled: host cancels
 *    before/at any point up to arrival, or ops cancels (host_owner/ops).
 *    ("الإلغاء بعد «في الطريق» يُعامل كمهمة بسعر كامل" — full-price
 *    billing on a late cancel is a *billing* side effect, not a reason
 *    to forbid the status transition itself.)
 *  - billed, cancelled: terminal, no outgoing transitions.
 */
import type { TaskStatus, TransitionRole } from "../types";

export type { TaskStatus, TransitionRole };

export interface TransitionRule {
  to: TaskStatus;
  roles: readonly TransitionRole[];
}

export type TransitionTable = Readonly<Record<TaskStatus, readonly TransitionRule[]>>;

function rule(to: TaskStatus, roles: readonly TransitionRole[]): TransitionRule {
  return Object.freeze({ to, roles });
}

export const TASK_TRANSITIONS: TransitionTable = Object.freeze({
  scheduled: Object.freeze([rule("offered", ["system"]), rule("cancelled", ["host_owner", "ops"])]),
  offered: Object.freeze([
    rule("accepted", ["partner_admin"]),
    rule("escalated", ["system", "ops"]),
    rule("cancelled", ["host_owner", "ops"]),
  ]),
  accepted: Object.freeze([
    rule("en_route", ["partner_admin", "worker"]),
    rule("escalated", ["system", "ops"]),
    rule("cancelled", ["host_owner", "ops"]),
  ]),
  en_route: Object.freeze([
    rule("in_progress", ["worker"]),
    rule("escalated", ["system", "ops"]),
    rule("cancelled", ["host_owner", "ops"]),
  ]),
  in_progress: Object.freeze([rule("completed", ["worker"])]),
  completed: Object.freeze([rule("verified", ["ops", "system"]), rule("disputed", ["host_owner"])]),
  verified: Object.freeze([rule("billed", ["system", "ops"])]),
  billed: Object.freeze([]),
  escalated: Object.freeze([rule("offered", ["ops"]), rule("cancelled", ["ops"])]),
  cancelled: Object.freeze([]),
  disputed: Object.freeze([rule("verified", ["ops"]), rule("cancelled", ["ops"])]),
});

/** Every status the transition table knows about, i.e. the full canonical status list. */
export const ALL_TASK_STATUSES: readonly TaskStatus[] = Object.freeze(
  Object.keys(TASK_TRANSITIONS) as TaskStatus[],
);

export function canTransition(from: TaskStatus, to: TaskStatus, role: TransitionRole): boolean {
  return TASK_TRANSITIONS[from].some((r) => r.to === to && r.roles.includes(role));
}

export class IllegalTransitionError extends Error {
  constructor(
    public readonly from: TaskStatus,
    public readonly to: TaskStatus,
    public readonly role: TransitionRole,
  ) {
    super(`Illegal task transition: ${from} -> ${to} (role: ${role})`);
    this.name = "IllegalTransitionError";
  }
}

/** Throws {@link IllegalTransitionError} unless the transition is allowed for `role`. */
export function assertTransition(from: TaskStatus, to: TaskStatus, role: TransitionRole): void {
  if (!canTransition(from, to, role)) {
    throw new IllegalTransitionError(from, to, role);
  }
}
