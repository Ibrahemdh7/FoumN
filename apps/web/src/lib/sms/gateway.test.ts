import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ConsoleSmsGateway,
  MsegatSmsGateway,
  SmsGatewayNotConfiguredError,
  UnifonicSmsGateway,
  getSmsGateway,
} from "./gateway";

/**
 * Guards the one decision that stands between a real OTP and the platform's
 * log stream.
 *
 * Why this file exists: `getSmsGateway()` used to end its `switch` with
 * `default: return new ConsoleSmsGateway()`. The `NODE_ENV !== "production"`
 * guard above it covered only the *first* branch, so a production deployment
 * with `SMS_PROVIDER` unset — or misspelled — fell through to the dev console
 * adapter. That adapter prints `OTP for +9665XXXXXXXX: 483920` to stdout, which
 * on CranL is the container log: a live phone number next to a valid sign-in
 * code, readable by anyone with log access. Worse, `sendOtp` *resolved*, so the
 * send-sms hook returned 200 and GoTrue told the user their code was on its way.
 *
 * `openspec/changes/0003-runtime-integrity/specs/access-security/spec.md:288`
 * ("A phone number becomes an identity only after a delivered one-time code is
 * verified") requires the opposite: with no delivery channel configured,
 * sign-in "fails as unavailable" and the condition "is raised as an outage to
 * `ops`". Failing loudly is therefore the specified behaviour, not a nicety.
 *
 * These tests pin three things so the fallback cannot grow back:
 *   1. In production, anything that is not a real gateway THROWS.
 *   2. `ConsoleSmsGateway` refuses to print in production even if constructed
 *      directly, bypassing the factory.
 *   3. Nothing on the production path writes a phone number or a code to any
 *      console channel — not even inside the error it throws.
 *
 * No network and no database is contacted: every assertion stops at the factory
 * or at the console adapter, before `fetch` is reached.
 */

/**
 * `process.env.NODE_ENV` is typed as a narrow union by Next's ambient types, so
 * assignment goes through a widened view of the same object. We save/restore
 * rather than `vi.stubEnv` so that "variable is entirely absent" is expressible.
 */
const MUTATED_KEYS = ["NODE_ENV", "SMS_PROVIDER"] as const;
const env = process.env as Record<string, string | undefined>;
let savedEnv: Record<string, string | undefined> = {};

function setEnv(key: string, value: string | undefined): void {
  if (value === undefined) delete env[key];
  else env[key] = value;
}

/** A realistic pair — asserted to appear in no log line on the production path. */
const PHONE = "+966501234567";
const CODE = "483920";

/** Every channel `console.*` offers, so a leak cannot hide in `debug`. */
const CONSOLE_METHODS = ["log", "info", "warn", "error", "debug", "trace"] as const;

/** Everything written to any console channel during the current test. */
let consoleOutput: string[] = [];

function allConsoleOutput(): string {
  return consoleOutput.join("\n");
}

beforeEach(() => {
  savedEnv = Object.fromEntries(MUTATED_KEYS.map((key) => [key, env[key]]));
  consoleOutput = [];
  for (const method of CONSOLE_METHODS) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      consoleOutput.push(args.map(String).join(" "));
    });
  }
});

afterEach(() => {
  for (const key of MUTATED_KEYS) setEnv(key, savedEnv[key]);
  vi.restoreAllMocks();
});

describe("getSmsGateway in production", () => {
  beforeEach(() => setEnv("NODE_ENV", "production"));

  it("throws when SMS_PROVIDER is unset instead of returning the dev console", () => {
    setEnv("SMS_PROVIDER", undefined);

    expect(() => getSmsGateway()).toThrow(SmsGatewayNotConfiguredError);
  });

  it("throws when SMS_PROVIDER holds an unknown provider name", () => {
    setEnv("SMS_PROVIDER", "twilioo");

    expect(() => getSmsGateway()).toThrow(SmsGatewayNotConfiguredError);
  });

  it('throws when SMS_PROVIDER is explicitly "console"', () => {
    setEnv("SMS_PROVIDER", "console");

    expect(() => getSmsGateway()).toThrow(SmsGatewayNotConfiguredError);
  });

  it("names the variable and both accepted values so ops can fix it from the error alone", () => {
    setEnv("SMS_PROVIDER", undefined);

    let message = "";
    try {
      getSmsGateway();
    } catch (error) {
      message = (error as Error).message;
    }

    expect(message).toContain("SMS_PROVIDER");
    expect(message).toContain("unifonic");
    expect(message).toContain("msegat");
  });

  it("throws when NODE_ENV is absent too, not only when it says production", () => {
    // The original bug was a guard that covered exactly one shape of the
    // environment. A container started without NODE_ENV is still not a
    // developer's laptop, so the console adapter must stay unreachable there.
    setEnv("NODE_ENV", undefined);
    setEnv("SMS_PROVIDER", undefined);

    expect(() => getSmsGateway()).toThrow(SmsGatewayNotConfiguredError);
  });

  it("returns the Unifonic gateway when configured for it", () => {
    setEnv("SMS_PROVIDER", "unifonic");

    expect(getSmsGateway()).toBeInstanceOf(UnifonicSmsGateway);
  });

  it("returns the Msegat gateway when configured for it", () => {
    setEnv("SMS_PROVIDER", "msegat");

    expect(getSmsGateway()).toBeInstanceOf(MsegatSmsGateway);
  });

  it('accepts the .env.example spelling "Unifonic" and stray whitespace', () => {
    setEnv("SMS_PROVIDER", "  Unifonic \n");

    expect(getSmsGateway()).toBeInstanceOf(UnifonicSmsGateway);
  });

  it("never returns the console gateway, whatever SMS_PROVIDER says", () => {
    for (const value of [undefined, "", "console", "dev", "CONSOLE", "unifonic", "msegat"]) {
      setEnv("SMS_PROVIDER", value);

      let gateway: unknown = null;
      try {
        gateway = getSmsGateway();
      } catch {
        gateway = null;
      }

      expect(gateway).not.toBeInstanceOf(ConsoleSmsGateway);
    }
  });
});

