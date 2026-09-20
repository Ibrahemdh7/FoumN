import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  WAITLIST_TABLE,
  normalizeSaudiMobile,
  saveWaitlistSignup,
  type WaitlistStoreEnv,
} from "./waitlist-store";
import type { WaitlistInput } from "./waitlist-schema";

/**
 * ⟨wl-01⟩ ⟨wl-02⟩ ⟨wl-03⟩ — the store is the only thing standing between a
 * real signup on https://foumn-landing-4r9gql.cranl.net and /dev/null, so
 * every branch is pinned here:
 *
 *  - success / duplicate / server rejection / network failure / missing config
 *  - **and, in every one of them, that no name and no phone number ever
 *    reaches any console channel** — Kranal ships stdout/stderr to its
 *    platform log store, which is not a lawful home for personal data (PDPL).
 */

const SIGNUP: WaitlistInput = {
  name: "سارة الأحمدي",
  phone: "0512345678",
  city: "المدينة المنورة",
  units: 3,
  role: "host",
};

const SERVICE_KEY = "test-service-role-key-do-not-log";

const ENV: WaitlistStoreEnv = {
  SUPABASE_URL: "https://project.example.test",
  SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
};

/** Everything written to any console channel during one test, flattened to
 * a single searchable string (Errors included, message + stack). */
let consoleOutput: string[];

function loggedText(): string {
  return consoleOutput.join("\n");
}

function serialize(value: unknown): string {
  if (value instanceof Error) return `${value.name}: ${value.message}\n${value.stack ?? ""}`;
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

const CONSOLE_CHANNELS = ["log", "info", "warn", "error", "debug", "trace"] as const;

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
});

/** The three things that must never show up in a log line. */
function expectNoPersonalDataLogged() {
  const text = loggedText();
  expect(text).not.toContain(SIGNUP.name);
  expect(text).not.toContain("سارة");
  expect(text).not.toContain(SIGNUP.phone);
  expect(text).not.toContain("512345678");
  expect(text).not.toContain("+966512345678");
  expect(text).not.toContain(SIGNUP.city);
  expect(text).not.toContain(SERVICE_KEY);
}

describe("normalizeSaudiMobile", () => {
  it.each([
    ["0512345678", "+966512345678"],
    ["+966512345678", "+966512345678"],
    ["966512345678", "+966512345678"],
    [" 0512345678 ", "+966512345678"],
  ])("normalises %s to E.164", (input, expected) => {
    expect(normalizeSaudiMobile(input)).toBe(expected);
  });

  it("leaves an unrecognised shape untouched rather than inventing digits", () => {
    expect(normalizeSaudiMobile("+15551234567")).toBe("+15551234567");
  });
});

