import { betterAuth } from "better-auth";
import { phoneNumber } from "better-auth/plugins";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@foumn/db";
import { getSmsGateway } from "./sms/gateway";

/**
 * FoumN identity layer — better-auth with the phone-number OTP plugin, per
 * FOUMN-SPEC.txt §07 ("الهوية: طبقة مصادقة داخل التطبيق (better-auth
 * بإضافة رقم الجوال) ترسل OTP عبر بوابة محلية... الجلسات في Postgres،
 * وجلسات العامل طويلة العمر"). No password, no required email — a host,
 * partner or worker signs in with a phone number + a 6-digit OTP only.
 *
 * TODO(M1, cross-package): better-auth's Postgres adapter needs its own
 * tables (`user`, `session`, `account`, `verification`) migrated alongside
 * @foumn/db's domain schema. That migration is packages/db's to own
 * (sql/ + drizzle schema) — this file assumes those tables exist under the
 * same Postgres database `db()` connects to. The `role` a signed-in user
 * gets (see getServerSession below) is read from `memberships`
 * (CONTRACT.md "Roles: host_owner | partner_admin | worker | ops" — a
 * person can hold more than one membership, e.g. host + private partner).
 */

const OTP_LENGTH = 6;
const OTP_EXPIRES_IN_SECONDS = 5 * 60;

/** Baseline session TTL for host/partner/ops — 7 days. */
const DEFAULT_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

/**
 * Worker sessions are long-lived (spec: "وجلسات العامل طويلة العمر") — a
 * worker re-authenticating by OTP every week on a shared/aging device is
 * exactly the friction the worker app is designed to avoid. 90 days.
 */
export const WORKER_SESSION_TTL_SECONDS = 60 * 60 * 24 * 90;

export const auth = betterAuth({
  database: drizzleAdapter(db(), { provider: "pg" }),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,

  // No email/password — phone OTP (plugin below) is the only credential.
  emailAndPassword: { enabled: false },

  session: {
    expiresIn: DEFAULT_SESSION_TTL_SECONDS,
    updateAge: 60 * 60 * 24, // refresh the TTL once/day of activity
    cookieCache: { enabled: true, maxAge: 60 },
  },

  plugins: [
    phoneNumber({
      otpLength: OTP_LENGTH,
      expiresIn: OTP_EXPIRES_IN_SECONDS,
      // Routes to the dev-console adapter locally, Unifonic/Msegat in prod
      // per SMS_PROVIDER (see ./sms/gateway.ts) — never a hardcoded provider.
      sendOTP: async ({ phoneNumber: toE164, code }) => {
        await getSmsGateway().sendOtp({ toE164, code });
      },
      // A verified new phone number becomes a real account immediately —
      // FoumN has no separate "sign up" step (spec U1: OTP only, no
      // password/email required).
      signUpOnVerification: {
        getTempEmail: (phone) => `${phone.replace(/[^\d]/g, "")}@phone.foumn.sa.invalid`,
      },
    }),
  ],
});

export type AuthSession = typeof auth.$Infer.Session;

/**
 * Server-only session read, used by src/middleware.ts and server
 * components/route handlers. Returns `null` for a signed-out request
 * instead of throwing, so call sites can branch without try/catch.
 */
export async function getServerSession(headers: Headers): Promise<AuthSession | null> {
  const session = await auth.api.getSession({ headers });
  return session ?? null;
}
