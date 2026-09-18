import { describe, expect, it } from "vitest";
import { STATUS_BADGE_MAP } from "./StatusBadge";
import type { TaskStatus } from "../lib/types";

/** Mirrors CONTRACT.md's canonical status list exactly. */
const ALL_STATUSES: TaskStatus[] = [
  "scheduled",
  "offered",
  "accepted",
  "en_route",
  "in_progress",
  "completed",
  "verified",
  "billed",
  "escalated",
  "cancelled",
  "disputed",
];

describe("STATUS_BADGE_MAP", () => {
  it("maps every canonical status to a non-empty Arabic label", () => {
    for (const status of ALL_STATUSES) {
      const entry = STATUS_BADGE_MAP[status];
      expect(entry, `missing entry for status "${status}"`).toBeDefined();
      expect(entry.label.length).toBeGreaterThan(0);
      // lucide-react v1 icons are built with forwardRef, so a valid React
      // component type here is an OBJECT ($$typeof: react.forward_ref), not a
      // function. Assert "renderable", which is what actually matters.
      expect(entry.icon, `missing icon for status "${status}"`).toBeTruthy();
      expect(["function", "object"]).toContain(typeof entry.icon);
    }
  });

  it("has exactly one entry per canonical status, no extras", () => {
    expect(Object.keys(STATUS_BADGE_MAP).sort()).toEqual([...ALL_STATUSES].sort());
  });

  it("gives every status a label distinct from every other status", () => {
    const labels = ALL_STATUSES.map((s) => STATUS_BADGE_MAP[s].label);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("only uses the five documented status tones", () => {
    const validTones = new Set(["scheduled", "active", "done", "needsAttention", "failed"]);
    for (const status of ALL_STATUSES) {
      expect(validTones.has(STATUS_BADGE_MAP[status].tone)).toBe(true);
    }
  });
});