describe("saveWaitlistSignup — success", () => {
  it("POSTs the signup to PostgREST and reports it stored", async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 201 }));

    const result = await saveWaitlistSignup(SIGNUP, { env: ENV, fetchImpl });

    expect(result).toEqual({ ok: true, outcome: "inserted" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${ENV.SUPABASE_URL}/rest/v1/${WAITLIST_TABLE}`);
    expect(init.method).toBe("POST");

    const headers = init.headers as Record<string, string>;
    expect(headers.apikey).toBe(SERVICE_KEY);
    expect(headers.Authorization).toBe(`Bearer ${SERVICE_KEY}`);
    // return=minimal: PostgREST must not echo the row (and therefore the
    // phone number) back into this process at all.
    expect(headers.Prefer).toContain("return=minimal");

    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body).toEqual({
      name: SIGNUP.name,
      phone: "+966512345678",
      city: SIGNUP.city,
      units: 3,
      role: "host",
    });

    expectNoPersonalDataLogged();
  });

  it("treats a 409 unique violation as already-on-the-list, not a failure", async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(
          // PostgREST puts the offending VALUE in `details` — proof that the
          // body must never be logged.
          JSON.stringify({
            code: "23505",
            details: "Key (phone)=(+966512345678) already exists.",
          }),
          { status: 409 },
        ),
    );

    const result = await saveWaitlistSignup(SIGNUP, { env: ENV, fetchImpl });

    expect(result).toEqual({ ok: true, outcome: "duplicate" });
    expectNoPersonalDataLogged();
  });
});

describe("saveWaitlistSignup — server rejection", () => {
  it("reports failure and never logs the error body", async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            code: "23514",
            message: 'new row for relation "waitlist_signups" violates check constraint',
            details: "Failing row contains (سارة الأحمدي, +966512345678, المدينة المنورة).",
          }),
          { status: 400 },
        ),
    );

    const result = await saveWaitlistSignup(SIGNUP, { env: ENV, fetchImpl });

    expect(result).toEqual({ ok: false, reason: "rejected", status: 400 });
    expect(loggedText()).toContain("waitlist");
    expectNoPersonalDataLogged();
  });

  it("reports failure on 401 without echoing the service key", async () => {
    const fetchImpl = vi.fn(async () => new Response("Invalid API key", { status: 401 }));

    const result = await saveWaitlistSignup(SIGNUP, { env: ENV, fetchImpl });

    expect(result).toEqual({ ok: false, reason: "rejected", status: 401 });
    expectNoPersonalDataLogged();
  });
});

describe("saveWaitlistSignup — network failure", () => {
  it("reports unreachable when fetch throws", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });

    const result = await saveWaitlistSignup(SIGNUP, { env: ENV, fetchImpl });

    expect(result).toEqual({ ok: false, reason: "unreachable" });
    expect(loggedText()).toContain("waitlist");
    expectNoPersonalDataLogged();
  });

  it("does not leak the signup through a thrown error that carries it", async () => {
    const fetchImpl = vi.fn(async () => {
      // A transport error whose message happens to embed the request body —
      // the store must still not print it.
      throw new Error(`socket hang up while sending ${JSON.stringify(SIGNUP)}`);
    });

    const result = await saveWaitlistSignup(SIGNUP, { env: ENV, fetchImpl });

    expect(result).toEqual({ ok: false, reason: "unreachable" });
    expectNoPersonalDataLogged();
  });
});

describe("saveWaitlistSignup — missing configuration", () => {
  it("fails loudly, names the missing variables, and never calls fetch", async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 201 }));

    const result = await saveWaitlistSignup(SIGNUP, { env: {}, fetchImpl });

    expect(result).toEqual({
      ok: false,
      reason: "not_configured",
      missing: ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"],
    });
    expect(fetchImpl).not.toHaveBeenCalled();

    // Loud, not silent: the variable NAMES are in the log so an operator can
    // see why signups are being refused…
    const text = loggedText();
    expect(text).toContain("SUPABASE_URL");
    expect(text).toContain("SUPABASE_SERVICE_ROLE_KEY");
    // …but never a value, and never the visitor's data.
    expectNoPersonalDataLogged();
  });

  it("treats a blank or whitespace-only value as unset", async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 201 }));

    const result = await saveWaitlistSignup(SIGNUP, {
      env: { SUPABASE_URL: "   ", SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY },
      fetchImpl,
    });

    expect(result).toEqual({
      ok: false,
      reason: "not_configured",
      missing: ["SUPABASE_URL"],
    });
    expect(fetchImpl).not.toHaveBeenCalled();
    expectNoPersonalDataLogged();
  });

  it("tolerates a trailing slash on SUPABASE_URL", async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 201 }));

    await saveWaitlistSignup(SIGNUP, {
      env: { ...ENV, SUPABASE_URL: "https://project.example.test/" },
      fetchImpl,
    });

    const [url] = fetchImpl.mock.calls[0] as unknown as [string];
    expect(url).toBe(`https://project.example.test/rest/v1/${WAITLIST_TABLE}`);
  });
});
