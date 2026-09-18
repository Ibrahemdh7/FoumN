/**
 * Pure state-guard helpers for the session/role middleware
 * (src/middleware.ts). Kept framework/runtime-free (no `next/server`, no
 * `@supabase/*` imports) so they are trivially unit-testable — see
 * role-routing.test.ts — and so the redirect *decision* is separated from
 * the Next.js/Supabase Auth plumbing that *applies* it.
 */

/** Mirrors `@foumn/db`'s `AppRole` (packages/db/src/client.ts) — do not diverge. */
export type AppRole = "host_owner" | "partner_admin" | "worker" | "ops";

/** Minimal session shape the guard needs — role only, no PII. */
export interface GuardSession {
  role: AppRole;
}

export type GuardResult =
  | { action: "allow" }
  | { action: "redirect"; to: string };

/** Each role's home screen — the "اليوم" / board / today-list / SLA-board landing route. */
export const ROLE_HOME: Record<AppRole, string> = {
  host_owner: "/",
  partner_admin: "/partner",
  worker: "/w",
  ops: "/ops",
};

/** The only route that does not require a session. */
export const LOGIN_PATH = "/login";

/**
 * Which role a (locale-stripped) path belongs to, or `null` for shared/
 * public paths (currently only `/login`). Every other path in
 * `app/[locale]/(host|partner|worker|ops)/**` is owned by exactly one
 * role's route group; membership below is a plain prefix match on the
 * group's public URL prefix, not the `(group)` folder name itself.
 */
export function roleForPath(bare: string): AppRole | null {
  if (bare === LOGIN_PATH) return null;
  if (bare === "/partner" || bare.startsWith("/partner/")) return "partner_admin";
  if (bare === "/w" || bare.startsWith("/w/")) return "worker";
  if (bare === "/ops" || bare.startsWith("/ops/")) return "ops";
  // Everything else — "/", "/properties*", "/calendar*", "/tasks*",
  // "/invoices*", "/settings*" — is the host portal's namespace.
  return "host_owner";
}

/**
 * The guard decision for one request: allow it through, or redirect (to
 * `/login` when unauthenticated, or to the caller's own role home when a
 * signed-in user of a *different* role requests another role's namespace,
 * e.g. a worker opening `/ops`).
 */
export function guardRoute(bare: string, session: GuardSession | null): GuardResult {
  const owner = roleForPath(bare);

  // Public path (/login): send an already-authenticated visitor straight
  // to their home instead of showing them the login form again.
  if (owner === null) {
    if (session) return { action: "redirect", to: ROLE_HOME[session.role] };
    return { action: "allow" };
  }

  if (!session) return { action: "redirect", to: LOGIN_PATH };

  if (session.role !== owner) {
    return { action: "redirect", to: ROLE_HOME[session.role] };
  }

  return { action: "allow" };
}
