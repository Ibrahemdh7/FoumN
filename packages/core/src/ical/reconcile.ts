/**
 * Channel Sync — reconcile freshly-merged feed bookings against what's
 * already persisted, without ever deleting on a single blip.
 *
 * Spec: "الحجز الذي يختفي لا يُلغى إلا بعد غيابه في 3 مزامنات ناجحة
 * متتالية، والحجز المعدّل يُطابَق بالتداخل قبل أي إلغاء." (A booking
 * missing from the feed is only cancelled after being absent across 3
 * consecutive *successful* syncs; a modified booking is matched by date
 * overlap before any cancellation.)
 */
import type { BookingSource } from "../types";
import type { MergedBooking } from "./merge";

export const CONSECUTIVE_MISSING_SYNCS_BEFORE_CANCEL = 3;

/** The persisted shape reconcile needs — deliberately minimal, not the full DB row. */
export interface ExistingBooking {
  id: string;
  propertyId: string;
  start: Date;
  end: Date;
  sources: BookingSource[];
  /** Consecutive successful syncs in a row where this booking was absent from the feed. */
  missingSyncs: number;
}

export interface ReconcileUpdate {
  bookingId: string;
  start: Date;
  end: Date;
  sources: BookingSource[];
  /** Always 0: an update only fires for a booking matched in this sync, so its absence streak resets. */
  missingSyncs: 0;
}

export interface ReconcileMissing {
  bookingId: string;
  /** Incremented absence streak, still below {@link CONSECUTIVE_MISSING_SYNCS_BEFORE_CANCEL}. */
  missingSyncs: number;
}

export interface ReconcileResult {
  /** Fresh bookings with no matching existing row — create a new `bookings` row (and downstream turnover task) for each. */
  toCreate: MergedBooking[];
  /** Existing bookings matched to a fresh booking whose dates/sources changed, or that had a pending absence streak to clear. */
  toUpdate: ReconcileUpdate[];
  /** Existing bookings that just crossed the 3-consecutive-miss threshold — safe to cancel now. */
  toCancelCandidates: ExistingBooking[];
  /** Existing bookings missing this sync but not yet at the threshold — persist the incremented counter only, do NOT cancel. */
  stillMissing: ReconcileMissing[];
}

function overlaps(a: { start: Date; end: Date }, b: { start: Date; end: Date }): boolean {
  return a.start.getTime() < b.end.getTime() && b.start.getTime() < a.end.getTime();
}

function sameSources(a: readonly BookingSource[], b: readonly BookingSource[]): boolean {
  return a.length === b.length && b.every((s) => a.includes(s));
}

/**
 * `existingBookings` should be every currently-active (non-cancelled)
 * booking for the property being synced; `freshEvents` is this sync's
 * merged, `reserved`-only bookings for that same property (i.e. the
 * output of `mergeByOverlap`).
 */
export function reconcile(
  existingBookings: ExistingBooking[],
  freshEvents: MergedBooking[],
): ReconcileResult {
  const toCreate: MergedBooking[] = [];
  const toUpdate: ReconcileUpdate[] = [];
  const toCancelCandidates: ExistingBooking[] = [];
  const stillMissing: ReconcileMissing[] = [];
  const matchedExistingIds = new Set<string>();

  for (const fresh of freshEvents) {
    const match = existingBookings.find((ex) => !matchedExistingIds.has(ex.id) && overlaps(ex, fresh));
    if (!match) {
      toCreate.push(fresh);
      continue;
    }
    matchedExistingIds.add(match.id);
    const datesChanged = match.start.getTime() !== fresh.start.getTime() || match.end.getTime() !== fresh.end.getTime();
    const sourcesChanged = !sameSources(match.sources, fresh.sources);
    if (datesChanged || sourcesChanged || match.missingSyncs > 0) {
      toUpdate.push({ bookingId: match.id, start: fresh.start, end: fresh.end, sources: fresh.sources, missingSyncs: 0 });
    }
  }

  for (const existing of existingBookings) {
    if (matchedExistingIds.has(existing.id)) continue;
    const nextMissingSyncs = existing.missingSyncs + 1;
    if (nextMissingSyncs >= CONSECUTIVE_MISSING_SYNCS_BEFORE_CANCEL) {
      toCancelCandidates.push(existing);
    } else {
      stillMissing.push({ bookingId: existing.id, missingSyncs: nextMissingSyncs });
    }
  }

  return { toCreate, toUpdate, toCancelCandidates, stillMissing };
}
