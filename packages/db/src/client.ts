import { sql as rawSql } from "drizzle-orm";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres, { type Sql } from "postgres";

import * as schema from "./schema";

export type Schema = typeof schema;
export type Db = PostgresJsDatabase<Schema>;
/** The transaction handle `withRole`/`withOps` hand to your callback. */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export type AppRole = "host_owner" | "partner_admin" | "worker" | "ops";

function connectionString(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "[@foumn/db] DATABASE_URL is not set. Copy .env.example (repo root) to .env and set it.",
    );
  }
  return url;
}

/**
 * Supabase exposes three ports and they are NOT interchangeable for us:
 *
 *  - `:5432` direct            — full Postgres, session-level features, IPv6 only
 *                                (or the paid IPv4 add-on). Use for migrations,
 *                                `drizzle-kit`, seeds and pgTAP.
 *  - `:6543` transaction pooler — Supavisor in transaction mode. The right choice
 *                                for serverless/edge request paths, BUT prepared
 *                                statements must be disabled, and anything that
 *                                relies on session state outside a transaction
 *                                breaks.
 *  - `:5432` session pooler     — Supavisor in session mode, IPv4 friendly.
 *
 * `withRole()` sets its GUCs with `set_config(..., true)` — transaction-local —
 * so the transaction pooler is safe: the role/identity dies with the COMMIT and
 * can never leak into the next request that borrows the same backend. A plain
 * `SET` (session-local) would leak across tenants here; that is why the helper
 * below is the only sanctioned entry point.
 */
function isTransactionPooler(url: string): boolean {
  return url.includes(":6543") || /[?&]pgbouncer=true/.test(url);
}

// ---------------------------------------------------------------------------
// Boot guard: the request path must not be exempt from row level security
// ---------------------------------------------------------------------------

/**
 * Measured on the live instance (2026-09-20), `select count(*) from
 * turnover_tasks` with no `app.*` GUC set at all:
 *
 *   - as the table owner      -> 11 rows  (all 81 RLS policies bypassed)
 *   - as the application role -> 0 rows   (deny-by-default holds)
 *
 * Postgres has **three** ways out of row level security, and they are
 * independent of each other:
 *
 *   1. `rolsuper`      — a superuser is exempt on every table.
 *   2. table ownership — the owner is exempt on the tables it owns
 *                        (unless `alter table ... force row level security`).
 *   3. `rolbypassrls`  — the `BYPASSRLS` role attribute. Owns nothing, is not
 *                        a superuser, and still skips every policy.
 *
 * A request path that connects as any of the three voids the policies
 * **silently**: no error, no warning, no log line. Nothing else in the system
 * notices. So the request path refuses to start instead.
 */

/** The table the probe asks about: the one that carries tenant-scoped task rows. */
const CORE_TENANT_TABLE = "public.turnover_tasks";

/** What the boot probe learned about the role behind `DATABASE_URL`. */
export interface PrivilegeProbe {
  /** `current_user` as Postgres reports it, e.g. `foumn_app.ibrahim`. */
  currentUser: string;
  /** `pg_roles.rolsuper` — a superuser is exempt from RLS on every table. */
  isSuperuser: boolean;
  /** `pg_roles.rolbypassrls` — the BYPASSRLS attribute, exempt on every table. */
  bypassesRls: boolean;
  /** True when `current_user` is, or is a member of, the owner of the core table. */
  ownsCoreTable: boolean;
}

/**
 * The whole decision, as a pure function: no socket, no pool, no environment.
 * That is the point — the rule that protects tenant isolation is provable by a
 * unit test rather than by a live database nobody runs in CI.
 *
 * Throws with a message that names the offending role, the reason, and the fix.
 * Every factual claim the message makes about the rest of the repo is pinned by
 * a test in client.test.ts, because a message that misdirects is worse than a
 * terse one: the reader follows it and changes the wrong variable.
 */
