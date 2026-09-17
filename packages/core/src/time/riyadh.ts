/**
 * Asia/Riyadh time helpers. Per CONTRACT.md, ALL business-window math
 * (turnover windows, SLA/blackout calendar, dispatch deadlines) must go
 * through this module — never construct a wall-clock instant by hand
 * elsewhere in `@foumn/core`.
 *
 * Built on `@date-fns/tz`'s `TZDate`, which subclasses `Date` but makes
 * every getter/setter (getHours, getDay, ...) reflect the target IANA
 * zone instead of the host machine's zone. `TZDate#getTime()` still
 * returns the true UTC epoch millisecond, so a `TZDate` can be passed
 * anywhere a plain `Date` (and therefore a real instant) is expected —
 * including to `date-fns` functions, which then become timezone-correct
 * for free.
 */
import { TZDate } from "@date-fns/tz";

export const RIYADH_TIME_ZONE = "Asia/Riyadh";

/**
 * Wrap any instant (Date, ISO string, or epoch ms) as a `TZDate` anchored
 * to Asia/Riyadh. Same instant, Riyadh-local field access.
 */
export function atRiyadh(date: Date | string | number): TZDate {
  // TZDate's overloads do not accept the union directly; normalise to epoch ms
  // first so a Date, an ISO string and a number all take the same path.
  const epochMs = typeof date === "number" ? date : new Date(date).getTime();
  return new TZDate(epochMs, RIYADH_TIME_ZONE);
}

/** Read back the real UTC instant of any `Date`/`TZDate` as a plain `Date`. */
export function toUtc(date: Date): Date {
  return new Date(date.getTime());
}

/** Alias of {@link atRiyadh} for call sites that read as "a UTC instant, viewed from Riyadh". */
export function fromUtc(date: Date): TZDate {
  return atRiyadh(date);
}

/**
 * Parse a "HH:mm" wall-clock string (e.g. a property's `checkout_time`).
 * Throws on malformed input rather than silently defaulting — a bad
 * config value should fail loudly, not produce a wrong window.
 */
export function parseHhMm(timeOfDay: string): { hours: number; minutes: number } {
  const match = /^(\d{1,2}):(\d{2})$/.exec(timeOfDay.trim());
  if (!match) {
    throw new Error(`Invalid "HH:mm" time of day: ${JSON.stringify(timeOfDay)}`);
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    throw new Error(`Invalid "HH:mm" time of day: ${JSON.stringify(timeOfDay)}`);
  }
  return { hours, minutes };
}

/**
 * Combine a calendar date with a Riyadh wall-clock "HH:mm" time of day,
 * returning the resulting UTC instant.
 *
 * `dateOnly` is treated as a *calendar day marker*, not an instant: its
 * year/month/day are read with the UTC getters (`getUTCFullYear` etc.),
 * matching how `src/ical/parse.ts` encodes date-only (`VALUE=DATE`)
 * VEVENTs (`Date.UTC(year, month - 1, day)`, never a host-timezone
 * `Date`). A plain "YYYY-MM-DD" string is accepted too.
 *
 * This is how iCal check-out/check-in *dates* (no time-of-day in the
 * feed) become real instants: combined with the property's configured
 * `checkout_time` / `checkin_time`.
 */
export function combineDateAndTime(dateOnly: Date | string, timeOfDay: string): Date {
  const { hours, minutes } = parseHhMm(timeOfDay);
  let year: number;
  let monthIndex: number;
  let day: number;
  if (typeof dateOnly === "string") {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateOnly.trim());
    if (!match) {
      throw new Error(`Invalid "YYYY-MM-DD" date: ${JSON.stringify(dateOnly)}`);
    }
    year = Number(match[1]);
    monthIndex = Number(match[2]) - 1;
    day = Number(match[3]);
  } else {
    year = dateOnly.getUTCFullYear();
    monthIndex = dateOnly.getUTCMonth();
    day = dateOnly.getUTCDate();
  }
  const local = new TZDate(year, monthIndex, day, hours, minutes, 0, 0, RIYADH_TIME_ZONE);
  return toUtc(local);
}

/** Riyadh calendar-day key ("YYYY-MM-DD") for an instant — stable, sortable, dedupe-friendly. */
export function riyadhDateKey(instant: Date): string {
  const r = atRiyadh(instant);
  const y = String(r.getFullYear()).padStart(4, "0");
  const m = String(r.getMonth() + 1).padStart(2, "0");
  const d = String(r.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
