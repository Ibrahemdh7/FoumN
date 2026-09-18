import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

/**
 * Supabase clients for FoumN.
 *
 * Deployment shape (founder's decision, 2026-09-18): the Supabase stack is
 * **self-hosted on Kranal, region Saudi Arabia 1**, so GoTrue, Postgres and
 * Storage all run inside the Kingdom and spec assumption A10 (no cross-border
 * transfer) still holds.
 *
 * Supabase Auth (GoTrue) is the identity layer. Phone OTP is delivered by a
 * LOCAL Saudi SMS gateway (Unifonic / Msegat) through GoTrue's Send SMS Hook
 * (app/api/auth/hooks/send-sms) — never Twilio/MessageBird/Vonage, because
 * international senders without a registered Saudi sender id get filtered
 * (spec findings H9 / C9).
 *
 * Authorization still lives in Postgres RLS: the verified `auth.uid()` is fed
 * into `withRole()`'s `app.user_id` GUC, so the 81 policies in
 * packages/db/sql/010_rls_policies.sql are unchanged.
 */

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`[auth] ${name} is not set. Copy .env.example to .env and fill it in.`);
  }
  return value;
}

/**
 * Request-scoped client bound to the caller's cookies. Use this in server
 * components, server actions and route handlers to read *the signed-in user*.
 * It carries the anon key, so RLS and GoTrue both see the end user.
 */
export async function getSupabaseServerClient(): Promise<SupabaseClient> {
  const cookieStore = await cookies();

  return createServerClient(
    requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
    requireEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Called from a server component, where cookies are read-only.
            // Middleware refreshes the session instead — this is expected,
            // not an error worth surfacing.
          }
        },
      },
    },
  );
}

let _admin: SupabaseClient | undefined;

/**
 * Service-role client. Bypasses RLS entirely, so it is **server-only** and
 * must never be constructed in a file that can reach the browser bundle.
 * Use it only for administrative work that has no end user: the Send SMS
 * Hook, cron routes, and ops tooling. Anything acting on behalf of a person
 * goes through `getSupabaseServerClient()` + `withRole()`.
 */
export function getSupabaseAdminClient(): SupabaseClient {
  if (!_admin) {
    _admin = createClient(
      requireEnv("SUPABASE_URL"),
      requireEnv("SUPABASE_SERVICE_ROLE_KEY"),
      { auth: { autoRefreshToken: false, persistSession: false } },
    );
  }
  return _admin;
}