export function assertLeastPrivilege(probe: PrivilegeProbe): void {
  const reasons: string[] = [];
  if (probe.ownsCoreTable) {
    reasons.push(`it owns ${CORE_TENANT_TABLE}`);
  }
  if (probe.isSuperuser) {
    reasons.push("it is a superuser (pg_roles.rolsuper)");
  }
  if (probe.bypassesRls) {
    reasons.push("it carries the BYPASSRLS attribute (pg_roles.rolbypassrls)");
  }
  if (reasons.length === 0) {
    return;
  }

  throw new Error(
    `[@foumn/db] Refusing to serve requests as "${probe.currentUser}": ` +
      `${reasons.join("; ")}. ` +
      "Postgres exempts a table's owner, any superuser, and any role carrying " +
      "BYPASSRLS from row level security, so every RLS policy would be bypassed " +
      "silently — no error, no warning, and tenant isolation gone while the app " +
      "looks healthy. " +
      "Fix: point DATABASE_URL at the least-privilege application role " +
      "(`foumn_app.<tenant>`, transaction pooler port 6543), not at the owner. " +
      "The owner role belongs in DIRECT_URL (port 5432), which drizzle-kit and " +
      "scripts/apply-sql.mjs, scripts/provision.mjs and scripts/pgtap.mjs read " +
      "deliberately and legitimately — none of them import this module, so none " +
      "of them are affected by this guard. " +
      "There is no opt-out: the seed script writes through withOps() on " +
      "DATABASE_URL on purpose, so seeding exercises the real policies instead of " +
      "stepping around them. A seed that fails here is a missing grant to fix, not " +
      "a guard to switch off. " +
      "(‏وجّه DATABASE_URL إلى دور التطبيق لا إلى المالك — المالك يُبطل كل سياسات RLS بصمت.)",
  );
}

/** Normalises the probe row postgres.js returns. Fails closed on anything unreadable. */
export function parsePrivilegeProbe(row: unknown): PrivilegeProbe {
  if (row === null || typeof row !== "object") {
    throw new Error(
      "[@foumn/db] the least-privilege boot check returned no row. Cannot prove the " +
        "request path runs as a non-owner role, so it will not start. " +
        "Check that DATABASE_URL reaches the database at all.",
    );
  }

  const raw = row as Record<string, unknown>;
  const currentUser = typeof raw.role_name === "string" ? raw.role_name.trim() : "";
  if (currentUser === "") {
    throw new Error(
      "[@foumn/db] the least-privilege boot check returned a row with no role_name. " +
        "Cannot prove the request path runs as a non-owner role, so it will not start.",
    );
  }

  return {
    currentUser,
    isSuperuser: readFlag(raw, "is_superuser"),
    bypassesRls: readFlag(raw, "bypasses_rls"),
    ownsCoreTable: readFlag(raw, "owns_core_table"),
  };
}

/**
 * An **absent** column means the probe SQL and this parser have drifted apart.
 * Reading that as `false` would wave an owner connection through and boot green
 * with RLS switched off — the precise failure this guard exists to catch — so
 * it is an error. An explicit SQL NULL is different: the role is simply missing
 * from `pg_roles`, or the core table does not exist yet. That is not evidence
 * of privilege, so it reads as `false`.
 */
function readFlag(row: Record<string, unknown>, column: string): boolean {
  if (!(column in row)) {
    throw new Error(
      `[@foumn/db] the least-privilege boot check returned no "${column}" column. ` +
        "The probe query and its parser have drifted apart; refusing to start rather " +
        "than assume the request path is unprivileged.",
    );
  }
  return row[column] === true;
}

/**
 * Wraps a probe so the database is asked **once**, not once per query.
 *
 * The two failure modes are deliberately not the same:
 *
 *  - the **probe** rejected (dropped connection, timeout) — nothing was
 *    learned, so the verdict is not cached and the next call asks again. A
 *    blip during boot must not permanently poison the pool.
 *  - the probe answered and the **verdict** was "exempt from RLS" — that is a
 *    stable fact about the configured role. It is cached, so a misconfigured
 *    deployment fails fast on every request instead of re-querying `pg_roles`
 *    for each one.
 *
 * Which is why the rejection handler is the second argument to `then` rather
 * than a trailing `catch`: it sees only the probe's own rejection, never the
 * throw from `assertLeastPrivilege`.
 */
