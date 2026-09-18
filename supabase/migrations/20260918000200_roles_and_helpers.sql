-- مولَّد تلقائياً من packages/db/sql/002_roles_and_helpers.sql
-- لا تحرّر هذا الملف — حرّر المصدر ثم: pnpm --filter @foumn/db supabase:migrations

-- 002_roles_and_helpers.sql — session-context helper functions.
--
-- Every request-scoped transaction is opened by packages/db/src/client.ts's
-- `withRole()`, which issues:
--   select set_config('app.role',    <role>,          true);
--   select set_config('app.user_id', <better-auth id>, true);
--   select set_config('app.org_id',  <scope id>,       true);
-- (all `true` = local to the transaction, equivalent to SET LOCAL, but
-- parameter-bound instead of string-interpolated).
--
-- `app.org_id` is a generic **scope id** reused per role rather than a
-- fourth GUC — see the docstring on withRole() in src/client.ts:
--   host_owner    -> organizations.id
--   partner_admin -> partners.id
--   worker        -> workers.id
--   ops           -> unset/empty; ops policies check role only
--
-- These wrapper functions use `current_setting(name, missing_ok := true)`
-- so a connection with no context set (e.g. a raw psql session, or a
-- migration script running as the table owner) reads NULL instead of
-- raising — RLS policies then simply deny, which is the safe default.

create or replace function current_app_role() returns text
language sql stable as $$
  select nullif(current_setting('app.role', true), '');
$$;

create or replace function current_app_user() returns text
language sql stable as $$
  select nullif(current_setting('app.user_id', true), '');
$$;

create or replace function current_app_org() returns uuid
language sql stable as $$
  select nullif(current_setting('app.org_id', true), '')::uuid;
$$;

comment on function current_app_role() is
  'Role set by withRole() for the current transaction: host_owner | partner_admin | worker | ops | NULL.';
comment on function current_app_user() is
  'better-auth user id set by withRole() for the current transaction, or NULL.';
comment on function current_app_org() is
  'Generic scope id set by withRole(): organizations.id for host_owner, partners.id for partner_admin, workers.id for worker, NULL for ops.';
