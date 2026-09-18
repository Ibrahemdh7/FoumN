import { NextResponse } from "next/server";
import { isAuthorizedCronRequest } from "@/lib/api/cron-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface NotifyResult {
  claimed: number;
  sent: number;
  failed: number;
}

/**
 * jobs/notify — spec §07 "Notifications": drains the `notifications`
 * outbox to WhatsApp Cloud API templates (~12 events x 3 languages —
 * scheduled/new-offer/assigned/en-route/completed-with-link/dispute/
 * escalation/kit-reminder...), runs every minute. Row-locks
 * `status = 'pending'` rows to `'sending'` first (spec: "تشغيل مزدوج
 * للـ outbox... قفل الصفوف وحالة «قيد الإرسال»") so a slow run and the
 * next tick never double-send.
 *
 * TODO(M1): replace the stub body with a `withOps("cron:notify", tx => ...)`
 * claim-then-send loop against `notifications`, calling the WhatsApp
 * Cloud API (WHATSAPP_ACCESS_TOKEN/WHATSAPP_PHONE_NUMBER_ID) per row and
 * marking `sent`/`failed` with `attempts` incremented on failure.
 */
export async function POST(request: Request): Promise<NextResponse<NotifyResult | { error: string }>> {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // TODO(M1): real outbox drain — see doc comment above.
  const result: NotifyResult = { claimed: 0, sent: 0, failed: 0 };
  return NextResponse.json(result);
}
