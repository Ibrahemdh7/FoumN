import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Generic constant-time HMAC-SHA256 signature check for the two
 * app/api/webhooks/* handlers. `signatureHeader` is the provider's raw
 * header value (may carry a prefix like WhatsApp's "sha256=..."), which
 * callers strip before passing `signatureHex` here.
 */
export function verifyHmacSha256(params: {
  rawBody: string;
  secret: string;
  signatureHex: string;
}): boolean {
  const { rawBody, secret, signatureHex } = params;
  if (!signatureHex) return false;

  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");

  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(signatureHex, "hex");
  if (a.length === 0 || b.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
