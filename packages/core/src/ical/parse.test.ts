import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { hashDescription, parseICalFeed } from "./parse";

function icsCalendar(vevents: string): string {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Test//Test//EN",
    "CALSCALE:GREGORIAN",
    vevents.trim(),
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

const AIRBNB_FEED = icsCalendar(`
BEGIN:VEVENT
DTSTART;VALUE=DATE:20260115
DTEND;VALUE=DATE:20260118
SUMMARY:Reserved
DESCRIPTION:Reservation URL: https://www.airbnb.com/hosting/reservations/details/HABC123XY \\n Phone Number (Last 4 Digits): 4821
UID:abc111@airbnb.com
DTSTAMP:20260101T000000Z
END:VEVENT
BEGIN:VEVENT
DTSTART;VALUE=DATE:20260120
DTEND;VALUE=DATE:20260122
SUMMARY:Airbnb (Not available)
UID:def222@airbnb.com
DTSTAMP:20260101T000000Z
END:VEVENT
`);

const GATHERN_FEED = icsCalendar(`
BEGIN:VEVENT
DTSTART;VALUE=DATE:20260201
DTEND;VALUE=DATE:20260203
SUMMARY:حجز مؤكد
UID:gathern-uid-0919daa1@gathern.sa
DTSTAMP:20260101T000000Z
END:VEVENT
BEGIN:VEVENT
DTSTART;VALUE=DATE:20260205
DTEND;VALUE=DATE:20260206
SUMMARY:غير متاح
UID:gathern-uid-2fbb77c3@gathern.sa
DTSTAMP:20260101T000000Z
END:VEVENT
`);

describe("parseICalFeed", () => {
  it("parses Airbnb all-day VEVENTs, classifying Reserved vs Not available", () => {
    const events = parseICalFeed(AIRBNB_FEED, "airbnb");
    expect(events).toHaveLength(2);

    const reserved = events.find((e) => e.uid === "abc111@airbnb.com");
    expect(reserved).toBeDefined();
    expect(reserved?.kind).toBe("reserved");
    expect(reserved?.allDay).toBe(true);
    expect(reserved?.source).toBe("airbnb");
    expect(reserved?.start.getTime()).toBe(Date.UTC(2026, 0, 15));
    expect(reserved?.end.getTime()).toBe(Date.UTC(2026, 0, 18));

    const blocked = events.find((e) => e.uid === "def222@airbnb.com");
    expect(blocked?.kind).toBe("blocked");
  });

  it("never stores the plaintext DESCRIPTION, only a SHA-256 hash of it", () => {
    const events = parseICalFeed(AIRBNB_FEED, "airbnb");
    const reserved = events.find((e) => e.uid === "abc111@airbnb.com");
    expect(reserved?.descriptionHash).toMatch(/^[0-9a-f]{64}$/);
    // Guest phone digits / reservation URL never appear verbatim anywhere on the event.
    expect(JSON.stringify(reserved)).not.toContain("4821");
    expect(JSON.stringify(reserved)).not.toContain("airbnb.com/hosting");
  });

  it("has no descriptionHash when the VEVENT carries no DESCRIPTION", () => {
    const events = parseICalFeed(AIRBNB_FEED, "airbnb");
    const blocked = events.find((e) => e.uid === "def222@airbnb.com");
    expect(blocked?.descriptionHash).toBeNull();
  });

  it("classifies Gathern's Arabic block wording as blocked, defaulting everything else to reserved", () => {
    const events = parseICalFeed(GATHERN_FEED, "gathern");
    const reservedByDefault = events.find((e) => e.uid === "gathern-uid-0919daa1@gathern.sa");
    const blocked = events.find((e) => e.uid === "gathern-uid-2fbb77c3@gathern.sa");
    expect(reservedByDefault?.kind).toBe("reserved");
    expect(blocked?.kind).toBe("blocked");
    expect(reservedByDefault?.source).toBe("gathern");
  });

  it("skips a VEVENT with no UID (nothing stable to merge/reconcile on)", () => {
    const feed = icsCalendar(`
BEGIN:VEVENT
DTSTART;VALUE=DATE:20260301
DTEND;VALUE=DATE:20260302
SUMMARY:Reserved
DTSTAMP:20260101T000000Z
END:VEVENT
`);
    expect(parseICalFeed(feed, "airbnb")).toHaveLength(0);
  });
});

describe("hashDescription", () => {
  it("matches a plain node:crypto SHA-256 digest", () => {
    const text = "Reservation URL: https://example.invalid/r/123 Phone: 4821";
    expect(hashDescription(text)).toBe(createHash("sha256").update(text, "utf8").digest("hex"));
  });

  it("is deterministic and sensitive to any change", () => {
    expect(hashDescription("a")).toBe(hashDescription("a"));
    expect(hashDescription("a")).not.toBe(hashDescription("b"));
  });
});
