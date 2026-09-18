import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

import { getSmsGateway } from "@/lib/sms/gateway";

/**
 * GoTrue **Send SMS Hook**.
 *
 * This is the seam that keeps spec finding H9/C9 satisfied under Supabase
 * Auth: instead of letting GoTrue dial Twilio/MessageBird/Vonage — whose
 * messages get filtered for Saudi numbers without a registered sender id —
 * GoTrue calls this endpoint and we deliver through a LOCAL gateway
 * (Unifonic / Msegat) under our own registered sender name.
 *
 * Wire it up in supabase/config.toml:
 *
 *   [auth.hook.send_sms]
 *   enabled = true
 *   uri = "https://app.foumn.sa/api/auth/hooks/send-sms"
 *   secrets = "env(SUPABASE_AUTH_SMS_HOOK_SECRET)"
 *
 * The request is signed with the Standard Webhooks scheme. We verify it
 * before sending anything: an unauthenticated caller must never be able to
 * make us send SMS (billable, and an easy way to burn a sender's reputation).
 */

export const runtime = "nodejs";

const PayloadSchema = z.object({
  user: z.object({
    id: z.string(),
    phone: z.string().min(1),
  }),
  sms: z.object({
    otp: z.string().min(1),
  }),
});

/** Max age of a signed request, to blunt replay. */
const MAX_SKEW_SECONDS = 5 * 60;

function verifySignature(
  rawBody: string,
  headers: Headers,
  secret: string,
): { ok: true } | { ok: false; reason: string } {
  const id = headers.get("webhook-id");
  const timestamp = headers.get("webhook-timestamp");
  const signatureHeader = headers.get("webhook-signature");

  if (!id || !timestamp || !signatureHeader) {
    return { ok: false, reason: "missing webhook signature headers" };
  }

  const sentAt = Number(timestamp);
  if (!Number.isFinite(sentAt)) return { ok: false, reason: "bad webhook-timestamp" };
  if (Math.abs(Date.now() / 1000 - sentAt) > MAX_SKEW_SECONDS) {
    return { ok: false, reason: "webhook timestamp outside tolerance" };
  }

  // Supabase stores the secret as `v1,whsec_<base64>`; the signing key is the
  // base64-decoded part after the `whsec_` prefix.
  const key = Buffer.from(secret.replace(/^v1,\s*/, "").replace(/^whsec_/, ""), "base64");
  const expected = createHmac("sha256", key)
    .update(`${id}.${timestamp}.${rawBody}`)
    .digest("base64");

  // The header may carry several space-separated `v1,<sig>` values during rotation.
  const candidates = signatureHeader
    .split(" ")
    .map((part) => part.split(",").pop() ?? "")
    .filter(Boolean);

  const expectedBuf = Buffer.from(expected);
  const matched = candidates.some((candidate) => {
    const candidateBuf = Buffer.from(candidate);
    return (
      candidateBuf.length === expectedBuf.length && timingSafeEqual(candidateBuf, expectedBuf)
    );
  });

  return matched ? { ok: true } : { ok: false, reason: "signature mismatch" };
}

export async function POST(request: Request): Promise<NextResponse> {
  const secret = process.env.SUPABASE_AUTH_SMS_HOOK_SECRET;
  if (!secret) {
    console.error("[send-sms-hook] SUPABASE_AUTH_SMS_HOOK_SECRET is not set — refusing.");
    return NextResponse.json({ error: { message: "hook not configured" } }, { status: 500 });
  }

  const rawBody = await request.text();

  const verified = verifySignature(rawBody, request.headers, secret);
  if (!verified.ok) {
    console.warn(`[send-sms-hook] rejected: ${verified.reason}`);
    return NextResponse.json({ error: { message: "unauthorized" } }, { status: 401 });
  }

  const parsed = PayloadSchema.safeParse(JSON.parse(rawBody));
  if (!parsed.success) {
    return NextResponse.json({ error: { message: "invalid payload" } }, { status: 400 });
  }

  const { user, sms } = parsed.data;

  try {
    await getSmsGateway().sendOtp({ toE164: user.phone, code: sms.otp });
  } catch (cause) {
    // Never log the OTP itself.
    console.error(`[send-sms-hook] delivery failed for user ${user.id}:`, cause);
    // A non-2xx tells GoTrue the code was not delivered, so it surfaces the
    // failure to the user instead of silently waiting for a code that is
    // never coming.
    return NextResponse.json({ error: { message: "sms delivery failed" } }, { status: 502 });
  }

  return NextResponse.json({});
}
