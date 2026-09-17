import { describe, expect, it } from "vitest";
import { guardRoute, roleForPath, ROLE_HOME } from "./role-routing";

describe("roleForPath", () => {
  it("maps /partner paths to partner_admin", () => {
    expect(roleForPath("/partner")).toBe("partner_admin");
    expect(roleForPath("/partner/workers")).toBe("partner_admin");
  });

  it("maps /w paths to worker", () => {
    expect(roleForPath("/w")).toBe("worker");
    expect(roleForPath("/w/task-123")).toBe("worker");
  });

  it("maps /ops paths to ops", () => {
    expect(roleForPath("/ops")).toBe("ops");
    expect(roleForPath("/ops/escalations")).toBe("ops");
  });

  it("maps everything else (including /) to host_owner", () => {
    expect(roleForPath("/")).toBe("host_owner");
    expect(roleForPath("/properties")).toBe("host_owner");
    expect(roleForPath("/tasks/task-1")).toBe("host_owner");
  });

  it("treats /login as public (null)", () => {
    expect(roleForPath("/login")).toBeNull();
  });
});

describe("guardRoute", () => {
  it("redirects an unauthenticated request on a protected path to /login", () => {
    expect(guardRoute("/", null)).toEqual({ action: "redirect", to: "/login" });
    expect(guardRoute("/ops", null)).toEqual({ action: "redirect", to: "/login" });
  });

  it("allows an unauthenticated request to /login", () => {
    expect(guardRoute("/login", null)).toEqual({ action: "allow" });
  });

  it("redirects an authenticated visitor away from /login to their home", () => {
    expect(guardRoute("/login", { role: "worker" })).toEqual({
      action: "redirect",
      to: ROLE_HOME.worker,
    });
  });

  it("allows a role into its own namespace", () => {
    expect(guardRoute("/w/task-1", { role: "worker" })).toEqual({ action: "allow" });
    expect(guardRoute("/partner/inventory", { role: "partner_admin" })).toEqual({
      action: "allow",
    });
    expect(guardRoute("/ops/audit", { role: "ops" })).toEqual({ action: "allow" });
    expect(guardRoute("/invoices", { role: "host_owner" })).toEqual({ action: "allow" });
  });

  it("redirects a role out of another role's namespace to its own home", () => {
    expect(guardRoute("/ops", { role: "worker" })).toEqual({
      action: "redirect",
      to: ROLE_HOME.worker,
    });
    expect(guardRoute("/", { role: "partner_admin" })).toEqual({
      action: "redirect",
      to: ROLE_HOME.partner_admin,
    });
    expect(guardRoute("/w", { role: "host_owner" })).toEqual({
      action: "redirect",
      to: ROLE_HOME.host_owner,
    });
  });

  it("every ROLE_HOME target resolves to its own role via roleForPath", () => {
    for (const [role, home] of Object.entries(ROLE_HOME)) {
      expect(roleForPath(home)).toBe(role);
    }
  });
});
