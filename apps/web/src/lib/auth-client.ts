"use client";

import { createAuthClient } from "better-auth/react";
import { phoneNumberClient } from "better-auth/client/plugins";

/**
 * Client-side better-auth handle — used only by the login screen
 * (app/[locale]/login/page.tsx) to request/verify a phone OTP. Every other
 * screen reads its session server-side (src/lib/session.ts), never through
 * this client instance.
 */
export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_APP_URL,
  plugins: [phoneNumberClient()],
});
