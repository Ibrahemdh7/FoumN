import "server-only";
import { headers } from "next/headers";
// Plain next/navigation redirect (not the next-intl-wrapped one from
// @/i18n/navigation): this runs as a last-resort defense-in-depth check
// after src/middleware.ts's guard already ran, so a bare (unprefixed)
// path is fine — the redirected request re-enters the middleware, which
// re-applies locale prefixing/detection from scratch.
import { redirect } from "next/navigation";
import { ROLE_HOME, type AppRole } from "@/lib/role-routing";
import { getActiveRole, type ActiveRole } from "@/lib/session";

/**
 * Server-component guard: re-checks the signed-in user's role on the page
 * itself instead of trusting src/middleware.ts alone (defense in depth —
 * a route handler/server component should never assume middleware ran).
 * Redirects to /login (no session) or the caller's own role home (wrong
 * role) exactly like the middleware guard does, so this can never render
 * a mismatched screen even if middleware is ever bypassed/misconfigured.
 */
export async function requireRole(role: AppRole): Promise<ActiveRole> {
  const active = await getActiveRole(await headers());

  if (!active) redirect("/login");
  if (active.role !== role) redirect(ROLE_HOME[active.role]);

  return active;
}
