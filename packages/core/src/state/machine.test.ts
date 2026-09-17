import { describe, expect, it } from "vitest";
import {
  ALL_TASK_STATUSES,
  assertTransition,
  canTransition,
  IllegalTransitionError,
  TASK_TRANSITIONS,
  type TaskStatus,
  type TransitionRole,
} from "./machine";

const ALL_ROLES: readonly TransitionRole[] = ["host_owner", "partner_admin", "worker", "ops", "system"];

describe("canonical status list", () => {
  it("matches CONTRACT.md's 11 statuses exactly", () => {
    expect(new Set(ALL_TASK_STATUSES)).toEqual(
      new Set<TaskStatus>([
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
      ]),
    );
  });
});

describe("canTransition — happy path, correct role", () => {
  it.each([
    ["scheduled", "offered", "system"],
    ["offered", "accepted", "partner_admin"],
    ["accepted", "en_route", "worker"],
    ["accepted", "en_route", "partner_admin"],
    ["en_route", "in_progress", "worker"],
    ["in_progress", "completed", "worker"],
    ["completed", "verified", "ops"],
    ["completed", "verified", "system"],
    ["verified", "billed", "ops"],
    ["verified", "billed", "system"],
  ] as const)("%s -> %s allowed for %s", (from: TaskStatus, to: TaskStatus, role: TransitionRole) => {
    expect(canTransition(from, to, role)).toBe(true);
  });
});

describe("canTransition — side states", () => {
  it.each([
    ["offered", "escalated", "system"],
    ["accepted", "escalated", "ops"],
    ["en_route", "escalated", "system"],
    ["completed", "disputed", "host_owner"],
    ["disputed", "verified", "ops"],
    ["disputed", "cancelled", "ops"],
    ["escalated", "offered", "ops"],
    ["escalated", "cancelled", "ops"],
    ["scheduled", "cancelled", "host_owner"],
    ["offered", "cancelled", "host_owner"],
    ["accepted", "cancelled", "ops"],
    ["en_route", "cancelled", "host_owner"],
  ] as const)("%s -> %s allowed for %s", (from: TaskStatus, to: TaskStatus, role: TransitionRole) => {
    expect(canTransition(from, to, role)).toBe(true);
  });
});

describe("canTransition — every illegal transition is rejected", () => {
  it("rejects a status pair the transition table doesn't list, for every role", () => {
    let checked = 0;
    for (const from of ALL_TASK_STATUSES) {
      const allowedTargets = new Set(TASK_TRANSITIONS[from].map((r) => r.to));
      for (const to of ALL_TASK_STATUSES) {
        if (allowedTargets.has(to)) continue; // covered by the happy-path/side-state tests above
        for (const role of ALL_ROLES) {
          expect(canTransition(from, to, role)).toBe(false);
          checked += 1;
        }
      }
    }
    // Sanity: this loop actually exercised a large number of illegal combinations.
    expect(checked).toBeGreaterThan(400);
  });

  it("rejects a listed transition when the role isn't in that transition's allowed role set", () => {
    expect(canTransition("offered", "accepted", "worker")).toBe(false); // only partner_admin accepts
    expect(canTransition("offered", "accepted", "host_owner")).toBe(false);
    expect(canTransition("in_progress", "completed", "ops")).toBe(false); // only the worker finishes
    expect(canTransition("completed", "disputed", "ops")).toBe(false); // only the host disputes
    expect(canTransition("scheduled", "offered", "ops")).toBe(false); // only the system auto-dispatches
  });

  it("rejects skipping a required intermediate state (e.g. accepted straight to in_progress)", () => {
    expect(canTransition("accepted", "in_progress", "worker")).toBe(false);
    expect(canTransition("offered", "en_route", "partner_admin")).toBe(false);
    expect(canTransition("completed", "billed", "ops")).toBe(false); // must pass through verified
  });

  it("terminal statuses (billed, cancelled) have no outgoing transitions for any role", () => {
    for (const role of ALL_ROLES) {
      for (const to of ALL_TASK_STATUSES) {
        expect(canTransition("billed", to, role)).toBe(false);
        expect(canTransition("cancelled", to, role)).toBe(false);
      }
    }
  });
});

describe("assertTransition", () => {
  it("does not throw for a legal transition", () => {
    expect(() => assertTransition("scheduled", "offered", "system")).not.toThrow();
  });

  it("throws IllegalTransitionError, carrying from/to/role, for an illegal one", () => {
    expect(() => assertTransition("billed", "scheduled", "ops")).toThrow(IllegalTransitionError);

    let caught: unknown;
    let threw = false;
    try {
      assertTransition("completed", "billed", "ops");
    } catch (err) {
      threw = true;
      caught = err;
    }
    expect(threw).toBe(true);
    expect(caught).toBeInstanceOf(IllegalTransitionError);
    const e = caught as IllegalTransitionError;
    expect(e.from).toBe("completed");
    expect(e.to).toBe("billed");
    expect(e.role).toBe("ops");
  });
});
