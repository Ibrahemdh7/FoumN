import { NextResponse } from "next/server";
import { isAuthorizedCronRequest } from "@/lib/api/cron-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface SyncIcalResult {
  connectionsChecked: number;
  bookingsUpserted: number;
  failures: number;
}

/**
 * jobs/sync-ical — spec §07 "Channel Sync": fetches every active
 * `channel_connections` row's iCal feed, parses VEVENTs with
 * `@foumn/core`'s ical parser, merges overlapping events per unit, and
 * upserts `bookings` (3-consecutive-failures-before-cancel rule lives in
 * that merge/reconcile logic, not here). Coolify's schedule calls this
 * every 15 minutes; the host's "حدّث الآن" button (host UI, M2) hits the
 * same route.
 *
 * TODO(M1): replace the stub body with:
 *   1. `withOps("cron:sync-ical", tx => tx.select().from(channelConnections).where(eq(active, 1)))`
 *   2. per connection: `fetch(icalUrl)` with an explicit timeout, `parseIcal` (@foumn/core/ical/parse)
 *   3. `mergeOverlapping` + `reconcile` (@foumn/core/ical/merge, /reconcile) against existing bookings
 *   4. upsert `bookings`, bump `last_synced_at` / `consecutive_failures`
 * All within a request-scoped timeout (see FOUMN-SPEC.txt: "بمهلة صريحة").
 */
export async function POST(request: Request): Promise<NextResponse<SyncIcalResult | { error: string }>> {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // TODO(M1): real sync — see doc comment above.
  const result: SyncIcalResult = { connectionsChecked: 0, bookingsUpserted: 0, failures: 0 };
  return NextResponse.json(result);
}