export function createLeastPrivilegeGuard(
  probe: () => Promise<PrivilegeProbe>,
): () => Promise<void> {
  let settled: Promise<void> | undefined;

  return () => {
    if (!settled) {
      settled = probe().then(assertLeastPrivilege, (error: unknown) => {
        settled = undefined;
        throw error;
      });
    }
    return settled;
  };
}

/**
 * `to_regclass` yields NULL before the schema exists, which collapses to
 * `owns_core_table = false` — so a fresh database boots instead of dying on a
 * missing table. `pg_has_role(..., 'USAGE')` rather than a plain
 * `relowner = current_user`: inheriting the owner role is just as exempt.
 *
 * `rolsuper` and `rolbypassrls` are read off `current_user`'s own catalog row
 * and not through `pg_has_role`, because role *attributes* — unlike privileges
 * — are never inherited: a member of a BYPASSRLS role only gets the attribute
 * after an explicit `SET ROLE`, which nothing here does.
 *
 * The alias is `role_name`, not `current_user`. `AS current_user` does parse —
 * Postgres allows a reserved keyword as an AS-label — but naming a result
 * column after a built-in niladic function invites a misreading of the row
 * shape, and the guard's whole value is that nobody misreads it.
 *
 * ⚠️ This runs on the **raw** client, never the gated one from
 * `gateSqlClient`: the gate defers every query until the guard resolves, and
 * the guard resolves only once this query has run.
 */
async function probePrivileges(raw: Sql): Promise<PrivilegeProbe> {
  const rows = await raw`
    select
      current_user::text as role_name,
      (select r.rolsuper from pg_catalog.pg_roles r where r.rolname = current_user)
        as is_superuser,
      (select r.rolbypassrls from pg_catalog.pg_roles r where r.rolname = current_user)
        as bypasses_rls,
      coalesce((
        select pg_catalog.pg_has_role(current_user, c.relowner, 'USAGE')
        from pg_catalog.pg_class c
        where c.oid = to_regclass(${CORE_TENANT_TABLE})
      ), false) as owns_core_table
  `;
  return parsePrivilegeProbe(rows[0]);
}

// ---------------------------------------------------------------------------
// The gate: every query out of this module waits for the guard
// ---------------------------------------------------------------------------

/**
 * Hanging the guard off `withRole()` alone left a hole big enough to walk
 * through: apps/web's `src/lib/session.ts` calls `db()` directly to resolve a
 * signed-in user's role, so those two queries never met the guard at all. The
 * stated goal — "the request path refuses to boot on an owner connection" —
 * was simply untrue for that path.
 *
 * So the guard moved down to the one object every path shares: the postgres.js
 * client handed to drizzle. `db()`, `withRole()` and `withOps()` all send their
 * queries through it, so all three are covered by construction and a fourth
 * entry point added later is covered without anyone remembering to opt in.
 *
 * This works because postgres.js queries are **lazy**: `Query.handle()` — the
 * call that actually puts bytes on the socket — runs from `then`/`catch`/
 * `finally`/`execute`, never from the constructor. The gate intercepts exactly
 * those, awaits `guard()` first, and only then lets the query resolve. A
 * refused guard means the query is never sent at all.
 *
 * The only consumer of the gated client is drizzle-orm/postgres-js, which uses
 * `client.unsafe(text, params)`, `.values()` on the result, and `client.begin`
 * (see node_modules/drizzle-orm/postgres-js/session.js). The raw client is not
 * exported from this package, so no other shape can reach the socket.
 */
export function gateSqlClient<T extends object>(target: T, guard: () => Promise<void>): T {
  const gateResult = (value: unknown): unknown =>
    isPendingQuery(value) ? gatePendingQuery(value, guard) : value;

  return new Proxy(target, {
    // The tagged-template call itself: sql`select ...` builds a lazy Query.
    apply(fn, thisArg, args: unknown[]) {
      const callable = fn as unknown as (...a: unknown[]) => unknown;
      return gateResult(Reflect.apply(callable, thisArg, args));
    },
    get(owner, prop) {
      const value = Reflect.get(owner, prop, owner);
      if (typeof value !== "function" || prop === "constructor") {
        return value;
      }
      const method = value as (...a: unknown[]) => unknown;

      // Only the query factories are wrapped. `end`, `listen` and friends also
      // return promises, and wrapping *those* would make shutting the pool down
      // wait on — and fail with — the very guard that refused the boot.
      if (prop === "unsafe" || prop === "file") {
        return (...args: unknown[]) => gateResult(method.apply(owner, args));
      }

      // `begin`/`reserve` take a connection and start work the instant they
      // are called — there is no lazy handle to intercept later, so the guard
      // has to be awaited up front. Awaiting *before* the call also keeps the
      // probe from deadlocking behind a connection this call would reserve.
      if (prop === "begin" || prop === "reserve") {
        return async (...args: unknown[]) => {
          await guard();
          return method.apply(owner, args);
        };
      }

      return (...args: unknown[]) => method.apply(owner, args);
    },
  }) as T;
}

