import { sql as rawSql } from "drizzle-orm";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres, { type Sql } from "postgres";

import * as schema from "./schema";

export type Schema = typeof schema;
export type Db = PostgresJsDatabase<Schema>;
/** The transaction handle `withRole`/`withOps` hand to your callback. */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export type AppRole = "host_owner" | "partner_admin" | "worker" | "ops";

let _client: Sql | undefined;
let _db: Db | undefined;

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

/** Lazily-created shared postgres.js pool — never call this directly from request code, use `withRole`/`withOps`. */
function client(): Sql {
  if (!_client) {
    const url = connectionString();
    _client = postgres(url, {
      max: Number(process.env.DATABASE_POOL_MAX ?? 10),
      idle_timeout: 20,
      connect_timeout: 10,
      // PgBouncer/Supavisor transaction mode cannot carry named prepared
      // statements across pooled backends — postgres.js must send plain queries.
      prepare: !isTransactionPooler(url),
    });
  }
  return _client;
}

/**
 * The raw drizzle instance, with no session role/identity applied. Only
 * `withRole`/`withOps` (below), migration scripts, and seed scripts should
 * touch this — every other read/write MUST go through `withRole` so RLS
 * applies (see sql/010_rls_policies.sql, sql/002_roles_and_helpers.sql).
 */
export function db(): Db {
  if (!_db) {
    _db = drizzle(client(), { schema });
  }
  return _db;
}

/** Closes the shared connection pool. Call in test teardown and one-shot scripts. */
export async function closeDb(): Promise<void> {
  if (_client) {
    await _client.end({ timeout: 5 });
    _client = undefined;
    _db = undefined;
  }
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
