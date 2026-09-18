import { NextResponse } from "next/server";
import { isAuthorizedCronRequest } from "@/lib/api/cron-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface DispatchSlaResult {
  offersExpired: number;
  offersReassigned: number;
  escalated: number;
  predictedLateNotified: number;
}

/**
 * jobs/sla — spec §07 "Dispatch": runs every minute to (1) expire offers
 * past their deadline and move to the backup/escalate, and (2) run the
 * predicted-late check (`now + travel_time + duration > window_end` and
 * no "في الطريق" yet) via `@foumn/core`'s dispatch prediction, notifying
 * the partner then ops. Also invoked once synchronously when a task is
 * first created/offered (that call site is the Turnover Engine's own
 * trigger path in packages/db/sql, not this route).
 *
 * TODO(M1): replace the stub body with a `withOps("cron:dispatch-sla", tx => ...)`
 * pass over `task_offers` (expiry) and `turnover_tasks` (prediction),
 * using `@foumn/core`'s `predictLate`/dispatch policy (packages/core/src/dispatch/*)
 * against the Asia/Riyadh SLA calendar (Friday prayer window, Ramadan).
 */
export async function POST(
  request: Request,
): Promise<NextResponse<DispatchSlaResult | { error: string }>> {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // TODO(M1): real SLA sweep — see doc comment above.
  const result: DispatchSlaResult = {
    offersExpired: 0,
    offersReassigned: 0,
    escalated: 0,
    predictedLateNotified: 0,
  };
  return NextResponse.json(result);
}
