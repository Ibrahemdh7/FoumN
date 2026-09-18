import { NextResponse } from "next/server";
import { verifyHmacSha256 } from "@/lib/api/verify-signature";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * WhatsApp Cloud API webhook — spec §07 "Notifications": receives
 * "قبول/رفض" replies to offer templates and worker messages, opening the
 * 24h free-reply window. GET is Meta's one-time subscription verification
 * handshake; POST is every inbound event thereafter.
 */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN;
  if (mode === "subscribe" && expectedToken && token === expectedToken && challenge) {
    return new Response(challenge, { status: 200 });
  }
  return NextResponse.json({ error: "verification_failed" }, { status: 403 });
}

/**
 * TODO(M1): after signature verification, parse the WhatsApp payload
 * (messages[].type === "button"/"text") and:
 *   - match a "قبول"/"رفض" reply against the sender's pending `task_offers` row
 *   - upsert `whatsapp_inbound` (from, text, matched_offer_id)
 *   - route worker free-text (issue reports etc.) into the matching flow
 * inside `withOps("webhook:whatsapp", tx => ...)`. Idempotency: Meta may
 * redeliver — key on the payload's own message id, not just insert.
 */
export async function POST(request: Request): Promise<Response> {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  const signatureHeader = request.headers.get("x-hub-signature-256") ?? "";
  const rawBody = await request.text();

  if (!appSecret) {
    return NextResponse.json({ error: "server_misconfigured" }, { status: 500 });
  }

  const signatureHex = signatureHeader.startsWith("sha256=")
    ? signatureHeader.slice("sha256=".length)
    : "";

  if (!verifyHmacSha256({ rawBody, secret: appSecret, signatureHex })) {
    return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  // TODO(M1): handle `payload` — see doc comment above.
  void payload;

  return NextResponse.json({ received: true });
}
