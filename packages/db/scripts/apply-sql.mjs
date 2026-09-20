#!/usr/bin/env node
// Applies every packages/db/sql/*.sql file, in filename order, against
// DIRECT_URL. Every file is written to be idempotent (CREATE ... IF NOT
// EXISTS / CREATE OR REPLACE / DROP ... IF EXISTS first), so this is safe
// to re-run — it's the authoritative migration path for RLS policies,
// functions and triggers that drizzle-kit cannot express (use
// `npm run push --workspace=@foumn/db` only for the plain table shape).
//
// ⚠️ DIRECT_URL first, DATABASE_URL only as a fallback — the same order
// drizzle.config.ts and scripts/provision.mjs use, and for the same two
// reasons. This is migration-class work: it needs the **owner** role (it
// creates policies, functions, roles and grants — the application role
// `foumn_app` may not), and it needs the **session** port 5432, because DDL
// over the transaction pooler (6543) is not reliable. DATABASE_URL now holds
// the least-privilege application role on 6543, which is exactly what
// packages/db/src/client.ts refuses to boot the request path without.
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import postgres from "postgres";

const __dirname = dirname(fileURLToPath(import.meta.url));
const sqlDir = join(__dirname, "..", "sql");

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  console.error(
    "[apply-sql] neither DIRECT_URL nor DATABASE_URL is set. Copy .env.example (repo root) " +
      "to .env and set DIRECT_URL to the owner role on the session port 5432 — these files " +
      "create roles, policies and grants, which the application role cannot do.",
  );
  process.exit(1);
}

// Fail before the first file, not halfway through it. These files are applied
// one after another and each commits on its own, so a connection that turns
// out to be wrong at file 010 leaves the database in a half-migrated state.
// The transaction pooler is the one case detectable from the URL alone: DDL
// over :6543 is not reliable, and :6543 is where DATABASE_URL — the
// least-privilege application role — lives, so this catches the exact
// mistake of running migration-class SQL with only DATABASE_URL set.
const port = new URL(connectionString).port || "5432";
if (port === "6543") {
  console.error(
    "[apply-sql] refusing to apply migrations over the transaction pooler (port 6543). " +
      "Set DIRECT_URL to the owner role on the session port 5432 — DATABASE_URL points at " +
      "the application role, which cannot create policies, functions or grants anyway.",
  );
  process.exit(1);
}

const files = readdirSync(sqlDir)
  .filter((name) => name.endsWith(".sql"))
  .sort(); // numeric prefixes (001_, 002_, ...) sort correctly as plain strings

if (files.length === 0) {
  console.error(`[apply-sql] no .sql files found in ${sqlDir}`);
  process.exit(1);
}

const sql = postgres(connectionString, { max: 1, onnotice: () => {} });

try {
  for (const file of files) {
    const path = join(sqlDir, file);
    process.stdout.write(`[apply-sql] applying ${file} ... `);
    await sql.file(path);
    console.log("ok");
  }
  console.log(`[apply-sql] applied ${files.length} file(s) successfully.`);
} catch (err) {
  console.error("failed");
  console.error(`[apply-sql] ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 });
}
