import { eq } from "drizzle-orm";
import { db, memberships, workers, type AppRole } from "@foumn/db";
import { getServerUser, isSessionExpiredForRole } from "./auth";

/**
 * The role/scope pair every `withRole()` call (packages/db/src/client.ts)
 * needs, plus the raw Supabase Auth (`auth.users.id`) user id for audit trails.
 */
export interface ActiveRole {
  userId: string;
  role: AppRole;
  /** host_owner -> organizations.id · partner_admin -> partners.id · worker -> workers.id · ops -> null */
  scopeId: string | null;
}

/**
 * Resolves the signed-in user's *active* role/scope. A person can hold
 * more than one membership (spec: "الأدوار في memberships لتقبل الشخص
 * الذي هو مضيف وشريك معاً") — this MVP picks the first match in a fixed
 * priority order (ops > host_owner > worker > partner_admin) rather than
 * offering a role switcher, and defers the multi-role switcher UI to M2.
 *
 * TODO(M1, cross-package/db): `memberships`' check constraint
 * (`memberships_role_org_shape` in packages/db/src/schema/org.ts) only
 * allows `host_owner` (org-scoped) and `ops` (unscoped) rows —
 * `partner_admin` has no linkage table yet (workers.userId exists for the
 * `worker` role, but nothing analogous links a Supabase Auth user to the
 * `partners` row they administer). Until packages/db adds that linkage
 * (e.g. a `partner_admins(user_id, partner_id)` table), signing in as a
 * partner admin resolves to `null` here and the login screen shows
 * "الدور غير مُهيّأ بعد" rather than silently misrouting the user.
 */
export async function resolveActiveRole(userId: string): Promise<ActiveRole | null> {
  const [opsOrHost, worker] = await Promise.all([
    db().select().from(memberships).where(eq(memberships.userId, userId)).limit(5),
    db().select().from(workers).where(eq(workers.userId, userId)).limit(1),
  ]);

  const ops = opsOrHost.find((m) => m.role === "ops");
  if (ops) return { userId, role: "ops", scopeId: null };

  const host = opsOrHost.find((m) => m.role === "host_owner" && m.orgId);
  if (host?.orgId) return { userId, role: "host_owner", scopeId: host.orgId };

  const workerRow = worker[0];
  if (workerRow) return { userId, role: "worker", scopeId: workerRow.partnerId };

  // partner_admin: see TODO above — no linkage table to resolve against yet.
  return null;
}

/**
 * Role/scope for a userId already resolved by the caller — the shared
 * entry point both `getActiveRole` (below, Server Components/Route
 * Handlers) and src/middleware.ts (which resolves the user id through a
 * separate request/response-cookie-bound Supabase client — see
 * src/lib/supabase/middleware.ts, since `next/headers`' `cookies()` that
 * `getServerUser()` relies on is not available in Middleware) call into.
 */
export async function getActiveRoleFromUserId(userId: string | null): Promise<ActiveRole | null> {
  if (!userId) return null;
  return resolveActiveRole(userId);
}

/**
 * Session + resolved role/scope in one call, for server components,
 * server actions and route handlers (never middleware — see
 * `getActiveRoleFromUserId`'s doc comment).
 *
 * Also applies src/lib/auth.ts's `isSessionExpiredForRole` — GoTrue's own
 * refresh-token lifetime is one global setting, pinned to
 * `WORKER_SESSION_TTL_SECONDS` (the widest), so a host/partner/ops
 * session that has outlived the narrower `DEFAULT_SESSION_TTL_SECONDS`
 * still carries a technically-valid GoTrue cookie; this treats it as
 * signed-out anyway (forcing a fresh OTP) rather than trusting GoTrue's
 * wider ceiling for a non-worker role.
 */
export async function getActiveRole(): Promise<ActiveRole | null> {
  const user = await getServerUser();
  if (!user) return null;

  const active = await getActiveRoleFromUserId(user.id);
  if (!active) return null;

  const isWorker = active.role === "worker";
  if (isSessionExpiredForRole(user.authenticatedAt, isWorker, new Date())) return null;

  return active;
}
