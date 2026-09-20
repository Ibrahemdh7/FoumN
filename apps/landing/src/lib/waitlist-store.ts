import type { WaitlistInput } from "./waitlist-schema";

/**
 * Durable storage for landing-page waitlist signups — ⟨`wl-01`⟩ ⟨`wl-02`⟩ ⟨`wl-03`⟩.
 *
 * WHY THIS FILE EXISTS
 * --------------------
 * The route handler used to append signups to `.data/waitlist.jsonl` on the
 * container filesystem. CranL Applications has **no persistent disks**
 * (infra/cranl/CONSTRAINTS.md), so every deploy and every restart erased the
 * one and only output of the page. This module puts them in Postgres instead.
 *
 * WHY REST AND NOT `@foumn/db`
 * ----------------------------
 * `apps/landing` deliberately has no dependency on `@foumn/db` (see
 * apps/landing/README.md — it is a static marketing site, and pulling Drizzle
 * plus the whole schema into it is an architectural change of its own). So we
 * talk to Supabase over its PostgREST endpoint with the built-in `fetch`:
 * **no new dependency**, and the boundary stays a single function.
 *
 * SECRETS
 * -------
 * `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are read server-side only —
 * never `NEXT_PUBLIC_*`, because the service-role key bypasses RLS entirely.
 * Neither value is ever logged, and neither is any request or response body.
 *
 * NO PERSONAL DATA IN LOGS
 * ------------------------
 * CranL forwards stdout/stderr to its platform log store. A name plus a Saudi
 * mobile number there is an unintended personal-data store (PDPL), so this
 * module logs *shapes* only: an outcome word, an HTTP status, an error class
 * name, and the names (never values) of missing env vars. In particular the
 * PostgREST error body is **never read and never logged** — its `details`
 * field quotes the offending row values verbatim
 * (`Key (phone)=(+9665…) already exists.`).
 *
 * TIME
 * ----
 * Nothing here computes a window, slack or SLA deadline, so nothing needs
 * `packages/core/src/time/riyadh.ts`: the row's `created_at` is an absolute
 * instant set by Postgres `now()` (timestamptz, zone-free), and rendering it
 * in Asia/Riyadh is a read-side concern in `apps/web`. The one duration below
 * is a transport timeout, not a business window.
 */

/** The PostgREST resource this module writes to. */
export const WAITLIST_TABLE = "waitlist_signups";

/** Transport timeout. Not a business window — no Riyadh calendar involved. */
export const WAITLIST_REQUEST_TIMEOUT_MS = 8_000;

const URL_VAR = "SUPABASE_URL";
const KEY_VAR = "SUPABASE_SERVICE_ROLE_KEY";

export type WaitlistStoreEnv = Record<string, string | undefined>;

export interface WaitlistStoreOptions {
  /** Defaults to `process.env`. Injected in tests so nothing is mutated. */
  env?: WaitlistStoreEnv;
  /** Defaults to the global `fetch`. Injected in tests. */
  fetchImpl?: typeof fetch;
}

export type WaitlistSaveResult =
  /** The signup is in Postgres — either newly inserted, or already there. */
  | { ok: true; outcome: "inserted" | "duplicate" }
  /** Env vars absent. Loud on purpose: never report success in this state. */
  | { ok: false; reason: "not_configured"; missing: string[] }
  /** Reached PostgREST, which refused the write. */
  | { ok: false; reason: "rejected"; status: number }
  /** Never reached PostgREST (DNS, TLS, timeout, connection reset). */
  | { ok: false; reason: "unreachable" };

type StoreConfig = { restUrl: string; key: string };

