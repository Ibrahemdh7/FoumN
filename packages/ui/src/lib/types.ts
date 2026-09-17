/**
 * Domain unions this package's presentational components need.
 *
 * These are duplicated from (not imported from) `@foumn/core` /
 * CONTRACT.md's "Canonical domain vocabulary" — `@foumn/ui` has no
 * dependency on `@foumn/core` per the build contract, so the members
 * must be kept in lockstep by hand across both packages. Do not rename a
 * member in one place without the other.
 */

/**
 * Task status — the happy-path states plus side states, exactly as
 * listed in CONTRACT.md: `scheduled | offered | accepted | en_route |
 * in_progress | completed | verified | billed` plus `escalated |
 * cancelled | disputed`.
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

/** Consumables kit tier offered on a task. */
export type KitTier = "none" | "basic" | "extended";

/** Photo phases a task's evidence is grouped into. */
export type PhotoPhase = "before" | "after" | "issue" | "kit" | "linen";

/**
 * Worker-reported problem categories, icon-only in the worker app per
 * FOUMN-SPEC.txt §08: "ضرر، نقص، اتساخ شديد، لا أستطيع الدخول، الضيف
 * موجود" (damage, missing, heavy soiling, cannot enter, guest present).
 */
export type IssueKind = "damage" | "missing" | "heavy_soiling" | "cannot_enter" | "guest_present";

/** UI-supported locales, per CONTRACT.md / @foumn/i18n. */
export type Locale = "ar" | "en" | "ur";
