import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getActiveRole, getActiveRoleFromUserId, resolveActiveRole } from "./session";

/**
 * Guards `resolveActiveRole` — the single function that turns a verified
 * Supabase Auth user id into the `{ role, scopeId }` pair every `withRole()`
 * transaction and `src/middleware.ts`'s `guardRoute` depend on.
 *
 * Why this file exists: the function used to run two direct `db()` reads
 * against `memberships` and `workers`. `db()` carries no RLS identity, so the
 * moment `DATABASE_URL` correctly pointed at the least-privilege application
 * role those reads returned zero rows, the function returned `null` for
 * everyone, and **every login was rejected**. It now calls one narrow
 * `SECURITY DEFINER` function (`fn_resolve_active_role()`,
 * packages/db/sql/022_function_resolve_active_role.sql). These tests pin the
 * new shape so that failure mode cannot come back silently:
 *
 *   1. `db().execute()` resolves to a **RowList array**, not a
 *      `{ rows: [...] }` envelope (postgres.js, not node-postgres).
 *   2. Every branch fails **closed** — no rows, no known role, or a missing
 *      scope yields `null`, never a guessed or default role.
 *   3. The role/scope map matches the RLS policies exactly.
 *
 * No database is contacted: `@foumn/db` is stubbed below.
 */

/**
 * `vi.mock` is hoisted above every `const` in this module, so any binding its
 * factory closes over must be created by `vi.hoisted` — a plain `const` would
 * still sit in its temporal dead zone when the factory runs.
 */
const { executeMock, getServerUserMock, isSessionExpiredForRoleMock } = vi.hoisted(() => ({
  executeMock: vi.fn(),
  getServerUserMock: vi.fn(),
  isSessionExpiredForRoleMock: vi.fn(),
}));

/**
 * session.ts reaches only `db()` at runtime (`AppRole` is a type and erases),
 * so a one-key stub is enough — and it keeps the real packages/db client,
 * which opens a postgres.js pool from `DATABASE_URL` on first use, out of this
 * process entirely.
 */
vi.mock("@foumn/db", () => ({
  db: () => ({ execute: executeMock }),
}));

/**
 * src/lib/auth.ts pulls in `next/headers` and `@supabase/ssr` at module load;
 * neither has any part in role resolution and both want a request lifecycle
 * that does not exist under `environment: "node"`. `isSessionExpiredForRole`
 * is stubbed rather than re-exported from the original because importing the
 * original would drag that graph back in — its own behaviour is unchanged by
 * this work and is not what this file tests.
 */
vi.mock("./auth", () => ({
  getServerUser: getServerUserMock,
  isSessionExpiredForRole: isSessionExpiredForRoleMock,
}));

const USER_ID = "11111111-1111-4111-8111-111111111111";
const ORG_ID = "22222222-2222-4222-8222-222222222222";
const WORKER_ID = "33333333-3333-4333-8333-333333333333";
const PARTNER_ID = "44444444-4444-4444-8444-444444444444";

const dialect = new PgDialect();

/** Renders the drizzle `SQL` object handed to `db().execute()` into text + bound params. */
function renderedQuery(call: unknown): { text: string; params: unknown[] } {
  const query = dialect.sqlToQuery(call as SQL);
  return { text: query.sql, params: query.params as unknown[] };
}

