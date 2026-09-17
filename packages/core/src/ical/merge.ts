/**
 * Channel Sync — cross-source overlap merge.
 *
 * This is the H1 defect fix: the same physical stay can appear as a
 * separate `RawCalendarEvent` on each connected channel (a host who
 * lists the same unit on Gathern and Airbnb, or blocks one calendar to
 * avoid double-booking the other) — that must become exactly ONE
 * turnover, not two. Spec: "الحجز نفسه في تقويم جاذر إن وAirbnb يُدمج
 * بتداخل التواريخ على مستوى الوحدة في حجز واحد بمصدرين؛ مهمة واحدة."
 */
import type { BookingSource, EventKind } from "../types";
import type { RawCalendarEvent } from "./parse";

export interface MergedBooking {
  propertyId: string;
  start: Date;
  end: Date;
  kind: Extract<EventKind, "reserved">;
  /** All source VEVENT UIDs folded into this booking (1 if a single source, 2+ if merged). */
  uids: string[];
  sources: BookingSource[];
  allDay: boolean;
}

/**
 * Merge date-overlapping `reserved` events for one property into single
 * bookings, unioning their `sources`/`uids`. Pure function: only
 * `events` decides the result, `propertyId` is stamped onto the output.
 *
 * - Only `kind === "reserved"` events participate — pending `blocked`
 *   events are a host-confirmation concern (see `reconcile.ts`'s
 *   caller), not a turnover-generating booking.
 * - Overlap is a strict half-open interval test (`start < otherEnd`):
 *   a checkout day that equals the next booking's checkin day is
 *   back-to-back, NOT an overlap, and must stay two separate bookings.
 * - Transitive: A overlapping B overlapping C (but not A) still merges
 *   into one booking, via a start-sorted sweep.
 */
export function mergeByOverlap(events: RawCalendarEvent[], propertyId: string): MergedBooking[] {
  const reserved = events
    .filter((e) => e.kind === "reserved")
    .slice()
    .sort((a, b) => a.start.getTime() - b.start.getTime());

  const merged: MergedBooking[] = [];
  for (const event of reserved) {
    const last = merged.at(-1);
    if (last && event.start.getTime() < last.end.getTime()) {
      if (event.end.getTime() > last.end.getTime()) last.end = event.end;
      if (!last.uids.includes(event.uid)) last.uids.push(event.uid);
      if (!last.sources.includes(event.source)) last.sources.push(event.source);
      last.allDay = last.allDay && event.allDay;
    } else {
      merged.push({
        propertyId,
        start: event.start,
        end: event.end,
        kind: "reserved",
        uids: [event.uid],
        sources: [event.source],
        allDay: event.allDay,
      });
    }
  }
  return merged;
}
