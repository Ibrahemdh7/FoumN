/**
 * Canonical domain vocabulary shared across `@foumn/core`.
 *
 * These names and members must match CONTRACT.md's "Canonical domain
 * vocabulary" section and `packages/db/src/schema/enums.ts` verbatim —
 * this package has no dependency on `@foumn/db` (it stays pure and
 * dependency-light), so the unions are re-declared here rather than
 * imported. Do not rename a member in one place without the other.
 */

/** iCal booking feed source. "manual" = a host-entered block, no feed. */
export type BookingSource = "gathern" | "airbnb" | "manual";

/** How a raw calendar VEVENT was classified before merging/reconciling. */
export type EventKind = "reserved" | "blocked";

/** Unit size, used to key duration/price tables. */
export type UnitType = "studio" | "1br" | "2br" | "3br";

/** Turnover task kind. */
export type TaskKind = "turnover" | "deep" | "reclean" | "manual";

/**
 * Task status — the happy-path states plus side states, exactly as listed
 * in CONTRACT.md: `scheduled | offered | accepted | en_route | in_progress
 * | completed | verified | billed` plus `escalated | cancelled | disputed`.
 */
export type TaskStatus =
  | "scheduled"
  | "offered"
  | "accepted"
  | "en_route"
  | "in_progress"
  | "completed"
  | "verified"
  | "billed"
  | "escalated"
  | "cancelled"
  | "disputed";

/**
 * Who may trigger a state transition. Mirrors `app_role` (`host_owner |
 * partner_admin | worker | ops`) plus `"system"` — a sentinel for
 * transitions fired by the Turnover Engine / Dispatch cron jobs rather
 * than by a signed-in user (e.g. scheduled -> offered). `"system"` is
 * never written to `memberships` / `app_role` in the database; the API
 * layer maps SECURITY DEFINER job invocations to it, not real sessions.
 */
export type TransitionRole = "host_owner" | "partner_admin" | "worker" | "ops" | "system";

/** Linen handling for a unit. */
export type LinenMode = "host_stock" | "partner_laundry" | "none";

/** Consumables kit tier offered on a task. */
export type KitTier = "none" | "basic" | "extended";