/** The one argument of the single `execute()` call made during a resolve. */
function onlyQuery(): { text: string; params: unknown[] } {
  expect(executeMock).toHaveBeenCalledTimes(1);
  return renderedQuery(executeMock.mock.calls[0]?.[0]);
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("resolveActiveRole — the wire shape of db().execute()", () => {
  it("reads the row array postgres.js returns, not a { rows } envelope", async () => {
    // drizzle's postgres-js driver resolves `execute()` to a RowList, which IS
    // an array. Indexing `.rows` on it would be `undefined` and would fail
    // closed for every user — the exact outage this file exists to prevent.
    executeMock.mockResolvedValue([{ role: "ops", scope_id: null }]);

    await expect(resolveActiveRole(USER_ID)).resolves.toEqual({
      userId: USER_ID,
      role: "ops",
      scopeId: null,
    });
  });

  it("a node-postgres style { rows: [...] } envelope resolves to null, never throws", async () => {
    // Pins the failure direction if the driver is ever swapped: a wrong
    // envelope must degrade to "no role" (a login screen), not a 500 — and
    // this test turns red, which is the point.
    executeMock.mockResolvedValue({ rows: [{ role: "ops", scope_id: null }] });

    await expect(resolveActiveRole(USER_ID)).resolves.toBeNull();
  });

  it("calls fn_resolve_active_role once, binding the user id as a parameter", async () => {
    executeMock.mockResolvedValue([{ role: "ops", scope_id: null }]);

    await resolveActiveRole(USER_ID);

    const { text, params } = onlyQuery();
    expect(text).toContain("fn_resolve_active_role");
    // Bound, never interpolated.
    expect(params).toEqual([USER_ID]);
    expect(text).not.toContain(USER_ID);
  });

  it("never reads memberships or workers directly (they are RLS-denied without identity)", async () => {
    executeMock.mockResolvedValue([{ role: "host_owner", scope_id: ORG_ID }]);

    await resolveActiveRole(USER_ID);

    const { text } = onlyQuery();
    expect(text).not.toMatch(/\bfrom\s+memberships\b/i);
    expect(text).not.toMatch(/\bfrom\s+workers\b/i);
  });
});

describe("resolveActiveRole — role and scope map", () => {
  it("gives ops no scope: its policies check the role alone", async () => {
    executeMock.mockResolvedValue([{ role: "ops", scope_id: null }]);

    await expect(resolveActiveRole(USER_ID)).resolves.toEqual({
      userId: USER_ID,
      role: "ops",
      scopeId: null,
    });
  });

  it("scopes a host_owner to their organizations.id", async () => {
    executeMock.mockResolvedValue([{ role: "host_owner", scope_id: ORG_ID }]);

    await expect(resolveActiveRole(USER_ID)).resolves.toEqual({
      userId: USER_ID,
      role: "host_owner",
      scopeId: ORG_ID,
    });
  });

  /**
   * ⚠️ قرار مُثبَّت — لا «تُصلِحه» إلى `partner_id`.
   *
   * نطاق العامل هو `workers.id` لأن ذلك ما تقارنه السياسة فعلاً:
   * packages/db/sql/010_rls_policies.sql:204 — `workers_worker_select`
   * تفحص `current_app_role() = 'worker' and id = current_app_org()`،
   * وكذلك سياسات `turnover_tasks` عبر `assigned_worker_id`
   * و`fn_reveal_access_code` في 021. عاملٌ بنطاق شركته (`partner_id`)
   * يرى صفر مهام ولا يُكشف له كود باب أبداً.
   */
  it("scopes a worker to their own workers.id row — never to partner_id", async () => {
    executeMock.mockResolvedValue([{ role: "worker", scope_id: WORKER_ID }]);

    const active = await resolveActiveRole(USER_ID);

    expect(active).toEqual({ userId: USER_ID, role: "worker", scopeId: WORKER_ID });
    expect(active?.scopeId).not.toBe(PARTNER_ID);
  });

  it("carries the caller's userId through unchanged, for the audit trail", async () => {
    executeMock.mockResolvedValue([{ role: "worker", scope_id: WORKER_ID }]);

    await expect(resolveActiveRole(USER_ID)).resolves.toMatchObject({ userId: USER_ID });
  });
});

describe("resolveActiveRole — every branch fails closed", () => {
  it("returns null when the function answers with zero rows", async () => {
    // The "no role" answer: no membership at all, or the partner_admin case
    // that has no linkage table yet. Never a guess, never a default role.
    executeMock.mockResolvedValue([]);

    await expect(resolveActiveRole(USER_ID)).resolves.toBeNull();
  });

  it("returns null for a role that is not a member of app_role", async () => {
    // Drift between this file and packages/db's enum: an unknown role would
    // mint an ActiveRole no RLS policy matches.
    executeMock.mockResolvedValue([{ role: "admin", scope_id: ORG_ID }]);

    await expect(resolveActiveRole(USER_ID)).resolves.toBeNull();
  });

  it("returns null when the role column is not a string", async () => {
    for (const role of [null, undefined, 42, { role: "ops" }]) {
      executeMock.mockResolvedValue([{ role, scope_id: null }]);
      await expect(resolveActiveRole(USER_ID)).resolves.toBeNull();
    }
  });

  it("returns null for a scoped role that came back without a scope", async () => {
    for (const scope_id of [null, undefined, "", 7]) {
      executeMock.mockResolvedValue([{ role: "host_owner", scope_id }]);
      await expect(resolveActiveRole(USER_ID)).resolves.toBeNull();

      executeMock.mockResolvedValue([{ role: "worker", scope_id }]);
      await expect(resolveActiveRole(USER_ID)).resolves.toBeNull();
    }
  });

  it("reads only the first row when the function answers with several", async () => {
    executeMock.mockResolvedValue([
      { role: "ops", scope_id: null },
      { role: "worker", scope_id: WORKER_ID },
    ]);

    await expect(resolveActiveRole(USER_ID)).resolves.toEqual({
      userId: USER_ID,
      role: "ops",
      scopeId: null,
    });
  });
});

describe("getActiveRoleFromUserId — the entry point src/middleware.ts calls", () => {
  it("returns null for a signed-out request without querying at all", async () => {
    await expect(getActiveRoleFromUserId(null)).resolves.toBeNull();
    expect(executeMock).not.toHaveBeenCalled();
  });

  it("treats an empty user id as signed out, without querying", async () => {
    await expect(getActiveRoleFromUserId("")).resolves.toBeNull();
    expect(executeMock).not.toHaveBeenCalled();
  });

  it("delegates a real user id to resolveActiveRole and returns its answer", async () => {
    executeMock.mockResolvedValue([{ role: "host_owner", scope_id: ORG_ID }]);

    await expect(getActiveRoleFromUserId(USER_ID)).resolves.toEqual({
      userId: USER_ID,
      role: "host_owner",
      scopeId: ORG_ID,
    });
    expect(onlyQuery().params).toEqual([USER_ID]);
  });

  it("propagates the null that a missing role produces, so guardRoute sees no role", async () => {
    executeMock.mockResolvedValue([]);

    await expect(getActiveRoleFromUserId(USER_ID)).resolves.toBeNull();
  });
});

describe("getActiveRole — unchanged contract over the resolved role", () => {
  it("returns null for a signed-out session without querying", async () => {
    getServerUserMock.mockResolvedValue(null);

    await expect(getActiveRole()).resolves.toBeNull();
    expect(executeMock).not.toHaveBeenCalled();
  });

  it("returns the resolved role for a live session", async () => {
    getServerUserMock.mockResolvedValue({
      id: USER_ID,
      phone: "+966500000000",
      authenticatedAt: new Date("2026-09-20T06:00:00.000Z"),
    });
    executeMock.mockResolvedValue([{ role: "host_owner", scope_id: ORG_ID }]);
    isSessionExpiredForRoleMock.mockReturnValue(false);

    await expect(getActiveRole()).resolves.toEqual({
      userId: USER_ID,
      role: "host_owner",
      scopeId: ORG_ID,
    });
  });

  it("asks isSessionExpiredForRole with isWorker derived from the resolved role", async () => {
    getServerUserMock.mockResolvedValue({
      id: USER_ID,
      phone: "+966500000000",
      authenticatedAt: new Date("2026-09-20T06:00:00.000Z"),
    });
    executeMock.mockResolvedValue([{ role: "worker", scope_id: WORKER_ID }]);
    isSessionExpiredForRoleMock.mockReturnValue(false);

    await getActiveRole();

    expect(isSessionExpiredForRoleMock).toHaveBeenCalledWith(
      new Date("2026-09-20T06:00:00.000Z"),
      true,
      expect.any(Date),
    );
  });

  it("returns null when the narrower non-worker TTL has expired", async () => {
    getServerUserMock.mockResolvedValue({
      id: USER_ID,
      phone: "+966500000000",
      authenticatedAt: new Date("2026-01-01T00:00:00.000Z"),
    });
    executeMock.mockResolvedValue([{ role: "host_owner", scope_id: ORG_ID }]);
    isSessionExpiredForRoleMock.mockReturnValue(true);

    await expect(getActiveRole()).resolves.toBeNull();
    expect(isSessionExpiredForRoleMock).toHaveBeenCalledWith(
      new Date("2026-01-01T00:00:00.000Z"),
      false,
      expect.any(Date),
    );
  });
});
