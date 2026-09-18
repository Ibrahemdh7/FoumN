import { eq } from "drizzle-orm";
import { db, memberships, workers, type AppRole } from "@foumn/db";
import { getServerSession } from "./auth";

/**
 * The role/scope pair every `withRole()` call (packages/db/src/client.ts)
 * needs, plus the raw better-auth user id for audit trails.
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
 * `worker` role, but nothing analogous links a better-auth user to the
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

/** Convenience: session + resolved role/scope in one call, for layouts and route handlers. */
export async function getActiveRole(headers: Headers): Promise<ActiveRole | null> {
  const session = await getServerSession(headers);
  if (!session?.user?.id) return null;
  return resolveActiveRole(session.user.id);
}
