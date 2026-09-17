import { describe, expect, it } from "vitest";
import { formatCountdown } from "./CountdownTimer";

describe("formatCountdown()", () => {
  it("formats minutes and seconds as mm:ss", () => {
    const now = new Date("2026-09-17T12:00:00Z");
    const expiresAt = new Date("2026-09-17T12:03:07Z"); // 3m07s ahead
    expect(formatCountdown(expiresAt, now).display).toBe("03:07");
  });

  it("pads single-digit minutes and seconds", () => {
    const now = 0;
    const expiresAt = 65_000; // 1m05s
    const parts = formatCountdown(expiresAt, now);
    expect(parts.minutes).toBe(1);
    expect(parts.seconds).toBe(5);
    expect(parts.display).toBe("01:05");
  });

  it("floors partial seconds instead of rounding", () => {
    const parts = formatCountdown(1_999, 0); // 1.999s -> 1s
    expect(parts.totalSeconds).toBe(1);
    expect(parts.display).toBe("00:01");
  });

  it("reports expired once now reaches expiresAt", () => {
    const parts = formatCountdown(1000, 1000);
    expect(parts.expired).toBe(true);
    expect(parts.display).toBe("انتهى العرض");
  });

  it("clamps negative remaining time to zero, never a negative countdown", () => {
    const parts = formatCountdown(1000, 5000); // now is after expiry
    expect(parts.totalSeconds).toBe(0);
    expect(parts.expired).toBe(true);
  });

  it("accepts ISO strings as well as Date/number", () => {
    const parts = formatCountdown("2026-01-01T00:01:00.000Z", "2026-01-01T00:00:00.000Z");
    expect(parts.display).toBe("01:00");
  });
});
