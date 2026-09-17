import { describe, expect, it } from "vitest";
import { willMissWindow } from "./prediction";

const windowEnd = new Date("2026-01-15T16:00:00.000Z");

describe("willMissWindow", () => {
  it("is false when now + travel + duration comfortably fits before windowEnd", () => {
    expect(
      willMissWindow({
        now: new Date("2026-01-15T13:00:00.000Z"),
        travelMinutes: 20,
        durationMinutes: 90,
        windowEnd,
        enRouteAt: null,
      }),
    ).toBe(false);
  });

  it("is true when now + travel + duration overshoots windowEnd and the worker hasn't gone en route", () => {
    expect(
      willMissWindow({
        now: new Date("2026-01-15T15:00:00.000Z"),
        travelMinutes: 30,
        durationMinutes: 90,
        windowEnd,
        enRouteAt: null,
      }),
    ).toBe(true);
  });

  it("is exactly on the boundary (not a miss) when the predicted finish equals windowEnd", () => {
    // now=15:30, +30min travel = 16:00, +0min duration = exactly windowEnd.
    expect(
      willMissWindow({
        now: new Date("2026-01-15T15:30:00.000Z"),
        travelMinutes: 30,
        durationMinutes: 0,
        windowEnd,
        enRouteAt: null,
      }),
    ).toBe(false);
  });

  it("ignores travel time once en route, only projecting the remaining duration", () => {
    const now = new Date("2026-01-15T15:50:00.000Z");
    // Without en route, 20min travel + 90min duration from 15:50 would badly overshoot 16:00.
    expect(
      willMissWindow({ now, travelMinutes: 20, durationMinutes: 90, windowEnd, enRouteAt: null }),
    ).toBe(true);
    // En route (travel sunk/irrelevant), only the 5-minute remaining duration matters and still fits.
    expect(
      willMissWindow({
        now,
        travelMinutes: 20,
        durationMinutes: 5,
        windowEnd,
        enRouteAt: new Date("2026-01-15T15:40:00.000Z"),
      }),
    ).toBe(false);
  });
});
