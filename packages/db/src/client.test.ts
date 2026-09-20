import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { eq, sql as sqlTag } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";

import * as clientModule from "./client";
import {
  assertLeastPrivilege,
  createGatedDb,
  createLeastPrivilegeGuard,
  gateSqlClient,
  parsePrivilegeProbe,
  type PrivilegeProbe,
} from "./client";
import { memberships } from "./schema";

/**
 * The measurement that forced this guard (live instance, 2026-09-20):
 *
 *   select count(*) from turnover_tasks   -- no app.* GUCs set at all
 *     as the table owner      -> 11 rows   (all 81 RLS policies bypassed)
 *     as the application role -> 0 rows    (deny-by-default holds)
 *
 * Postgres exempts a table's owner from RLS. A request path that connects as
 * the owner therefore voids every policy *silently* — no error, no warning.
 * Everything below is pure: no socket, no database, no environment.
 */

const APP_ROLE: PrivilegeProbe = {
  currentUser: "foumn_app.ibrahim",
  isSuperuser: false,
  bypassesRls: false,
  ownsCoreTable: false,
};

const OWNER: PrivilegeProbe = {
  currentUser: "postgres.ibrahim",
  isSuperuser: false,
  bypassesRls: false,
  ownsCoreTable: true,
};

describe("assertLeastPrivilege", () => {
  it("rejects a role that owns the core tenant table", () => {
    expect(() => assertLeastPrivilege(OWNER)).toThrow(/owns .*turnover_tasks/i);
  });

  it("rejects a superuser role even when it owns nothing", () => {
    expect(() =>
      assertLeastPrivilege({ ...APP_ROLE, currentUser: "supabase_admin", isSuperuser: true }),
    ).toThrow(/superuser/i);
  });

  /**
   * The third exemption, and the one that is easiest to miss. Postgres has
   * *three* ways out of row level security: superuser, table owner, and the
   * `BYPASSRLS` role attribute. A login role granted `BYPASSRLS` owns nothing
   * and is not a superuser, so a guard that only checks the first two waves it
   * straight through — and it bypasses every policy on every table.
   */
  it("rejects a role carrying the BYPASSRLS attribute, even when it owns nothing and is not super", () => {
    expect(() =>
      assertLeastPrivilege({
        currentUser: "foumn_reporting",
        isSuperuser: false,
        bypassesRls: true,
        ownsCoreTable: false,
      }),
    ).toThrow(/bypassrls/i);
  });

  it("names rolbypassrls so the reader knows which catalog column proved it", () => {
    expect(() => assertLeastPrivilege({ ...APP_ROLE, bypassesRls: true })).toThrow(
      /rolbypassrls/,
    );
  });

  it("accepts an ordinary application role", () => {
    expect(() => assertLeastPrivilege(APP_ROLE)).not.toThrow();
  });

  it("names DATABASE_URL as the thing to change", () => {
    expect(() => assertLeastPrivilege(OWNER)).toThrow(/DATABASE_URL/);
  });

  it("names DIRECT_URL as the legitimate home for the owner role", () => {
    expect(() => assertLeastPrivilege(OWNER)).toThrow(/DIRECT_URL/);
  });

  it("states the reason — the owner is exempt from RLS", () => {
    expect(() => assertLeastPrivilege(OWNER)).toThrow(/row level security|RLS/i);
  });

  it("names the offending role so the reader knows which one connected", () => {
    expect(() => assertLeastPrivilege(OWNER)).toThrow(/postgres\.ibrahim/);
  });

  it("is not a vague 'permission denied'", () => {
    expect(guardMessage()).not.toMatch(/^permission denied/i);
    expect(guardMessage().length).toBeGreaterThan(80);
  });
});

