/**
 * Turnover Engine — window + slack computation.
 *
 * Spec: "لكل حجز مؤكد تحسب النافذة من تاريخ المغادرة + وقت مغادرة الوحدة
 * إلى القدوم التالي + وقته (أو +24 ساعة)، وتحسب slack_minutes = النافذة
 * − مدة التنفيذ المتوقعة" (for every confirmed booking, compute the
 * window from the checkout date + the unit's checkout time to the next
 * arrival + its time (or +24h with no next booking), and
 * slack_minutes = window − expected execution duration).
 */
import { combineDateAndTime } from "../time/riyadh";
import { workingMinutesBetween } from "../time/sla-calendar";
import type { UnitType } from "../types";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Expected two-worker execution duration by unit type, in minutes.
 * Spec: "الدوران بعامل واحد 45–75 دقيقة للاستوديو والغرفة، وبعاملين ~60
 * دقيقة لغرفتين" and the timeline example "عاملان × 90–120 دقيقة".
 * TODO(W0): placeholder midpoints — confirm per unit type against real
 * partner timing once the pilot partners are interviewed.
 */
export const EXPECTED_EXECUTION_MINUTES_BY_UNIT_TYPE: Record<UnitType, number> = {
  studio: 60,
  "1br": 75,
  "2br": 100,
  "3br": 120,
};

export interface TurnoverProperty {
  unitType: UnitType;
  /** Riyadh wall-clock "HH:mm" the unit is vacated by the departing guest. */
  checkoutTime: string;
  /** Riyadh wall-clock "HH:mm" default check-in time, used when no next booking supplies one. */
  checkinTime: string;
}

export interface ComputeWindowInput {
  /** Calendar day the departing guest checks out (a calendar-day marker, see `RawCalendarEvent.start`). */
  checkoutDate: Date;
  /**
   * The next confirmed booking's check-in, or `null` when there is none
   * scheduled yet. `time` overrides `property.checkinTime` when the next
   * booking has an explicit check-in time (rare — feeds are date-only).
   */
  checkinTimeOfNext: { date: Date; time?: string } | null;
  property: TurnoverProperty;
}

export interface TurnoverWindow {
  windowStart: Date;
  windowEnd: Date;
  expectedDurationMinutes: number;
  /** Working (non-blackout) minutes in the window, minus the expected execution duration. Can go negative. */
  slackMinutes: number;
}

export function computeWindow(input: ComputeWindowInput): TurnoverWindow {
  const windowStart = combineDateAndTime(input.checkoutDate, input.property.checkoutTime);
  const windowEnd = input.checkinTimeOfNext
    ? combineDateAndTime(input.checkinTimeOfNext.date, input.checkinTimeOfNext.time ?? input.property.checkinTime)
    : new Date(windowStart.getTime() + ONE_DAY_MS);

  const expectedDurationMinutes = EXPECTED_EXECUTION_MINUTES_BY_UNIT_TYPE[input.property.unitType];
  const availableMinutes = workingMinutesBetween(windowStart, windowEnd);

  return {
    windowStart,
    windowEnd,
    expectedDurationMinutes,
    slackMinutes: availableMinutes - expectedDurationMinutes,
  };
}
