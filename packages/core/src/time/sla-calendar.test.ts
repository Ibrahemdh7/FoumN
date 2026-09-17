import { describe, expect, it } from "vitest";
import { isBlackout, isRamadan, nextAvailable, workingMinutesBetween } from "./sla-calendar";

// Fixture: 2026-01-16 is a Friday in Asia/Riyadh; 2026-01-15 is the preceding Thursday.
// (Riyadh has no DST, fixed UTC+3, verified independently against Intl.DateTimeFormat.)

describe("isBlackout", () => {
  it("is true inside the Friday 11:30-13:30 Riyadh break", () => {
    expect(isBlackout(new Date("2026-01-16T09:00:00.000Z"))).toBe(true); // Fri 12:00 Riyadh
  });

  it("is true inside a prayer window even on a non-Friday", () => {
    expect(isBlackout(new Date("2026-01-15T09:00:00.000Z"))).toBe(true); // Thu 12:00 Riyadh, dhuhr
  });

  it("is false just before dhuhr on a non-Friday", () => {
    expect(isBlackout(new Date("2026-01-15T08:00:00.000Z"))).toBe(false); // Thu 11:00 Riyadh
  });

  it("is false right after the Friday break ends", () => {
    expect(isBlackout(new Date("2026-01-16T10:30:00.000Z"))).toBe(false); // Fri 13:30 Riyadh, exclusive end
  });
});

describe("nextAvailable", () => {
  it("returns the instant unchanged when it isn't blacked out", () => {
    const clear = new Date("2026-01-15T08:00:00.000Z");
    expect(nextAvailable(clear).getTime()).toBe(clear.getTime());
  });

  it("jumps to the end of the Friday break (which absorbs dhuhr) when inside it", () => {
    const insideBreak = new Date("2026-01-16T09:00:00.000Z"); // Fri 12:00 Riyadh
    expect(nextAvailable(insideBreak).toISOString()).toBe("2026-01-16T10:30:00.000Z"); // Fri 13:30 Riyadh
  });

  it("jumps to the end of an isolated prayer window", () => {
    const insideAsr = new Date("2026-01-15T12:20:00.000Z"); // Thu 15:20 Riyadh, inside asr 15:15-15:40
    expect(nextAvailable(insideAsr).toISOString()).toBe("2026-01-15T12:40:00.000Z"); // Thu 15:40 Riyadh
  });
});

describe("workingMinutesBetween", () => {
  it("returns 0 for a non-positive span", () => {
    const a = new Date("2026-01-15T09:00:00.000Z");
    expect(workingMinutesBetween(a, a)).toBe(0);
    expect(workingMinutesBetween(a, new Date(a.getTime() - 1000))).toBe(0);
  });

  it("subtracts every blackout minute across a span that crosses a Friday", () => {
    // Thu 2026-01-15 09:00 Riyadh -> Fri 2026-01-16 16:00 Riyadh.
    // 1800 raw minutes; blacked-out: Thu dhuhr/asr/maghrib/isha (4x25) +
    // Fri fajr (25) + Fri break 11:30-13:30 absorbing dhuhr (120) = 245.
    const from = new Date("2026-01-15T06:00:00.000Z");
    const to = new Date("2026-01-16T12:00:00.000Z");
    expect(workingMinutesBetween(from, to)).toBe(1555);
  });

  it("counts a same-day span with a single fully-contained prayer window", () => {
    // Sun 2026-01-18 12:00-15:00 Riyadh: 180 raw minutes, minus dhuhr's 25.
    const from = new Date("2026-01-18T09:00:00.000Z");
    const to = new Date("2026-01-18T12:00:00.000Z");
    expect(workingMinutesBetween(from, to)).toBe(155);
  });
});

describe("isRamadan", () => {
  it("is true inside the known 1447H range", () => {
    expect(isRamadan(new Date("2026-03-01T09:00:00.000Z"))).toBe(true);
  });

  it("is false outside it", () => {
    expect(isRamadan(new Date("2026-01-15T09:00:00.000Z"))).toBe(false);
  });
});
