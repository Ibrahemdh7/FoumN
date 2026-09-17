/**
 * Channel Sync — iCal feed parsing.
 *
 * Spec ("Channel Sync jobs/sync-ical"): fetch each active connection's
 * iCal feed, parse VEVENTs (whole-day events, no times), classify each
 * as a reservation ("Reserved") or a pending block ("Not available")
 * that needs host confirmation, per source-specific SUMMARY text.
 *
 * PDPL / data minimization: "لا بيانات ضيوف؛ وصف iCal يُخزَّن hash" — no
 * guest data is kept. We hash DESCRIPTION with SHA-256 and never persist
 * the plaintext (Airbnb's DESCRIPTION carries a reservation URL and the
 * guest's last 4 phone digits).
 */
import { createHash } from "node:crypto";
import ICAL from "ical.js";
import type { BookingSource, EventKind } from "../types";

export interface RawCalendarEvent {
  uid: string;
  /**
   * For an all-day (`allDay: true`) VEVENT, this is a *calendar-day
   * marker* at UTC midnight (`Date.UTC(year, month - 1, day)`), NOT a
   * real instant — read it back with `getUTCFullYear/Month/Date`, e.g.
   * via `combineDateAndTime` in `../time/riyadh`. For a timed VEVENT it
   * is a real instant.
   */
  start: Date;
  end: Date;
  summary: string;
  source: BookingSource;
  allDay: boolean;
  kind: EventKind;
  /** SHA-256 hex digest of DESCRIPTION, or null if the VEVENT had none. Never the plaintext. */
  descriptionHash: string | null;
}

interface SourceClassifierRule {
  source: BookingSource;
  /** SUMMARY patterns that mark the event as a pending block, not a confirmed booking. */
  blockedPatterns: RegExp[];
}

const CLASSIFIER_RULES: readonly SourceClassifierRule[] = [
  // Airbnb: confirmed reservations are literally titled "Reserved"; a
  // host- or Airbnb-side block is titled "Not available" (or "Airbnb
  // (Not available)"). Spec: "«Reserved» حجز، «Not available» حجب".
  { source: "airbnb", blockedPatterns: [/not available/i] },
  // TODO(M2): confirm exact Gathern VEVENT SUMMARY strings against real
  // feed samples (spec only says "Gathern equivalents" without quoting
  // them). Until then, treat anything that looks like an explicit block
  // as pending and default everything else to a reservation.
  { source: "gathern", blockedPatterns: [/(?:غير متاح|محجوز مؤقت|blocked|not available|unavailable)/i] },
  // A host's own manual calendar entry is always a confirmed booking/block
  // they made themselves — never auto-classified as "pending".
  { source: "manual", blockedPatterns: [] },
];

function classify(source: BookingSource, summary: string): EventKind {
  const rule = CLASSIFIER_RULES.find((r) => r.source === source);
  if (!rule) return "reserved";
  return rule.blockedPatterns.some((pattern) => pattern.test(summary)) ? "blocked" : "reserved";
}

export function hashDescription(description: string): string {
  return createHash("sha256").update(description, "utf8").digest("hex");
}

function toCalendarDateOrInstant(time: ICAL.Time): Date {
  if (time.isDate) {
    // Date-only (VALUE=DATE) VEVENT boundary — a calendar-day marker,
    // deliberately built from the parsed y/m/d fields (never
    // `toJSDate()`, whose floating-time behavior depends on the host
    // runtime's timezone) so parsing is deterministic everywhere.
    return new Date(Date.UTC(time.year, time.month - 1, time.day));
  }
  return time.toJSDate();
}

/**
 * Parse one iCal feed's text into `RawCalendarEvent[]`.
 *
 * Recurring VEVENTs (RRULE) are not expected in booking feeds — each
 * reservation/block is its own event — so only the master instance is
 * read. TODO(M2): if a real feed ever sends a recurring VEVENT, expand
 * occurrences here instead of silently using just the first one.
 */
export function parseICalFeed(icalText: string, source: BookingSource): RawCalendarEvent[] {
  const jcalData = ICAL.parse(icalText);
  const component = new ICAL.Component(jcalData);
  const vevents = component.getAllSubcomponents("vevent");

  const events: RawCalendarEvent[] = [];
  for (const vevent of vevents) {
    const event = new ICAL.Event(vevent);
    const uid = event.uid ?? vevent.getFirstPropertyValue("uid");
    if (!uid) continue; // no stable identity to dedupe/merge/reconcile on — skip.
    if (!event.startDate || !event.endDate) continue;

    const summary = event.summary ?? "";
    const descriptionRaw = vevent.getFirstPropertyValue("description") as string | null;
    const descriptionHash = descriptionRaw ? hashDescription(String(descriptionRaw)) : null;

    events.push({
      uid: String(uid),
      start: toCalendarDateOrInstant(event.startDate),
      end: toCalendarDateOrInstant(event.endDate),
      summary: String(summary),
      source,
      allDay: Boolean(event.startDate.isDate),
      kind: classify(source, String(summary)),
      descriptionHash,
    });
  }
  return events;
}
