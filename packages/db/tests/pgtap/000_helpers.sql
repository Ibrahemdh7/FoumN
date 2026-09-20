-- 000_helpers.sql — NOT a test file (no plan()/finish()). Common fixture
-- IDs shared by the other files' comments, and a couple of tiny SQL
-- functions the other test files call to insert an ops-context fixture
-- inline. Not required by pgTAP itself, just avoids repeating the same
-- `select set_config(...)` boilerplate everywhere. Loaded once by the
-- harness (scripts/pgtap.mjs) over the OWNER connection before the suite
-- runs — no test file includes it itself, and none may (see below).
create or replace function test_as_ops() returns void
language sql as $$
  select set_config('app.role', 'ops', true), set_config('app.user_id', 'pgtap', true), set_config('app.org_id', '', true);
$$;

create or replace function test_as(p_role text, p_user_id text, p_scope_id text) returns void
language sql as $$
  select set_config('app.role', p_role, true), set_config('app.user_id', p_user_id, true), set_config('app.org_id', coalesce(p_scope_id, ''), true);
$$;

-- foumn_app (the RLS-subject login the test suite runs as, see README) has
-- no CREATE privilege on schema public, only DML — it can call these, not
-- define them, so grant execute rather than expecting `\i 000_helpers.sql`
-- to work from inside a foumn_app session.
grant execute on function test_as_ops() to foumn_app;
grant execute on function test_as(text, text, text) to foumn_app;
