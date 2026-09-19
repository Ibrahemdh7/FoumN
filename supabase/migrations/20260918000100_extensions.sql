-- مولَّد تلقائياً من packages/db/sql/001_extensions.sql
-- لا تحرّر هذا الملف — حرّر المصدر ثم: npm run supabase:migrations --workspace=@foumn/db

-- 001_extensions.sql — idempotent extension setup.
-- Postgres 17. gen_random_uuid() has been built into core since PG13, so
-- no extension is required for primary keys. pgcrypto is enabled anyway
-- for gen_random_bytes()/digest() used by jobs that need a hash (e.g. the
-- iCal description hash — computed application-side, but kept available
-- here for any future SQL-side hashing needs) and for defense in depth.
create extension if not exists pgcrypto;

-- pg_trgm is not required by any current query, but is cheap to enable and
-- unblocks fast partner/district text search later without another migration.
create extension if not exists pg_trgm;
