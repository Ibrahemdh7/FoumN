#!/usr/bin/env node
// Applies every packages/db/sql/*.sql file, in filename order, against
// DATABASE_URL. Every file is written to be idempotent (CREATE ... IF NOT
// EXISTS / CREATE OR REPLACE / DROP ... IF EXISTS first), so this is safe
// to re-run — it's the authoritative migration path for RLS policies,
// functions and triggers that drizzle-kit cannot express (use
// `npm run push --workspace=@foumn/db` only for the plain table shape).
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import postgres from "postgres";

const __dirname = dirname(fileURLToPath(import.meta.url));
const sqlDir = join(__dirname, "..", "sql");

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("[apply-sql] DATABASE_URL is not set. Copy .env.example (repo root) to .env and set it.");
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
