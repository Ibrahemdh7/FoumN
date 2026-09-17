import { describe, expect, it } from "vitest";
import { atRiyadh, combineDateAndTime, fromUtc, parseHhMm, riyadhDateKey, toUtc } from "./riyadh";

describe("parseHhMm", () => {
  it("parses a valid HH:mm", () => {
    expect(parseHhMm("09:05")).toEqual({ hours: 9, minutes: 5 });
    expect(parseHhMm("23:59")).toEqual({ hours: 23, minutes: 59 });
  });

  it("rejects malformed or out-of-range input", () => {
    expect(() => parseHhMm("24:00")).toThrow();
    expect(() => parseHhMm("12:60")).toThrow();
    expect(() => parseHhMm("noon")).toThrow();
    expect(() => parseHhMm("9:5")).toThrow(); // minutes must be 2 digits
  });
});

describe("combineDateAndTime", () => {
  it("combines a UTC-midnight calendar-day marker with a Riyadh wall-clock time (Riyadh = UTC+3)", () => {
    const checkoutDay = new Date(Date.UTC(2026, 0, 15)); // a calendar-day marker, as parse.ts produces for all-day VEVENTs
    const instant = combineDateAndTime(checkoutDay, "12:00");
    expect(instant.toISOString()).toBe("2026-01-15T09:00:00.000Z");
  });

  it("accepts a plain YYYY-MM-DD string", () => {
    const instant = combineDateAndTime("2026-01-15", "16:00");
    expect(instant.toISOString()).toBe("2026-01-15T13:00:00.000Z");
  });

  it("throws on a malformed time of day", () => {
    expect(() => combineDateAndTime("2026-01-15", "not-a-time")).toThrow();
  });

  it("throws on a malformed date string", () => {
    expect(() => combineDateAndTime("15/01/2026", "12:00")).toThrow();
  });
});

describe("atRiyadh / toUtc / fromUtc", () => {
  it("reads Riyadh-local fields off a UTC instant", () => {
    const r = atRiyadh(new Date("2026-01-15T09:00:00.000Z"));
    expect(r.getHours()).toBe(12);
    expect(r.getMinutes()).toBe(0);
  });

  it("round-trips through toUtc/fromUtc without losing the instant", () => {
    const original = new Date("2026-06-01T21:47:33.123Z");
    const roundTripped = toUtc(fromUtc(original));
    expect(roundTripped.getTime()).toBe(original.getTime());
  });
});

describe("riyadhDateKey", () => {
  it("crosses the UTC day boundary correctly (Riyadh is 3 hours ahead)", () => {
    // 21:30 UTC on Jan 15 is already 00:30 the next day in Riyadh.
    expect(riyadhDateKey(new Date("2026-01-15T21:30:00.000Z"))).toBe("2026-01-16");
    expect(riyadhDateKey(new Date("2026-01-15T20:00:00.000Z"))).toBe("2026-01-15");
  });
});
