import { describe, expect, it } from "vitest";
import type { RawCalendarEvent } from "./parse";
import { mergeByOverlap } from "./merge";

function reservedEvent(overrides: Partial<RawCalendarEvent>): RawCalendarEvent {
  return {
    uid: "uid-default",
    start: new Date(Date.UTC(2026, 0, 15)),
    end: new Date(Date.UTC(2026, 0, 18)),
    summary: "Reserved",
    source: "airbnb",
    allDay: true,
    kind: "reserved",
    descriptionHash: null,
    ...overrides,
  };
}

describe("mergeByOverlap", () => {
  it("merges the same physical stay listed on two different channels into ONE booking (H1 fix)", () => {
    const airbnb = reservedEvent({ uid: "airbnb-1", source: "airbnb", start: new Date(Date.UTC(2026, 0, 15)), end: new Date(Date.UTC(2026, 0, 18)) });
    const gathern = reservedEvent({ uid: "gathern-1", source: "gathern", start: new Date(Date.UTC(2026, 0, 16)), end: new Date(Date.UTC(2026, 0, 18)) });

    const merged = mergeByOverlap([airbnb, gathern], "property-1");

    expect(merged).toHaveLength(1);
    const [booking] = merged;
    expect(booking?.propertyId).toBe("property-1");
    expect(booking?.sources.slice().sort()).toEqual(["airbnb", "gathern"]);
    expect(booking?.uids.slice().sort()).toEqual(["airbnb-1", "gathern-1"]);
    // Union of the interval: earliest start, latest end.
    expect(booking?.start.getTime()).toBe(Date.UTC(2026, 0, 15));
    expect(booking?.end.getTime()).toBe(Date.UTC(2026, 0, 18));
  });

  it("keeps back-to-back bookings separate: a checkout day equal to the next check-in day is not an overlap", () => {
    const first = reservedEvent({ uid: "a", start: new Date(Date.UTC(2026, 0, 10)), end: new Date(Date.UTC(2026, 0, 15)) });
    const second = reservedEvent({ uid: "b", start: new Date(Date.UTC(2026, 0, 15)), end: new Date(Date.UTC(2026, 0, 18)) });

    const merged = mergeByOverlap([first, second], "property-1");

    expect(merged).toHaveLength(2);
  });

  it("transitively merges a chain of overlapping events across three sources into one booking", () => {
    const a = reservedEvent({ uid: "a", source: "airbnb", start: new Date(Date.UTC(2026, 0, 1)), end: new Date(Date.UTC(2026, 0, 5)) });
    const b = reservedEvent({ uid: "b", source: "gathern", start: new Date(Date.UTC(2026, 0, 4)), end: new Date(Date.UTC(2026, 0, 8)) });
    const c = reservedEvent({ uid: "c", source: "manual", start: new Date(Date.UTC(2026, 0, 7)), end: new Date(Date.UTC(2026, 0, 10)) });
    // a and c don't directly overlap, but both overlap b -> single merged booking.

    const merged = mergeByOverlap([c, a, b], "property-1"); // unsorted input on purpose

    expect(merged).toHaveLength(1);
    const [booking] = merged;
    expect(booking?.start.getTime()).toBe(Date.UTC(2026, 0, 1));
    expect(booking?.end.getTime()).toBe(Date.UTC(2026, 0, 10));
    expect(booking?.sources.slice().sort()).toEqual(["airbnb", "gathern", "manual"]);
  });

  it("excludes blocked (pending) events entirely — only reserved bookings are merged", () => {
    const reserved = reservedEvent({ uid: "r1" });
    const blocked = reservedEvent({ uid: "b1", kind: "blocked", start: new Date(Date.UTC(2026, 1, 1)), end: new Date(Date.UTC(2026, 1, 3)) });

    const merged = mergeByOverlap([reserved, blocked], "property-1");

    expect(merged).toHaveLength(1);
    expect(merged.some((m) => m.uids.includes("b1"))).toBe(false);
  });

  it("keeps genuinely separate, non-overlapping stays as separate bookings", () => {
    const first = reservedEvent({ uid: "a", start: new Date(Date.UTC(2026, 0, 1)), end: new Date(Date.UTC(2026, 0, 3)) });
    const second = reservedEvent({ uid: "b", start: new Date(Date.UTC(2026, 0, 10)), end: new Date(Date.UTC(2026, 0, 12)) });

    const merged = mergeByOverlap([first, second], "property-1");

    expect(merged).toHaveLength(2);
  });
});
