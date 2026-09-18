import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyHmacSha256 } from "@/lib/api/verify-signature";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Payment provider webhook (Tap Marketplace / HyperPay / Moyasar — see
 * .env.example `PAYMENTS_PROVIDER`) — spec §07 "Billing": card charge
 * results, and the split provider's transfer confirmations for weekly
 * partner payouts.
 */
const paymentEventSchema = z.object({
  /** The provider's own unique event/operation id — the idempotency key. */
  id: z.string().min(1),
  type: z.string().min(1),
  status: z.string().min(1),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

/**
 * Process-local idempotency cache: "تشغيل مزدوج للـ outbox أو webhook
 * مكرر... التكرارات تُزال بمعرّف العملية" (spec's "الأخطاء والحالات
 * الحدية" table). This deduplicates redeliveries within one running
 * instance/process only — it does NOT survive a restart or hold across
 * multiple container replicas.
 *
 * TODO(M1): replace with a real idempotency check — either a unique
 * constraint on `payments.provider_ref` (spec: "payment: provider_ref,
 * status, attempts") or a dedicated `processed_webhook_events(id)` table,
 * checked/inserted inside `withOps("webhook:payments", tx => ...)`.
 */
const seenEventIds = new Set<string>();
const MAX_SEEN_CACHE = 5000;

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.PAYMENTS_WEBHOOK_SECRET;
  const signatureHeader =
    request.headers.get("x-signature") ?? request.headers.get("x-webhook-signature") ?? "";
  const rawBody = await request.text();

  if (!secret) {
    return NextResponse.json({ error: "server_misconfigured" }, { status: 500 });
  }
  if (!verifyHmacSha256({ rawBody, secret, signatureHex: signatureHeader })) {
    return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = paymentEventSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
  }

  if (seenEventIds.has(parsed.data.id)) {
    // Already processed — acknowledge without reprocessing (redelivery-safe).
    return NextResponse.json({ received: true, deduplicated: true });
  }
  seenEventIds.add(parsed.data.id);
  if (seenEventIds.size > MAX_SEEN_CACHE) {
    seenEventIds.delete(seenEventIds.values().next().value as string);
  }

  // TODO(M1): apply `parsed.data` to `payments`/`partner_payouts` — see
  // doc comment above (charge success -> mark invoice paid + fn_transition_task
  // to 'billed'; charge failure -> retry-at-24h/72h ladder per spec's
  // "فشل خصم البطاقة" row; payout confirmation -> partner_payouts.paid_at).

  return NextResponse.json({ received: true });
}