/** The rejection message, as a plain string, for the assertions below. */
function guardMessage(probe: PrivilegeProbe = OWNER): string {
  try {
    assertLeastPrivilege(probe);
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error("assertLeastPrivilege did not throw for the probe under test");
}

/**
 * An error message that misdirects is worse than a terse one: the reader
 * follows it, changes the wrong variable, and concludes the guard is broken.
 * The message claims certain scripts read DIRECT_URL — so the claim itself is
 * pinned to the scripts on disk here, and breaks the build if either drifts.
 */
describe("the guard message is true about the rest of the repo", () => {
  const SCRIPTS_NAMED_IN_MESSAGE = ["apply-sql.mjs", "provision.mjs", "pgtap.mjs"];

  it("names the DIRECT_URL consumers by file, not by vague category", () => {
    const message = guardMessage();
    for (const script of SCRIPTS_NAMED_IN_MESSAGE) {
      expect(message).toContain(script);
    }
  });

  /** `process.env.DIRECT_URL ?? ...` or `env.DIRECT_URL ?? ...` — both forms are in use. */
  const PREFERS_DIRECT_URL = /(?:process\.)?env\.DIRECT_URL\s*\?\?\s*(?:process\.)?env\.DATABASE_URL/;

  it.each(SCRIPTS_NAMED_IN_MESSAGE)("%s really does read DIRECT_URL", async (script) => {
    const source = await readFile(new URL(`../scripts/${script}`, import.meta.url), "utf8");
    expect(source).toMatch(PREFERS_DIRECT_URL);
  });

  /**
   * The specific regression: apply-sql.mjs used to read DATABASE_URL, which
   * both contradicted the message above *and* applied migration-class SQL over
   * the application role on the transaction pooler.
   */
  it("apply-sql.mjs applies migration-class SQL over the owner connection", async () => {
    const source = await readFile(new URL("../scripts/apply-sql.mjs", import.meta.url), "utf8");
    expect(source).toMatch(PREFERS_DIRECT_URL);
    expect(source).not.toMatch(/const connectionString = process\.env\.DATABASE_URL;/);
  });
});

/**
 * The files are applied one at a time and each commits on its own, so a wrong
 * connection discovered at file 010 leaves a half-migrated database behind.
 * Both refusals below happen before the first file is opened, and both are
 * observed the only way that counts for a script: its exit code.
 */
describe("apply-sql.mjs refuses before it applies anything", () => {
  const script = fileURLToPath(new URL("../scripts/apply-sql.mjs", import.meta.url));

  function runScript(env: Record<string, string>) {
    return new Promise<{ code: number | null; stderr: string }>((resolve, reject) => {
      const child = execFile(
        process.execPath,
        [script],
        // A bare env: inheriting the developer's own DIRECT_URL would make
        // this test pass or fail depending on whose machine it runs on.
        { env: { PATH: process.env.PATH ?? "", ...env } },
        () => {},
      );
      let stderr = "";
      child.stderr?.on("data", (chunk: Buffer | string) => {
        stderr += String(chunk);
      });
      child.on("error", reject);
      child.on("close", (code) => resolve({ code, stderr }));
    });
  }

  it("exits non-zero and names DIRECT_URL when neither variable is set", async () => {
    const { code, stderr } = await runScript({});
    expect(code).toBe(1);
    expect(stderr).toContain("DIRECT_URL");
  });

  it("refuses the transaction pooler port, where only the app role lives", async () => {
    const { code, stderr } = await runScript({
      DATABASE_URL: "postgresql://foumn_app.ref:pw@aws-0-eu.pooler.supabase.com:6543/postgres",
    });
    expect(code).toBe(1);
    expect(stderr).toMatch(/6543/);
  });
});

describe("there is no way to switch the guard off", () => {
  it("exports no owner opt-in helper", () => {
    expect(Object.keys(clientModule)).not.toContain("isOwnerConnectionOptIn");
  });

  it("reads no owner opt-in environment variable", async () => {
    const source = await readFile(new URL("./client.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/FOUMN_DB_ALLOW_OWNER/);
  });

  it("says so in the message, so nobody goes looking for an escape hatch", () => {
    expect(guardMessage()).toMatch(/no opt-out|not be switched off/i);
  });
});

describe("parsePrivilegeProbe", () => {
  it("maps the snake_case row postgres.js returns", () => {
    expect(
      parsePrivilegeProbe({
        role_name: "foumn_app.ibrahim",
        is_superuser: false,
        bypasses_rls: false,
        owns_core_table: false,
      }),
    ).toEqual(APP_ROLE);
  });

  it("reads an owning superuser row as owning, super and bypassing", () => {
    expect(
      parsePrivilegeProbe({
        role_name: "postgres",
        is_superuser: true,
        bypasses_rls: true,
        owns_core_table: true,
      }),
    ).toEqual({
      currentUser: "postgres",
      isSuperuser: true,
      bypassesRls: true,
      ownsCoreTable: true,
    });
  });

  it("treats a null flag as false — a missing pg_roles row is not proof of ownership", () => {
    expect(
      parsePrivilegeProbe({
        role_name: "foumn_app.ibrahim",
        is_superuser: null,
        bypasses_rls: null,
        owns_core_table: null,
      }),
    ).toEqual(APP_ROLE);
  });

  /**
   * The dangerous direction. If a column alias in the probe SQL ever drifts,
   * a tolerant parser reads `undefined`, calls it `false`, and waves an owner
   * connection through — a green boot with RLS switched off. So an absent
   * flag column is an error, while an explicit SQL NULL stays `false`.
   */
  it("fails closed when a flag column is missing entirely", () => {
    expect(() =>
      parsePrivilegeProbe({ role_name: "postgres", is_superuser: false, bypasses_rls: false }),
    ).toThrow(/owns_core_table/);

    expect(() =>
      parsePrivilegeProbe({ role_name: "postgres", owns_core_table: false, bypasses_rls: false }),
    ).toThrow(/is_superuser/);

    expect(() =>
      parsePrivilegeProbe({ role_name: "postgres", is_superuser: false, owns_core_table: false }),
    ).toThrow(/bypasses_rls/);
  });

  it("fails closed when the row carries no role name", () => {
    expect(() =>
      parsePrivilegeProbe({ is_superuser: false, bypasses_rls: false, owns_core_table: false }),
    ).toThrow(/role_name/);
  });

  it("fails closed when there is no row at all", () => {
    expect(() => parsePrivilegeProbe(undefined)).toThrow(/returned no row/i);
  });
});

describe("the probe SQL asks about all three exemptions", () => {
  it("reads rolsuper, rolbypassrls and the table owner", async () => {
    const source = await readFile(new URL("./client.ts", import.meta.url), "utf8");
    expect(source).toMatch(/rolsuper/);
    expect(source).toMatch(/rolbypassrls/);
    expect(source).toMatch(/pg_has_role/);
  });
});

describe("createLeastPrivilegeGuard", () => {
  it("probes the database once, no matter how many requests arrive", async () => {
    const probe = vi.fn(async () => APP_ROLE);
    const guard = createLeastPrivilegeGuard(probe);

    await Promise.all([guard(), guard(), guard()]);
    await guard();

    expect(probe).toHaveBeenCalledTimes(1);
  });

  /**
   * A wrong role is a stable fact, not a blip: the verdict is cached, so a
   * misconfigured deployment fails fast on every request instead of asking
   * `pg_roles` again for each one.
   */
  it("keeps throwing on every later request once the role is wrong, without re-probing", async () => {
    const probe = vi.fn(async () => OWNER);
    const guard = createLeastPrivilegeGuard(probe);

    await expect(guard()).rejects.toThrow(/DATABASE_URL/);
    await expect(guard()).rejects.toThrow(/DATABASE_URL/);
    expect(probe).toHaveBeenCalledTimes(1);
  });

  it("retries after a transient probe failure instead of caching it", async () => {
    const probe = vi
      .fn<() => Promise<PrivilegeProbe>>()
      .mockRejectedValueOnce(new Error("ECONNRESET"))
      .mockResolvedValue(APP_ROLE);
    const guard = createLeastPrivilegeGuard(probe);

    await expect(guard()).rejects.toThrow(/ECONNRESET/);
    await expect(guard()).resolves.toBeUndefined();
    expect(probe).toHaveBeenCalledTimes(2);
  });
});

// ---------------------------------------------------------------------------
// The gate itself: the guard has to cover every path out of this module
// ---------------------------------------------------------------------------

/**
 * Hanging the guard off `withRole()` alone left a hole: apps/web's
 * `src/lib/session.ts` calls `db()` directly, so the two queries that resolve
 * a signed-in user's role never met the guard at all. The gate therefore sits
 * on the shared client — the one object `db()`, `withRole()` and `withOps()`
 * all get their queries from — and everything below proves it holds there.
 *
 * The fake mirrors the only two shapes drizzle-orm/postgres-js actually uses
 * (`client.unsafe(text, params)` and `client.begin(fn)`) plus the laziness
 * that makes the gate possible: a postgres.js `Query` sends nothing until it
 * is awaited (`Query.handle()` runs from `then`/`catch`/`finally`/`execute`).
 */
interface FakeQuery {
  started: boolean;
  values(): FakeQuery;
  execute(): FakeQuery;
  /** Starts the query itself in postgres.js — there is no later moment to intercept. */
  forEach(fn: (row: unknown) => void): FakeQuery;
  /** Same, and returns an async iterable rather than a promise. */
  cursor(): FakeQuery;
  then<TResult1 = unknown[], TResult2 = never>(
    onFulfilled?: ((rows: unknown[]) => TResult1 | PromiseLike<TResult1>) | null,
    onRejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2>;
}

function makeFakeClient() {
  const queries: FakeQuery[] = [];
  const events: string[] = [];

  function newQuery(label: string): FakeQuery {
    const query: FakeQuery = {
      started: false,
      values() {
        events.push(`values:${label}`);
        return this;
      },
      execute() {
        this.started = true;
        events.push(`execute:${label}`);
        return this;
      },
      forEach() {
        this.started = true;
        events.push(`forEach:${label}`);
        return this;
      },
      cursor() {
        this.started = true;
        events.push(`cursor:${label}`);
        return this;
      },
      then<TResult1 = unknown[], TResult2 = never>(
        onFulfilled?: ((rows: unknown[]) => TResult1 | PromiseLike<TResult1>) | null,
        onRejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
      ): PromiseLike<TResult1 | TResult2> {
        query.started = true;
        events.push(`run:${label}`);
        return Promise.resolve<unknown[]>([]).then(onFulfilled, onRejected);
      },
    };
    queries.push(query);
    return query;
  }

  const client = Object.assign(
    (strings: TemplateStringsArray, ...args: unknown[]): FakeQuery => {
      events.push(`tagged:${strings.join("?")}:${args.length}`);
      return newQuery("tagged");
    },
    {
      // drizzle's postgres-js driver writes transparent parsers in here at
      // construction time, so the gate must let plain property reads through.
      options: {
        parsers: {} as Record<string, unknown>,
        serializers: {} as Record<string, unknown>,
      },
      unsafe: (text: string) => newQuery(text),
      begin: async (fn: (tx: unknown) => Promise<unknown>) => {
        events.push("begin");
        return fn(client);
      },
      end: async () => {
        events.push("end");
      },
    },
  );

  return { client, queries, events };
}

const blocked = () => Promise.reject(new Error("blocked: owner connection"));
/** `await` on the gated proxy, as a real promise the matchers can inspect. */
const settle = async <T>(value: PromiseLike<T> | T): Promise<T> => await value;

describe("gateSqlClient", () => {
  it("holds a query back until the guard passes, then lets it through", async () => {
    const { client, queries } = makeFakeClient();
    let open!: () => void;
    const opened = new Promise<void>((resolve) => {
      open = resolve;
    });
    const gated = gateSqlClient(client, () => opened);

    const inFlight = settle(gated.unsafe("select 1"));
    await Promise.resolve();
    await Promise.resolve();
    expect(queries).toHaveLength(1);
    expect(queries[0]!.started).toBe(false);

    open();
    await inFlight;
    expect(queries[0]!.started).toBe(true);
  });

  it("never sends the query when the guard refuses", async () => {
    const { client, queries } = makeFakeClient();
    const gated = gateSqlClient(client, blocked);

    await expect(settle(gated.unsafe("select 1"))).rejects.toThrow(/owner connection/);
    expect(queries[0]!.started).toBe(false);
  });

  it("keeps `.values()` inside the gate instead of handing back the raw query", async () => {
    const { client, queries, events } = makeFakeClient();
    const gated = gateSqlClient(client, blocked);

    await expect(settle(gated.unsafe("select 1").values())).rejects.toThrow(/owner connection/);
    expect(events).toContain("values:select 1");
    expect(queries[0]!.started).toBe(false);
  });

  it("does not let `.execute()` start a query behind the gate's back", async () => {
    const { client, queries, events } = makeFakeClient();
    const gated = gateSqlClient(client, blocked);

    gated.unsafe("select 1").execute();
    await Promise.resolve();

    expect(events).not.toContain("execute:select 1");
    expect(queries[0]!.started).toBe(false);
  });

  /**
   * `.forEach()` and `.cursor()` call `Query.handle()` themselves, so unlike
   * `await` there is no later moment to intercept. They are reachable in
   * practice: drizzle republishes the client it was given as `db().$client`.
   */
  it("makes `.forEach()` wait for the guard instead of starting the query itself", async () => {
    const { client, queries, events } = makeFakeClient();
    const gated = gateSqlClient(client, blocked);

    await expect(gated.unsafe("select 1").forEach(() => {})).rejects.toThrow(/owner connection/);
    expect(events).not.toContain("forEach:select 1");
    expect(queries[0]!.started).toBe(false);
  });

  it("refuses the streaming entry points rather than letting them slip past", () => {
    const { client, queries, events } = makeFakeClient();
    const gated = gateSqlClient(client, blocked);

    expect(() => gated.unsafe("select 1").cursor()).toThrow(/least-privilege guard/);
    expect(events).not.toContain("cursor:select 1");
    expect(queries[0]!.started).toBe(false);
  });

  it("gates tagged-template queries too", async () => {
    const { client, queries } = makeFakeClient();
    const gated = gateSqlClient(client, blocked);

    await expect(settle(gated`select 1`)).rejects.toThrow(/owner connection/);
    expect(queries[0]!.started).toBe(false);
  });

  it("refuses to open a transaction before the guard passes", async () => {
    const { client, events } = makeFakeClient();
    const gated = gateSqlClient(client, blocked);

    await expect(gated.begin(async () => "never")).rejects.toThrow(/owner connection/);
    expect(events).not.toContain("begin");
  });

  it("leaves the pool closable — a refused boot must still be cleanable", async () => {
    const { client, events } = makeFakeClient();
    const guard = vi.fn(blocked);
    const gated = gateSqlClient(client, guard);

    await gated.end();

    expect(events).toContain("end");
    expect(guard).not.toHaveBeenCalled();
  });

  it("asks the guard once per query, and the guard itself memoises the probe", async () => {
    const { client } = makeFakeClient();
    const guard = vi.fn(async () => {});
    const gated = gateSqlClient(client, guard);

    await settle(gated.unsafe("a"));
    await settle(gated.unsafe("b"));

    expect(guard).toHaveBeenCalledTimes(2);
  });
});

/**
 * End to end over the real drizzle driver with a fake socket underneath: this
 * is the assertion that `db()` — not just `withRole()` — is covered. Both
 * shapes below are the ones apps/web actually uses: `session.ts` reads through
 * `db().select()`, and `withRole()`/`withOps()` write through
 * `db().transaction()`.
 */
/**
 * drizzle re-throws driver failures wrapped in a `DrizzleQueryError` whose
 * `cause` carries the original — so the refusal is asserted along the whole
 * chain rather than on the outermost message.
 */
async function rejectionChain(promise: PromiseLike<unknown>): Promise<string> {
  const messages: string[] = [];
  try {
    await promise;
  } catch (error) {
    let current: unknown = error;
    while (current instanceof Error) {
      messages.push(current.message);
      current = (current as { cause?: unknown }).cause;
    }
    return messages.join(" <- ");
  }
  throw new Error("expected the gated query to be refused, but it resolved");
}

describe("createGatedDb", () => {
  it("blocks a direct `db().execute()` — the path that had no guard at all", async () => {
    const { client, queries } = makeFakeClient();
    const database = createGatedDb(client as never, blocked);

    expect(await rejectionChain(database.execute(sqlTag`select 1`))).toMatch(/owner connection/);
    expect(queries).toHaveLength(1);
    expect(queries[0]!.started).toBe(false);
  });

  it("blocks a direct `db().select()` — exactly what apps/web session.ts calls", async () => {
    const { client, queries } = makeFakeClient();
    const database = createGatedDb(client as never, blocked);

    const chain = await rejectionChain(
      database.select().from(memberships).where(eq(memberships.userId, "u-1")).limit(5),
    );

    expect(chain).toMatch(/owner connection/);
    expect(queries[0]!.started).toBe(false);
  });

  it("blocks `db().transaction()`, which is how withRole/withOps reach the database", async () => {
    const { client, events } = makeFakeClient();
    const database = createGatedDb(client as never, blocked);

    expect(await rejectionChain(database.transaction(async () => 1))).toMatch(/owner connection/);
    expect(events).not.toContain("begin");
  });

  it("lets everything through once the guard is satisfied", async () => {
    const { client, queries } = makeFakeClient();
    const database = createGatedDb(client as never, async () => {});

    await database.execute(sqlTag`select 1`);

    expect(queries[0]!.started).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// .env.example is part of the guard: it is where the wrong role gets pasted
// ---------------------------------------------------------------------------

describe(".env.example keeps the two roles apart", () => {
  const read = () => readFile(new URL("../../../.env.example", import.meta.url), "utf8");

  function value(env: string, key: string): string {
    const line = env.split(/\r?\n/).find((l) => l.startsWith(`${key}=`));
    if (!line) throw new Error(`${key} is missing from .env.example`);
    return line.slice(key.length + 1).replace(/^"|"$/g, "");
  }

  it("points DATABASE_URL at the application role, never at the owner", async () => {
    const env = await read();
    expect(new URL(value(env, "DATABASE_URL")).username).toBe("foumn_app");
  });

  it("keeps the owner role in DIRECT_URL", async () => {
    const env = await read();
    expect(new URL(value(env, "DIRECT_URL")).username).toBe("postgres");
  });

  it("explains why the split exists — all three RLS exemptions", async () => {
    const env = await read();
    expect(env).toMatch(/BYPASSRLS/);
    expect(env).toMatch(/superuser/i);
    expect(env).toMatch(/row level security|RLS/);
  });

  it("documents the <role>.<tenant> username the Supabase pooler demands", async () => {
    const env = await read();
    expect(env).toMatch(/<role>\.<tenant>/);
  });
});
