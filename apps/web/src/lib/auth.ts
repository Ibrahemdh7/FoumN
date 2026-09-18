import { getSupabaseServerClient } from "./supabase/server";

/**
 * FoumN identity layer — **Supabase Auth (GoTrue)**, self-hosted on Kranal in
 * region Saudi Arabia 1 (founder's decision, 2026-09-18; supersedes the spec's
 * §07 "better-auth" line and decisions C17/A6).
 *
 * No password, no required email: a host, partner or worker signs in with a
 * phone number and a 6-digit OTP (spec U1). The OTP is delivered by a LOCAL
 * Saudi SMS gateway through GoTrue's Send SMS Hook
 * (app/api/auth/hooks/send-sms/route.ts) — the spec's H9/C9 finding stands,
 * it is simply satisfied by self-hosting GoTrue rather than by owning the
 * whole auth layer.
 *
 * Authorization is NOT here. It is in Postgres: this module resolves *who*
 * the caller is; `resolveActiveRole()` (src/lib/session.ts) turns that into a
 * role + scope, and `withRole()` (packages/db) opens every transaction with
 * those as GUCs so the 81 RLS policies apply. There is no code path that can
 * "forget" the check.
 */

/** Baseline session lifetime for host / partner / ops — 7 days. */
export const DEFAULT_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

/**
 * Workers get long-lived sessions (spec §07: "وجلسات العامل طويلة العمر").
 * Re-authenticating by OTP every week, on an aging shared device with weak
 * signal in a stairwell, is exactly the friction the worker app exists to
 * remove. 90 days.
 *
 * TODO(M2): GoTrue's refresh-token lifetime is a single global setting — it
 * cannot vary per role the way the old in-app session table could. The
 * self-hosted config therefore sets the refresh window to the WORKER value
 * (the widest), and host/partner/ops sessions are narrowed in the app instead:
 * `resolveActiveRole()` rejects a non-worker session older than
 * DEFAULT_SESSION_TTL_SECONDS. Revisit if GoTrue gains per-role TTLs.
 */
export const WORKER_SESSION_TTL_SECONDS = 60 * 60 * 24 * 90;

export interface AuthUser {
  /** `auth.users.id` — the value fed to `withRole()` as `app.user_id`. */
  id: string;
  /** E.164, e.g. `+9665XXXXXXXX`. */
  phone: string | null;
  /** When this identity was authenticated, for the TTL check above. */
  authenticatedAt: Date | null;
}

/**
 * Server-only session read, used by src/middleware.ts, server components and
 * route handlers. Returns `null` for a signed-out request instead of throwing,
 * so call sites can branch without try/catch.
 *
 * Uses `getUser()`, never `getSession()`: `getUser()` revalidates the JWT
 * against GoTrue, while `getSession()` trusts a cookie the client could have
 * tampered with. Anything that decides access must use this function.
 */
export async function getServerUser(): Promise<AuthUser | null> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) return null;

  const authenticatedAt =
    typeof data.user.last_sign_in_at === "string" ? new Date(data.user.last_sign_in_at) : null;

  return {
    id: data.user.id,
    phone: data.user.phone ?? null,
    authenticatedAt,
  };
}

/** True when a non-worker session has outlived the 7-day baseline (see the TODO above). */
export function isSessionExpiredForRole(
  authenticatedAt: Date | null,
  isWorker: boolean,
  now: Date,
): boolean {
  if (!authenticatedAt) return false;
  const ttlSeconds = isWorker ? WORKER_SESSION_TTL_SECONDS : DEFAULT_SESSION_TTL_SECONDS;
  const ageSeconds = (now.getTime() - authenticatedAt.getTime()) / 1000;
  return ageSeconds > ttlSeconds;
}

export async function signOutServer(): Promise<void> {
  const supabase = await getSupabaseServerClient();
  await supabase.auth.signOut();
}
