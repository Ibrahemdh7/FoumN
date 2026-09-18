import { timingSafeEqual } from "node:crypto";

/**
 * Guards the three app/api/cron/* handlers — Coolify's scheduled tasks
 * call these with `Authorization: Bearer $CRON_SECRET` (see .env.example
 * `CRON_SECRET`, FOUMN-SPEC.txt §07 "المهام الدورية جداول كرانل تشغّل
 * أوامر داخل الحاوية"). Constant-time compare so response timing can't
 * leak the secret.
 */
export function isAuthorizedCronRequest(request: Request): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected) return false;

  const header = request.headers.get("authorization") ?? "";
  const presented = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (presented.length === 0) return false;

  const a = Buffer.from(presented);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
