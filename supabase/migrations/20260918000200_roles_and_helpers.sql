-- مولَّد تلقائياً من packages/db/sql/002_roles_and_helpers.sql
-- لا تحرّر هذا الملف — حرّر المصدر ثم: npm run supabase:migrations --workspace=@foumn/db

-- 002_roles_and_helpers.sql — session-context helper functions.
--
-- Every request-scoped transaction is opened by packages/db/src/client.ts's
-- `withRole()`, which issues:
--   select set_config('app.role',    <role>,          true);
--   select set_config('app.user_id', <Supabase Auth user id>, true);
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

-- المصادقة عبر Supabase Auth (GoTrue) المستضافة ذاتياً داخل السعودية.
-- التطبيق يتحقّق من الـ JWT ثم يمرّر auth.uid() إلى app.user_id، فتبقى
-- السياسات الـ81 كما هي. أما الاستعلام القادم عبر PostgREST/supabase-js
-- فلا يضبط الـ GUC، فنرجع إلى auth.uid() مباشرة.
--
-- to_regprocedure يعيد NULL إذا لم يوجد مخطط auth (Postgres عادي، CI)،
-- فيبقى الملف portable ولا يفشل خارج Supabase.
create or replace function current_app_user() returns text
language plpgsql stable as $$
declare
  v_user text := nullif(current_setting('app.user_id', true), '');
begin
  if v_user is not null then
    return v_user;
  end if;

  if to_regprocedure('auth.uid()') is not null then
    execute 'select auth.uid()::text' into v_user;
  end if;

  return v_user;
end
$$;

create or replace function current_app_org() returns uuid
language sql stable as $$
  select nullif(current_setting('app.org_id', true), '')::uuid;
$$;

comment on function current_app_role() is
  'Role set by withRole() for the current transaction: host_owner | partner_admin | worker | ops | NULL.';
comment on function current_app_user() is
  'Supabase Auth (GoTrue) user id for the current transaction: the app.user_id GUC set by withRole(), falling back to auth.uid() for queries that arrive with a JWT instead.';
comment on function current_app_org() is
  'Generic scope id set by withRole(): organizations.id for host_owner, partners.id for partner_admin, workers.id for worker, NULL for ops.';