/**
 * postgres.js query methods that put bytes on the socket the moment they are
 * called (`Query.handle()` from inside `cursor`/`readable`/`writable`), and
 * whose return shape cannot be deferred behind a promise.
 */
const STREAMING_ENTRY_POINTS: ReadonlySet<string | symbol> = new Set([
  "cursor",
  "readable",
  "writable",
  "stream",
]);

/** A postgres.js `Query`: a lazy thenable that only hits the socket when settled. */
function isPendingQuery(value: unknown): value is object {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { then?: unknown }).then === "function"
  );
}

function gatePendingQuery<Q extends object>(query: Q, guard: () => Promise<void>): Q {
  const gated: Q = new Proxy(query, {
    get(target, prop) {
      if (prop === "then" || prop === "catch" || prop === "finally") {
        // `guard().then(() => target)` hands the raw query to the promise
        // resolution procedure, which is the first and only thing that calls
        // `target.then` — i.e. the query is sent after the guard passes, and
        // never at all if it does not.
        return (...args: unknown[]) => {
          const waited: Promise<unknown> = guard().then(() => target as PromiseLike<unknown>);
          const settle = waited[prop] as (...a: unknown[]) => unknown;
          return settle.apply(waited, args);
        };
      }

      // postgres.js' `.execute()` means "start now, await later". Starting now
      // is exactly what the gate forbids, so it becomes a no-op: the query
      // still runs the moment it is awaited — behind the guard.
      if (prop === "execute") {
        return () => gated;
      }

      // `.forEach()` calls `Query.handle()` itself, so there is no later
      // moment to intercept — the guard has to be awaited before the call.
      if (prop === "forEach") {
        return async (...args: unknown[]) => {
          await guard();
          return (Reflect.get(target, prop, target) as (...a: unknown[]) => unknown).apply(
            target,
            args,
          );
        };
      }

      // The streaming entry points also start the query themselves, and each
      // returns a different shape (async iterable, stream, promise) that
      // cannot be deferred without changing its contract. Nothing in this
      // repo uses them — and a silent bypass is exactly the failure this gate
      // exists to prevent — so they are refused rather than waved through.
      if (STREAMING_ENTRY_POINTS.has(prop)) {
        return () => {
          throw new Error(
            `[@foumn/db] .${String(prop)}() is not available on the shared client: it starts ` +
              "the query before the least-privilege guard has run, which is how an " +
              "RLS-exempt connection would slip past. Use withRole()/withOps(), or open a " +
              "dedicated postgres.js connection for the streaming job.",
          );
        };
      }

      const value = Reflect.get(target, prop, target);
      if (typeof value !== "function" || prop === "constructor") {
        return value;
      }
      const method = value as (...a: unknown[]) => unknown;
      return (...args: unknown[]) => {
        const result = method.apply(target, args);
        // `.values()`, `.raw()` and `.simple()` return the query itself. Hand
        // back the proxy, or the very next `await` would step around the gate.
        return result === target ? gated : result;
      };
    },
  }) as Q;
  return gated;
}

// ---------------------------------------------------------------------------
// The shared pool
// ---------------------------------------------------------------------------

interface Pool {
  /** Ungated — for the boot probe only, which is what the gate waits on. */
  raw: Sql;
  /** Memoised per pool: asked once, not once per query. */
  guard: () => Promise<void>;
}

let _pool: Pool | undefined;
let _db: Db | undefined;

