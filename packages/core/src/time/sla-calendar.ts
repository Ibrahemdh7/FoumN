/**
 * SLA calendar — the "blackout" windows that Dispatch and the Turnover
 * Engine must route around: Friday, prayer times, and the Ramadan
 * schedule shift.
 *
 * Spec ("النافذة الزمنية ومهل الخدمة" / "07 · System Design"):
 *   "تقويم SLA يستثني 11:30–13:30 يوم الجمعة وأوقات الصلاة، ويبدّل
 *    الأوقات الافتراضية في رمضان"
 *   ("The SLA calendar excludes Friday 11:30–13:30 and prayer times, and
 *    shifts the default [checkout/checkin] times during Ramadan.")
 */
import { addDays, isFriday } from "date-fns";
import { atRiyadh, parseHhMm, riyadhDateKey, RIYADH_TIME_ZONE } from "./riyadh";
import { TZDate } from "@date-fns/tz";

export interface BlackoutInterval {
  /** English key, stable across days: "friday_prayer_break" | "fajr" | "dhuhr" | "asr" | "maghrib" | "isha". */
  key: string;
  start: Date;
  end: Date;
}

interface WallClockWindow {
  key: string;
  startHhMm: string;
  endHhMm: string;
}

/** Every Friday, the whole congregational-prayer + lunch break. */
const FRIDAY_BREAK: WallClockWindow = { key: "friday_prayer_break", startHhMm: "11:30", endHhMm: "13:30" };

/**
 * TODO(M2): these are fixed clock-time approximations for Al Madinah, NOT
 * a real prayer-times calculation — actual prayer times shift by a few
 * minutes daily with the solar calendar. Replace with a proper
 * prayer-times library (e.g. `adhan`) keyed by date + city before this
 * feeds a real dispatch deadline. Each window already includes a
 * buffer before/after the estimated adhan so workers aren't dispatched
 * mid-prayer.
 */
const DAILY_PRAYER_WINDOWS: WallClockWindow[] = [
  { key: "fajr", startHhMm: "04:30", endHhMm: "04:55" },
  { key: "dhuhr", startHhMm: "12:00", endHhMm: "12:25" },
  { key: "asr", startHhMm: "15:15", endHhMm: "15:40" },
  { key: "maghrib", startHhMm: "17:45", endHhMm: "18:10" },
  { key: "isha", startHhMm: "19:15", endHhMm: "19:40" },
];

/**
 * TODO(M2): confirmed Umm al-Qura Ramadan start/end dates should replace
 * this illustrative single entry once the operations team locks the
 * launch calendar (the Hijri calendar is lunar; these dates move ~11
 * days earlier every Gregorian year and are only reliably known a few
 * months ahead).
 */
const KNOWN_RAMADAN_RANGES: ReadonlyArray<{ start: string; end: string }> = [
  // 1447H, approximate.
  { start: "2026-02-18", end: "2026-03-19" },
];

/**
 * Default checkout/checkin times used when a Ramadan shift applies and
 * the host has not set an explicit override. Spec only says defaults
 * shift in Ramadan, not by how much — TODO(M2/W0): confirm with host
 * interviews (guests typically check out later, after suhoor/fajr).
 */
export const RAMADAN_DEFAULT_TIMES = { checkoutTime: "13:00", checkinTime: "17:00" } as const;
export const STANDARD_DEFAULT_TIMES = { checkoutTime: "12:00", checkinTime: "16:00" } as const;

export function isRamadan(instant: Date): boolean {
  const key = riyadhDateKey(instant);
  return KNOWN_RAMADAN_RANGES.some((range) => key >= range.start && key <= range.end);
}

function wallClockToInstant(riyadhMidnight: TZDate, window: WallClockWindow): BlackoutInterval {
  const start = parseHhMm(window.startHhMm);
  const end = parseHhMm(window.endHhMm);
  const startInstant = new TZDate(
    riyadhMidnight.getFullYear(),
    riyadhMidnight.getMonth(),
    riyadhMidnight.getDate(),
    start.hours,
    start.minutes,
    0,
    0,
    RIYADH_TIME_ZONE,
  );
  const endInstant = new TZDate(
    riyadhMidnight.getFullYear(),
    riyadhMidnight.getMonth(),
    riyadhMidnight.getDate(),
    end.hours,
    end.minutes,
    0,
    0,
    RIYADH_TIME_ZONE,
  );
  return { key: window.key, start: new Date(startInstant.getTime()), end: new Date(endInstant.getTime()) };
}

