import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { WaitlistSaveResult } from "@/lib/waitlist-store";

/**
 * ⟨`wl-03`⟩ — **the translation from store result to HTTP status code.**
 *
 * `waitlist-store.test.ts` pins what the store RETURNS. Nothing pinned what
 * the route DOES with it, and that gap is ⟨`wl-03`⟩ itself: the bug was a
 * handler that answered `{ ok: true }` while the row went nowhere, so the
 * visitor on https://foumn-landing-4r9gql.cranl.net saw a green success
 * screen for a signup that was never stored. A store that reports failure
 * correctly into a route that reports success anyway is the same bug with
 * more code. Whoever puts `return ok:true` back must break a test here.
 *
 * So every arm of `WaitlistSaveResult` is walked, and the assertion for the
 * failing ones is deliberately coarse — **not 2xx, and `ok` is not true** —
 * rather than pinning 502/503 alone. The exact code may be revised; "a
 * failure must never read as success" may not.
 *
 * ⟨`wl-02`⟩ rides along in all four cases: CranL forwards stdout/stderr to
 * its platform log store, which is not a lawful home for a name plus a
 * Saudi mobile number (PDPL). The store is doubled here, so anything that
 * reaches a console channel during these tests came from the ROUTE — which
 * is exactly the regression worth catching. The response BODY is checked
 * too: Zod issues can carry the offending input back with them.
 */

vi.mock("@/lib/waitlist-store", () => ({
  saveWaitlistSignup: vi.fn(),
}));

const { saveWaitlistSignup } = await import("@/lib/waitlist-store");
const { POST } = await import("./route");

const save = vi.mocked(saveWaitlistSignup);

const SIGNUP = {
  name: "سارة الأحمدي",
  phone: "0512345678",
  city: "المدينة المنورة",
  units: 3,
  role: "host",
} as const;

/** Everything written to any console channel during one test. */
let consoleOutput: string[];

const CONSOLE_CHANNELS = ["log", "info", "warn", "error", "debug", "trace"] as const;