describe("getSmsGateway outside production", () => {
  beforeEach(() => setEnv("NODE_ENV", "development"));

  it("falls back to the console gateway when SMS_PROVIDER is unset", () => {
    setEnv("SMS_PROVIDER", undefined);

    expect(getSmsGateway()).toBeInstanceOf(ConsoleSmsGateway);
  });

  it('returns the console gateway for an explicit "console"', () => {
    setEnv("SMS_PROVIDER", "console");

    expect(getSmsGateway()).toBeInstanceOf(ConsoleSmsGateway);
  });

  it("still honours a real provider when one is configured locally", () => {
    setEnv("SMS_PROVIDER", "msegat");

    expect(getSmsGateway()).toBeInstanceOf(MsegatSmsGateway);
  });

  it("keeps local dev working when SMS_PROVIDER is misspelled", () => {
    setEnv("SMS_PROVIDER", "unifonicc");

    expect(getSmsGateway()).toBeInstanceOf(ConsoleSmsGateway);
  });
});

describe("ConsoleSmsGateway", () => {
  it("prints the code outside production, because that is the whole point locally", async () => {
    setEnv("NODE_ENV", "development");

    await new ConsoleSmsGateway().sendOtp({ toE164: PHONE, code: CODE });

    expect(allConsoleOutput()).toContain(CODE);
  });

  it("refuses to send in production even when constructed directly", async () => {
    setEnv("NODE_ENV", "production");

    await expect(new ConsoleSmsGateway().sendOtp({ toE164: PHONE, code: CODE })).rejects.toThrow(
      SmsGatewayNotConfiguredError,
    );
  });

  it("refuses to send when NODE_ENV is absent, rather than assuming a laptop", async () => {
    setEnv("NODE_ENV", undefined);

    await expect(new ConsoleSmsGateway().sendOtp({ toE164: PHONE, code: CODE })).rejects.toThrow(
      SmsGatewayNotConfiguredError,
    );
    expect(allConsoleOutput()).toBe("");
  });

  it("prints nothing at all when it refuses in production", async () => {
    setEnv("NODE_ENV", "production");

    await new ConsoleSmsGateway().sendOtp({ toE164: PHONE, code: CODE }).catch(() => {});

    expect(allConsoleOutput()).toBe("");
  });
});

describe("no OTP and no phone number reaches a log on the production path", () => {
  beforeEach(() => setEnv("NODE_ENV", "production"));

  it("writes nothing to any console channel when no provider is configured", () => {
    setEnv("SMS_PROVIDER", undefined);

    expect(() => getSmsGateway()).toThrow();

    expect(allConsoleOutput()).toBe("");
  });

  it("writes nothing to any console channel when a real provider is selected", () => {
    setEnv("SMS_PROVIDER", "unifonic");

    getSmsGateway();

    expect(allConsoleOutput()).toBe("");
  });

  it("keeps the phone number and the code out of the thrown error message", async () => {
    setEnv("SMS_PROVIDER", undefined);

    const messages: string[] = [];
    try {
      getSmsGateway();
    } catch (error) {
      messages.push((error as Error).message);
    }
    await new ConsoleSmsGateway()
      .sendOtp({ toE164: PHONE, code: CODE })
      .catch((error: Error) => void messages.push(error.message));

    expect(messages).toHaveLength(2);
    for (const message of messages) {
      expect(message).not.toContain(PHONE);
      expect(message).not.toContain(CODE);
    }
  });
});
