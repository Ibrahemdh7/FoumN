import { defineConfig } from "drizzle-kit";

// Reads DATABASE_URL from the environment (see .env.example at the repo root).
// `pnpm --filter @foumn/db push` applies the TypeScript schema directly to a
// dev database; the authoritative, reviewable migration path is the numbered
// SQL in `sql/*.sql` (run with `pnpm --filter @foumn/db sql`), which also
// carries RLS policies, functions and triggers that drizzle-kit cannot express.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema/index.ts",
  out: "./drizzle",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgres://foumn:foumn@localhost:5432/foumn",
  },
  strict: true,
  verbose: true,
});
