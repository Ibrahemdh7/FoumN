"use client";

import { getSupabaseBrowserClient } from "./supabase/client";

/**
 * Phone-OTP sign-in for the login screen (app/[locale]/login/page.tsx).
 *
 * FoumN has no password and no required email: a verified phone number IS
 * the account (spec U1). GoTrue creates the user on first successful
 * verification, and delivers the code through our Send SMS Hook, which routes
 * to a local Saudi gateway (Unifonic / Msegat) — see
 * app/api/auth/hooks/send-sms/route.ts.
 */

/** Phone numbers are stored and sent in E.164 (`+9665XXXXXXXX`). */
export function toE164Saudi(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.startsWith("966")) return `+${digits}`;
  if (digits.startsWith("0")) return `+966${digits.slice(1)}`;
  if (digits.startsWith("5")) return `+966${digits}`;
  return `+${digits}`;
}

export async function requestOtp(phone: string): Promise<{ error: string | null }> {
  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase.auth.signInWithOtp({
    phone: toE164Saudi(phone),
    // No `shouldCreateUser: false` — a new verified number becomes an account
    // immediately; FoumN has no separate sign-up step.
  });
  return { error: error?.message ?? null };
}

export async function verifyOtp(phone: string, code: string): Promise<{ error: string | null }> {
  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase.auth.verifyOtp({
    phone: toE164Saudi(phone),
    token: code,
    type: "sms",
  });
  return { error: error?.message ?? null };
}

export async function signOut(): Promise<void> {
  await getSupabaseBrowserClient().auth.signOut();
}