/** All blackout intervals for the single Riyadh calendar day containing `instant`. */
function blackoutIntervalsForDay(instant: Date): BlackoutInterval[] {
  const riyadhMidnight = atRiyadh(instant);
  riyadhMidnight.setHours(0, 0, 0, 0);
  const windows = [...DAILY_PRAYER_WINDOWS];
  if (isFriday(riyadhMidnight)) windows.push(FRIDAY_BREAK);
  return mergeIntervals(windows.map((w) => wallClockToInstant(riyadhMidnight, w)));
}

function mergeIntervals(intervals: BlackoutInterval[]): BlackoutInterval[] {
  const sorted = [...intervals].sort((a, b) => a.start.getTime() - b.start.getTime());
  const merged: BlackoutInterval[] = [];
  for (const iv of sorted) {
    const last = merged.at(-1);
    if (last && iv.start.getTime() <= last.end.getTime()) {
      if (iv.end.getTime() > last.end.getTime()) last.end = iv.end;
    } else {
      merged.push({ ...iv });
    }
  }
  return merged;
}

/** All blackout intervals that intersect `[from, to)`, across as many Riyadh calendar days as needed. */
export function blackoutIntervalsBetween(from: Date, to: Date): BlackoutInterval[] {
  if (to.getTime() <= from.getTime()) return [];
  const intervals: BlackoutInterval[] = [];
  let cursor = atRiyadh(from);
  cursor.setHours(0, 0, 0, 0);
  const endMarker = atRiyadh(to).getTime();
  // Bounded: one iteration per calendar day spanned, no unbounded loop.
  while (cursor.getTime() < endMarker + 24 * 60 * 60 * 1000) {
    for (const iv of blackoutIntervalsForDay(cursor)) {
      if (iv.end.getTime() > from.getTime() && iv.start.getTime() < to.getTime()) {
        intervals.push(iv);
      }
    }
    cursor = addDays(cursor, 1);
  }
  return mergeIntervals(intervals);
}

/** Is `instant` inside a Friday-break or prayer-time blackout window? */
export function isBlackout(instant: Date): boolean {
  return blackoutIntervalsForDay(instant).some(
    (iv) => instant.getTime() >= iv.start.getTime() && instant.getTime() < iv.end.getTime(),
  );
}

/**
 * The next instant at or after `instant` that is not inside a blackout
 * window. Returns `instant` unchanged if it isn't currently blacked out.
 */
export function nextAvailable(instant: Date): Date {
  let cursor = instant;
  // At most a handful of same-day windows can ever cover `cursor`
  // consecutively (there are only 6 windows/day, none touching), so this
  // always terminates in a small, bounded number of steps.
  for (let guard = 0; guard < DAILY_PRAYER_WINDOWS.length + 2; guard += 1) {
    const hit = blackoutIntervalsForDay(cursor).find(
      (iv) => cursor.getTime() >= iv.start.getTime() && cursor.getTime() < iv.end.getTime(),
    );
    if (!hit) return cursor;
    cursor = hit.end;
  }
  return cursor;
}

/**
 * Minutes of *working* (non-blackout) time between two instants.
 * `workingMinutesBetween(a, b) = (b - a) in minutes, minus blacked-out minutes`.
 * Used to derive `slack_minutes` from a turnover window.
 */
export function workingMinutesBetween(a: Date, b: Date): number {
  if (b.getTime() <= a.getTime()) return 0;
  const totalMs = b.getTime() - a.getTime();
  let blockedMs = 0;
  for (const iv of blackoutIntervalsBetween(a, b)) {
    const start = Math.max(iv.start.getTime(), a.getTime());
    const end = Math.min(iv.end.getTime(), b.getTime());
    if (end > start) blockedMs += end - start;
  }
  return Math.round((totalMs - blockedMs) / 60_000);
}
