"use client";

import { createBrowserClient } from "@supabase/ssr";

/**
 * Browser Supabase client — used only by the login screen to request and
 * verify a phone OTP. Every other screen resolves its session server-side
 * (src/lib/session.ts), never through this instance.
 */
export function getSupabaseBrowserClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
