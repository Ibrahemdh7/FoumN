import { describe, expect, it } from "vitest";
import type { MergedBooking } from "./merge";
import { CONSECUTIVE_MISSING_SYNCS_BEFORE_CANCEL, reconcile, type ExistingBooking } from "./reconcile";

function existing(overrides: Partial<ExistingBooking>): ExistingBooking {
  return {
    id: "booking-1",
    propertyId: "property-1",
    start: new Date(Date.UTC(2026, 0, 15)),
    end: new Date(Date.UTC(2026, 0, 18)),
    sources: ["airbnb"],
    missingSyncs: 0,
    ...overrides,
  };
}

function fresh(overrides: Partial<MergedBooking>): MergedBooking {
  return {
    propertyId: "property-1",
    start: new Date(Date.UTC(2026, 0, 15)),
    end: new Date(Date.UTC(2026, 0, 18)),
    kind: "reserved",
    uids: ["airbnb-1"],
    sources: ["airbnb"],
    allDay: true,
    ...overrides,
  };
}

describe("reconcile", () => {
  it("puts an unmatched fresh booking in toCreate", () => {
    const result = reconcile([], [fresh({})]);
    expect(result.toCreate).toHaveLength(1);
    expect(result.toUpdate).toHaveLength(0);
    expect(result.toCancelCandidates).toHaveLength(0);
  });

  it("matches by overlap and updates when dates or sources changed", () => {
    const ex = existing({ end: new Date(Date.UTC(2026, 0, 17)) }); // was a 15-17 booking, feed now says 15-18
    const result = reconcile([ex], [fresh({ end: new Date(Date.UTC(2026, 0, 18)) })]);

    expect(result.toCreate).toHaveLength(0);
    expect(result.toUpdate).toHaveLength(1);
    const [update] = result.toUpdate;
    expect(update?.bookingId).toBe("booking-1");
    expect(update?.end.getTime()).toBe(Date.UTC(2026, 0, 18));
    expect(update?.missingSyncs).toBe(0);
  });

  it("does not emit an update when the matched booking is byte-for-byte unchanged and had no missing streak", () => {
    const ex = existing({});
    const result = reconcile([ex], [fresh({})]);
    expect(result.toUpdate).toHaveLength(0);
    expect(result.toCreate).toHaveLength(0);
    expect(result.toCancelCandidates).toHaveLength(0);
  });

  it("increments missingSyncs by 1 on the first sync a booking is absent, without cancelling", () => {
    const ex = existing({ missingSyncs: 0 });
    const result = reconcile([ex], []); // absent from this sync's feed
    expect(result.toCancelCandidates).toHaveLength(0);
    expect(result.stillMissing).toEqual([{ bookingId: "booking-1", missingSyncs: 1 }]);
  });

  it("still does not cancel on the second consecutive absent sync", () => {
    const ex = existing({ missingSyncs: 1 }); // already missed once
    const result = reconcile([ex], []);
    expect(result.toCancelCandidates).toHaveLength(0);
    expect(result.stillMissing).toEqual([{ bookingId: "booking-1", missingSyncs: 2 }]);
  });

  it("becomes a cancel candidate exactly on the 3rd consecutive absent sync", () => {
    const ex = existing({ missingSyncs: 2 }); // already missed twice
    const result = reconcile([ex], []);
    expect(result.stillMissing).toHaveLength(0);
    expect(result.toCancelCandidates).toEqual([ex]);
    expect(CONSECUTIVE_MISSING_SYNCS_BEFORE_CANCEL).toBe(3);
  });

  it("clears an in-progress missing streak the moment the booking reappears in the feed", () => {
    const ex = existing({ missingSyncs: 2 }); // one more miss would cancel it
    const result = reconcile([ex], [fresh({})]); // but it's back
    expect(result.toCancelCandidates).toHaveLength(0);
    expect(result.stillMissing).toHaveLength(0);
    expect(result.toUpdate).toEqual([
      { bookingId: "booking-1", start: ex.start, end: ex.end, sources: ex.sources, missingSyncs: 0 },
    ]);
  });

  it("matches an extended/shortened booking by overlap rather than exact dates before ever cancelling it", () => {
    const ex = existing({ start: new Date(Date.UTC(2026, 0, 15)), end: new Date(Date.UTC(2026, 0, 18)), missingSyncs: 0 });
    // Guest extended their stay by two nights.
    const extended = fresh({ start: new Date(Date.UTC(2026, 0, 15)), end: new Date(Date.UTC(2026, 0, 20)) });
    const result = reconcile([ex], [extended]);

    expect(result.toCancelCandidates).toHaveLength(0);
    expect(result.toUpdate).toHaveLength(1);
    expect(result.toUpdate[0]?.end.getTime()).toBe(Date.UTC(2026, 0, 20));
  });

  it("handles multiple properties' bookings independently in one call", () => {
    const untouched = existing({ id: "keep-me", missingSyncs: 0 });
    const goingMissing = existing({ id: "vanish-me", start: new Date(Date.UTC(2026, 2, 1)), end: new Date(Date.UTC(2026, 2, 3)), missingSyncs: 2 });
    const result = reconcile([untouched, goingMissing], [fresh({})]);

    expect(result.toUpdate).toHaveLength(0); // untouched booking unchanged, no missing streak to clear
    expect(result.toCancelCandidates).toEqual([goingMissing]);
  });
});