function pool(): Pool {
  if (!_pool) {
    const url = connectionString();
    const raw = postgres(url, {
      max: Number(process.env.DATABASE_POOL_MAX ?? 10),
      idle_timeout: 20,
      connect_timeout: 10,
      // PgBouncer/Supavisor transaction mode cannot carry named prepared
      // statements across pooled backends — postgres.js must send plain queries.
      prepare: !isTransactionPooler(url),
    });
    _pool = { raw, guard: createLeastPrivilegeGuard(() => probePrivileges(raw)) };
  }
  return _pool;
}

/**
 * Builds the drizzle instance over a **gated** client. Exported so the unit
 * test can prove the wiring with a fake socket: that `db().select()`,
 * `db().execute()` and `db().transaction()` all stop at the guard.
 */
export function createGatedDb(raw: Sql, guard: () => Promise<void>): Db {
  return drizzle(gateSqlClient(raw, guard), { schema });
}

/**
 * The drizzle instance for this process. Every query it sends passes the
 * least-privilege guard first (see `gateSqlClient`), including direct reads
 * that do not go through `withRole` — but a direct read still carries **no**
 * RLS identity, so the policies see no role and deny by default. Use
 * `withRole`/`withOps` for anything user-scoped.
 */
export function db(): Db {
  if (!_db) {
    const { raw, guard } = pool();
    _db = createGatedDb(raw, guard);
  }
  return _db;
}

/** Closes the shared connection pool. Call in test teardown and one-shot scripts. */
export async function closeDb(): Promise<void> {
  if (_pool) {
    // Ends the raw pool: `.end()` passes straight through the gate, so a
    // process that refused to boot can still shut down cleanly.
    await _pool.raw.end({ timeout: 5 });
    // The guard memoises a verdict about *this* pool's role. A new pool may be
    // opened against a different DATABASE_URL, so the verdict dies with the pool.
    _pool = undefined;
    _db = undefined;
  }
}

/**
 * Runs the boot guard now, once per pool, instead of waiting for the first
 * query to trigger it. Useful for a startup healthcheck that wants the refusal
 * up front rather than on the first request.
 */
export async function ensureLeastPrivilege(): Promise<void> {
  await pool().guard();
}

/**
 * Opens a transaction, sets the three session GUCs every RLS policy reads
 * through `current_app_role()` / `current_app_user()` / `current_app_org()`
 * (sql/002_roles_and_helpers.sql), then runs `fn` inside it. This is the
 * ONLY sanctioned entry point for request-scoped database access — calling
 * `db()` directly for anything that carries a user identity bypasses RLS
 * context (the policies will see no role set and deny by default, see
 * sql/010_rls_policies.sql, but relying on that as your safety net is a bug,
 * not a feature).
 *
 * `orgId` is a generic **scope id**, reused per role rather than adding a
 * fourth session variable (this matches the RLS policies 1:1):
 *   - `host_owner`    -> organizations.id (their own org)
 *   - `partner_admin` -> partners.id (their own partner/company)
 *   - `worker`        -> workers.id (their own worker row)
 *   - `ops`           -> null; ops policies check the role only
 *
 * `set_config(..., true)` (not a literal `SET LOCAL`) is used so the values
 * are bound as query parameters, not string-interpolated into SQL.
 *
 * The least-privilege guard is not invoked here: it sits on the shared client
 * (`gateSqlClient`), so the `begin` below already waits on it — and so does
 * every direct `db()` call that never comes through this function.
 */
export async function withRole<T>(
  role: AppRole,
  userId: string,
  orgId: string | null,
  fn: (tx: Tx) => Promise<T>,
): Promise<T> {
  return db().transaction(async (tx) => {
    await tx.execute(rawSql`select set_config('app.role', ${role}, true)`);
    await tx.execute(rawSql`select set_config('app.user_id', ${userId}, true)`);
    await tx.execute(rawSql`select set_config('app.org_id', ${orgId ?? ""}, true)`);
    return fn(tx);
  });
}

/** Convenience wrapper for internal ops-console / cron code paths: full access, still audited via `actorId`. */
export async function withOps<T>(actorId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withRole("ops", actorId, null, fn);
}
