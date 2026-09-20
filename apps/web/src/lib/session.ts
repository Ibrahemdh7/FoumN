import { sql } from "drizzle-orm";
import { db, type AppRole } from "@foumn/db";
import { getServerUser, isSessionExpiredForRole } from "./auth";

/**
 * The role/scope pair every `withRole()` call (packages/db/src/client.ts)
 * needs, plus the raw Supabase Auth (`auth.users.id`) user id for audit trails.
 */
export interface ActiveRole {
  userId: string;
  role: AppRole;
  /**
   * host_owner -> organizations.id · partner_admin -> partners.id ·
   * worker -> **workers.id** · ops -> null
   *
   * ⚠️ The worker's scope is `workers.id`, NOT `partner_id`. It looks like
   * the odd one out — every other role is scoped to its tenant — but this
   * value's only job is to be the thing `withRole()` puts in `app.org_id`
   * for the RLS policies to compare against, and the policies compare it to
   * the worker ROW: packages/db/sql/010_rls_policies.sql:204
   * (`workers_worker_select`: `current_app_role() = 'worker' and id =
   * current_app_org()`), the `assigned_worker_id` comparisons on
   * `turnover_tasks` further down the same file, and `fn_reveal_access_code`
   * in sql/021. Hand a worker their `partner_id` here and they see zero
   * tasks and are never shown a door code — a silent, total lockout.
   * Pinned by session.test.ts ("scopes a worker to their own workers.id row
   * — never to partner_id"); do not "fix" it to `partner_id`.
   */
  scopeId: string | null;
}

/** The exact members of `app_role` (packages/db/src/schema/enums.ts). */
const APP_ROLES: ReadonlySet<string> = new Set<AppRole>([
  "host_owner",
  "partner_admin",
  "worker",
  "ops",
]);

/** One row of `fn_resolve_active_role()` — the whole surface the function exposes. */
interface ResolvedRoleRow {
  role: unknown;
  scope_id: unknown;
}

/**
 * Resolves the signed-in user's *active* role/scope. A person can hold
 * more than one membership (spec: "الأدوار في memberships لتقبل الشخص
 * الذي هو مضيف وشريك معاً") — this MVP picks the first match in a fixed
 * priority order (ops > host_owner > worker > partner_admin) rather than
 * offering a role switcher, and defers the multi-role switcher UI to M2.
 *
 * ── Why this is one RPC and not two `db()` reads ──────────────────────
 * It used to be two direct reads:
 *
 *   db().select().from(memberships).where(eq(memberships.userId, userId))
 *   db().select().from(workers).where(eq(workers.userId, userId))
 *
 * `db()` carries **no** RLS identity — no `app.role`, no `app.user_id` —
 * so once `DATABASE_URL` correctly pointed at the least-privilege
 * application role instead of the table owner, every policy on
 * `memberships` and `workers` evaluated false and both reads returned
 * zero rows. This function returned `null` for everyone, and every single
 * login was rejected.
 *
 * The fix is not a weaker policy: setting the role requires knowing it,
 * and knowing it requires a read. That loop is broken by one narrow
 * `SECURITY DEFINER` door — `fn_resolve_active_role()` in
 * packages/db/sql/022_function_resolve_active_role.sql — which reads the
 * two linkage tables as its owner and hands back **only** a role and a
 * scope id. No row, no phone, no name. It also refuses to answer for a
 * user other than the established caller, so it never becomes a way to
 * read other people's roles; the pre-login call arrives with no
 * `app.*` context at all, and the user id it carries has already been
 * verified against Supabase Auth by `getServerUser()` /
 * `getMiddlewareUserId()` before reaching here.
 *
 * TODO(M1, cross-package/db): `memberships`' check constraint
 * (`memberships_role_org_shape` in packages/db/src/schema/org.ts) only
 * allows `host_owner` (org-scoped) and `ops` (unscoped) rows —
 * `partner_admin` has no linkage table yet (workers.userId exists for the
 * `worker` role, but nothing analogous links a Supabase Auth user to the
 * `partners` row they administer). Until packages/db adds that linkage
 * (e.g. a `partner_admins(user_id, partner_id)` table), signing in as a
 * partner admin resolves to `null` here — `fn_resolve_active_role()`
 * returns zero rows for it — and the login screen shows "الدور غير
 * مُهيّأ بعد" rather than silently misrouting the user.
 */
export async function resolveActiveRole(userId: string): Promise<ActiveRole | null> {
  const rows = (await db().execute(
    sql`select role::text as role, scope_id::text as scope_id from fn_resolve_active_role(${userId}::text)`,
  )) as unknown as ResolvedRoleRow[];

  const row = rows[0];
  // Zero rows is the function's "no role" answer: no membership at all, or
  // the partner_admin case above. Never a guess, never a default role.
  if (!row) return null;

  // Anything the database hands back that is not a member of `app_role`
  // means this file and packages/db have drifted apart. Passing it through
  // would mint an `ActiveRole` the RLS policies match nothing against, so
  // it fails closed instead.
  if (typeof row.role !== "string" || !APP_ROLES.has(row.role)) return null;
  const role = row.role as AppRole;

  const scopeId = typeof row.scope_id === "string" && row.scope_id !== "" ? row.scope_id : null;
  // `ops` is the only role whose policies check the role alone; every other
  // role's policies compare `current_app_org()` against a scope id, so a
  // missing one is drift, not a narrower session.
  if (role !== "ops" && scopeId === null) return null;

  return { userId, role, scopeId };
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
