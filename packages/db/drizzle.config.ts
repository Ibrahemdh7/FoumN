import { defineConfig } from "drizzle-kit";

// Reads DATABASE_URL from the environment (see .env.example at the repo root).
// `npm run push --workspace=@foumn/db` applies the TypeScript schema directly to a
// dev database; the authoritative, reviewable migration path is the numbered
// SQL in `sql/*.sql` (run with `npm run sql --workspace=@foumn/db`), which also
// carries RLS policies, functions and triggers that drizzle-kit cannot express.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema/index.ts",
  out: "./drizzle",
  dbCredentials: {
    // DIRECT_URL أولاً: DDL عبر مجمّع المعاملات (المنفذ 6543) غير موثوق، وعُرف
    // .env.example يحجز DIRECT_URL للمنفذ 5432 (session) لهذا الغرض بالضبط.
    url:
      process.env.DIRECT_URL ??
      process.env.DATABASE_URL ??
      "postgres://foumn:foumn@localhost:5432/foumn",
  },
  strict: true,
  verbose: true,
});