function serialize(value: unknown): string {
  if (value instanceof Error) return `${value.name}: ${value.message}\n${value.stack ?? ""}`;
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

beforeEach(() => {
  consoleOutput = [];
  for (const channel of CONSOLE_CHANNELS) {
    vi.spyOn(console, channel).mockImplementation((...args: unknown[]) => {
      consoleOutput.push(args.map(serialize).join(" "));
    });
  }
});

afterEach(() => {
  vi.restoreAllMocks();
  save.mockReset();
});

function post(body: unknown): Promise<Response> {
  return POST(
    new NextRequest("https://foumn-landing-4r9gql.cranl.net/api/waitlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

/**
 * No name and no phone number, in any shape, in anything this process
 * emitted or returned. Checked in every one of the four cases below.
 */
function expectNoPersonalDataEscaped(responseText: string) {
  const surfaces = [consoleOutput.join("\n"), responseText];
  for (const text of surfaces) {
    expect(text).not.toContain(SIGNUP.name);
    expect(text).not.toContain("سارة");
    expect(text).not.toContain(SIGNUP.phone);
    expect(text).not.toContain("512345678");
    expect(text).not.toContain("+966512345678");
  }
}

describe("POST /api/waitlist — the signup was stored", () => {
  it.each([
    ["inserted" as const],
    // Already on the list from an earlier submission: the outcome the
    // visitor asked for, so it must read as success, not as a failure.
    ["duplicate" as const],
  ])("answers success when the store reports %s", async (outcome) => {
    save.mockResolvedValue({ ok: true, outcome });

    const response = await post(SIGNUP);
    const text = await response.text();

    expect(response.status).toBeGreaterThanOrEqual(200);
    expect(response.status).toBeLessThan(300);
    expect(JSON.parse(text)).toEqual({ ok: true });
    expectNoPersonalDataEscaped(text);
  });

  it("hands the store the validated signup, once", async () => {
    save.mockResolvedValue({ ok: true, outcome: "inserted" });

    await post(SIGNUP);

    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith({
      name: SIGNUP.name,
      phone: SIGNUP.phone,
      city: SIGNUP.city,
      units: 3,
      role: "host",
    });
  });
});

describe("POST /api/waitlist — the signup was NOT stored ⟨wl-03⟩", () => {
  const failures: Array<[string, Extract<WaitlistSaveResult, { ok: false }>]> = [
    // PostgREST answered and refused the write (constraint, bad key, the
    // table missing entirely — the live 502 this whole change exists for).
    ["storage rejected the write", { ok: false, reason: "rejected", status: 400 }],
    ["storage is unreachable", { ok: false, reason: "unreachable" }],
    // Env vars absent: nothing was even attempted.
    [
      "storage is not configured",
      { ok: false, reason: "not_configured", missing: ["SUPABASE_URL"] },
    ],
  ];

  it.each(failures)("never reports success when %s", async (_label, result) => {
    save.mockResolvedValue(result);

    const response = await post(SIGNUP);
    const text = await response.text();

    // The one assertion that must never be loosened.
    expect(response.status).not.toBe(200);
    expect(response.status).toBeGreaterThanOrEqual(500);
    expect(response.ok).toBe(false);

    const body = JSON.parse(text) as { ok?: unknown };
    expect(body.ok).not.toBe(true);
    expect(body.ok).toBe(false);

    expectNoPersonalDataEscaped(text);
  });

  it("does not turn a rejection into a 2xx even though the store was reached", async () => {
    save.mockResolvedValue({ ok: false, reason: "rejected", status: 409 });

    const response = await post(SIGNUP);
    const text = await response.text();

    expect(response.status).toBe(502);
    expectNoPersonalDataEscaped(text);
  });

  it("answers 503 for a configuration gap, so a retry is the right reaction", async () => {
    save.mockResolvedValue({
      ok: false,
      reason: "not_configured",
      missing: ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"],
    });

    const response = await post(SIGNUP);
    const text = await response.text();

    expect(response.status).toBe(503);
    // The variable names belong in the store's stderr line, not in a public
    // HTTP body — naming absent secrets to the internet is free recon.
    expect(text).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
    expectNoPersonalDataEscaped(text);
  });
});

describe("POST /api/waitlist — the body is not a valid signup", () => {
  it.each([
    ["an empty object", {}],
    ["a missing phone", { name: "سارة الأحمدي", city: "المدينة المنورة", units: 3, role: "host" }],
    ["a non-Saudi phone", { ...SIGNUP, phone: "+15551234567" }],
    ["units out of range", { ...SIGNUP, units: 0 }],
    // ⚠️ `role` here is the VISITOR's choice (host | partner), never a
    // system role — a system role name must be rejected like any other
    // wrong value.
    ["a system role name in `role`", { ...SIGNUP, role: "host_owner" }],
  ])("answers 400 for %s and never touches the store", async (_label, body) => {
    const response = await post(body);
    const text = await response.text();

    expect(response.status).toBe(400);
    expect(JSON.parse(text)).toMatchObject({ ok: false, error: "validation_failed" });
    expect(save).not.toHaveBeenCalled();
    expectNoPersonalDataEscaped(text);
  });

  it("answers 400 for a body that is not JSON at all", async () => {
    const response = await post("}{ not json");
    const text = await response.text();

    expect(response.status).toBe(400);
    expect(JSON.parse(text)).toEqual({ ok: false, error: "invalid_json" });
    expect(save).not.toHaveBeenCalled();
  });

  it("does not echo the rejected value back in the issue list", async () => {
    // A valid name and phone with one bad field: Zod's issue objects can
    // carry the whole input, and this route maps them down to path+message
    // on purpose. If that mapping is ever dropped, this fails.
    const response = await post({ ...SIGNUP, units: 5000 });
    const text = await response.text();

    expect(response.status).toBe(400);
    expectNoPersonalDataEscaped(text);
  });
});