function readConfig(env: WaitlistStoreEnv): StoreConfig | { missing: string[] } {
  const missing: string[] = [];

  const rawUrl = env[URL_VAR]?.trim();
  if (!rawUrl) missing.push(URL_VAR);

  const key = env[KEY_VAR]?.trim();
  if (!key) missing.push(KEY_VAR);

  if (missing.length > 0 || !rawUrl || !key) return { missing };

  return {
    restUrl: `${rawUrl.replace(/\/+$/, "")}/rest/v1/${WAITLIST_TABLE}`,
    key,
  };
}

/**
 * `05XXXXXXXX` / `9665XXXXXXXX` / `+9665XXXXXXXX` all describe the same
 * person, so they are stored in one canonical E.164 shape — otherwise the
 * `unique (phone)` constraint on the table lets the same visitor in three
 * times. An unrecognised shape is returned unchanged: `waitlistSchema` has
 * already rejected it, and silently inventing digits would be worse than
 * letting the database's own constraint speak.
 */
export function normalizeSaudiMobile(phone: string): string {
  const trimmed = phone.trim();
  if (!/^(?:\+?966|0)5\d{8}$/.test(trimmed)) return trimmed;

  const digits = trimmed.replace(/^\+/, "");
  const national = digits.startsWith("966") ? digits.slice(3) : digits.replace(/^0/, "");
  return `+966${national}`;
}

/** Shape-only log line. Never carries a value from the signup or the env. */
function report(event: string, detail?: Record<string, string | number>): void {
  const suffix = detail
    ? " " +
      Object.entries(detail)
        .map(([k, v]) => `${k}=${v}`)
        .join(" ")
    : "";
  console.error(`[waitlist] ${event}${suffix}`);
}

/**
 * Persist one validated signup.
 *
 * Returns a discriminated result rather than throwing: the caller has to
 * decide what the visitor sees, and ⟨`wl-03`⟩ is precisely the bug where a
 * failure was swallowed and reported as success.
 */
export async function saveWaitlistSignup(
  signup: WaitlistInput,
  options: WaitlistStoreOptions = {},
): Promise<WaitlistSaveResult> {
  const env = options.env ?? process.env;
  const doFetch = options.fetchImpl ?? globalThis.fetch;

  const config = readConfig(env);
  if ("missing" in config) {
    // Loud, not silent: names only, never values.
    report("storage is not configured — signups cannot be stored", {
      missing: config.missing.join(","),
    });
    return { ok: false, reason: "not_configured", missing: config.missing };
  }

  const row = {
    name: signup.name,
    phone: normalizeSaudiMobile(signup.phone),
    city: signup.city,
    units: signup.units,
    role: signup.role,
  };

  let response: Response;
  try {
    response = await doFetch(config.restUrl, {
      method: "POST",
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        "Content-Type": "application/json",
        // return=minimal: do not echo the inserted row back — the response
        // body would then hold the phone number for no reason at all.
        Prefer: "return=minimal",
      },
      body: JSON.stringify(row),
      signal: AbortSignal.timeout(WAITLIST_REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (error) {
    // Only the error's CLASS. Transport errors routinely quote the request
    // (and therefore the signup) in their message.
    report("storage unreachable", {
      error: error instanceof Error ? error.name : "unknown",
    });
    return { ok: false, reason: "unreachable" };
  }

  // The body is deliberately never read — PostgREST error payloads quote the
  // offending row values. Release it so the socket is not pinned.
  void discardBody(response);

  if (response.status === 409) {
    // Unique violation on `phone`: this visitor is already on the list, which
    // is the outcome they asked for. Not an error.
    report("duplicate signup ignored", { status: response.status });
    return { ok: true, outcome: "duplicate" };
  }

  if (!response.ok) {
    report("storage rejected the signup", { status: response.status });
    return { ok: false, reason: "rejected", status: response.status };
  }

  return { ok: true, outcome: "inserted" };
}

async function discardBody(response: Response): Promise<void> {
  try {
    await response.body?.cancel();
  } catch {
    // Cancelling a body that is already settled is not a failure worth
    // surfacing — and must not turn a stored signup into a reported error.
  }
}
