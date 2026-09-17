import { describe, expect, it } from "vitest";
import { computeWindow, EXPECTED_EXECUTION_MINUTES_BY_UNIT_TYPE, type TurnoverProperty } from "./window";

const property1br: TurnoverProperty = { unitType: "1br", checkoutTime: "12:00", checkinTime: "16:00" };
const propertyStudio: TurnoverProperty = { unitType: "studio", checkoutTime: "22:00", checkinTime: "16:00" };

describe("computeWindow", () => {
  it("computes windowStart/windowEnd from checkout+checkin wall-clock times, and slack across a Friday", () => {
    // Checkout Thu 2026-01-15 12:00 Riyadh -> next check-in Fri 2026-01-16 16:00 Riyadh.
    const result = computeWindow({
      checkoutDate: new Date(Date.UTC(2026, 0, 15)),
      checkinTimeOfNext: { date: new Date(Date.UTC(2026, 0, 16)) },
      property: property1br,
    });

    expect(result.windowStart.toISOString()).toBe("2026-01-15T09:00:00.000Z");
    expect(result.windowEnd.toISOString()).toBe("2026-01-16T13:00:00.000Z");
    expect(result.expectedDurationMinutes).toBe(EXPECTED_EXECUTION_MINUTES_BY_UNIT_TYPE["1br"]);
    // Working minutes across that span (verified independently) is 1410; slack = 1410 - 75.
    expect(result.slackMinutes).toBe(1410 - 75);
  });

  it("defaults windowEnd to +24h, crossing midnight, when there is no next booking", () => {
    // Checkout Thu 2026-01-15 22:00 Riyadh, no next booking -> window is exactly 24h.
    const result = computeWindow({
      checkoutDate: new Date(Date.UTC(2026, 0, 15)),
      checkinTimeOfNext: null,
      property: propertyStudio,
    });

    expect(result.windowStart.toISOString()).toBe("2026-01-15T19:00:00.000Z");
    expect(result.windowEnd.toISOString()).toBe("2026-01-16T19:00:00.000Z");
    expect(result.windowEnd.getTime() - result.windowStart.getTime()).toBe(24 * 60 * 60 * 1000);
    expect(result.expectedDurationMinutes).toBe(EXPECTED_EXECUTION_MINUTES_BY_UNIT_TYPE.studio);
    // Working minutes across that midnight-crossing span (verified independently) is 1220.
    expect(result.slackMinutes).toBe(1220 - 60);
  });

  it("uses the next booking's explicit check-in time over the property default when given", () => {
    const result = computeWindow({
      checkoutDate: new Date(Date.UTC(2026, 0, 15)),
      checkinTimeOfNext: { date: new Date(Date.UTC(2026, 0, 15)), time: "14:00" },
      property: property1br,
    });
    expect(result.windowEnd.toISOString()).toBe("2026-01-15T11:00:00.000Z");
  });

  it("produces a shorter (possibly negative) slack for a larger unit's longer expected duration, same window", () => {
    const window1br = computeWindow({
      checkoutDate: new Date(Date.UTC(2026, 0, 18)), // a Sunday, no blackout overlap besides dhuhr
      checkinTimeOfNext: { date: new Date(Date.UTC(2026, 0, 18)), time: "15:00" },
      property: { ...property1br, checkoutTime: "12:00" },
    });
    const window3br = computeWindow({
      checkoutDate: new Date(Date.UTC(2026, 0, 18)),
      checkinTimeOfNext: { date: new Date(Date.UTC(2026, 0, 18)), time: "15:00" },
      property: { unitType: "3br", checkoutTime: "12:00", checkinTime: "16:00" },
    });
    expect(window3br.expectedDurationMinutes).toBeGreaterThan(window1br.expectedDurationMinutes);
    expect(window3br.slackMinutes).toBeLessThan(window1br.slackMinutes);
  });
});
