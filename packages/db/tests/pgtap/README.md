# pgTAP tests — packages/db

These test the database layer directly: RLS policies (one file per policy
group), every `fn_*` transition's illegal-transition guards, the Turnover
Engine trigger, `fn_reveal_access_code()` gating, and the `task_events`
append-only guarantee. They exercise the exact same SQL the app runs
against — no drizzle, no Node — so they catch RLS/trigger/function bugs
that a TypeScript test never could (this is how the properties↔turnover_tasks
RLS recursion bug below was actually found).

## Why these tests must run as `foumn_app`, not as the migration owner

Postgres exempts a table's **owner** from Row-Level Security by default. If
you run these files as the `postgres` superuser (or whichever role applied
the migrations), every RLS test will pass **vacuously** — the queries never
touch a policy at all. You must run them connected as `foumn_app`, the
same least-privileged login `sql/010_rls_policies.sql` creates for the app
server (see that file's header comment). The illegal-transition and
turnover-engine tests don't strictly require this (the `fn_*` functions are
`security definer` and bypass RLS regardless of caller), but running the
whole suite as `foumn_app` is simplest and matches production.

## One-time setup

```bash
# 1. A Postgres 17 server with the pgTAP extension available.
#    Debian/Ubuntu: apt-get install postgresql-17-pgtap
#    Or use a container: see docker-compose.yml at the repo root — add a
#    throwaway test DB there, or run against a local Postgres.

createdb foumn_test
psql -d foumn_test -c "create extension if not exists pgtap;"

# 2. Apply every migration in order (see packages/db/sql/README-equivalent:
#    the header of packages/db/sql itself). Either:
npm run push --workspace=@foumn/db        # plain table shape via drizzle-kit
# then
DATABASE_URL=postgres://.../foumn_test npm run sql --workspace=@foumn/db
#    ...or apply the numbered files directly with psql, in order:
for f in packages/db/sql/*.sql; do psql -d foumn_test -f "$f"; done

# 3. Load the test helpers (must be run as a role that can CREATE
#    functions in schema public — foumn_app cannot, it only gets DML):
psql -d foumn_test -f packages/db/tests/pgtap/000_helpers.sql

# 4. Give the app role a password for this test run (never commit a real
#    one — see sql/010_rls_policies.sql's comment on `foumn_app`):
psql -d foumn_test -c "alter role foumn_app with password 'test';"
```

## Running the suite

```bash
cd packages/db/tests/pgtap
PGPASSWORD=test pg_prove -h 127.0.0.1 -U foumn_app -d foumn_test 01*.sql 02*.sql
```

(`000_helpers.sql` is deliberately excluded from the glob — it defines
functions, not a `plan()`/`finish()` test, and `foumn_app` cannot run it
anyway per the note above.)

Or with plain `psql` per file (less readable output, no summary):

```bash
for f in 01*.sql 02*.sql; do
  PGPASSWORD=test psql -h 127.0.0.1 -U foumn_app -d foumn_test -f "$f"
done
```

Every test file wraps its fixtures and assertions in `BEGIN; ... ROLLBACK;`,
so files are independent and never pollute `foumn_test` for the next run —
you can re-run the whole suite against the same database as many times as
you like without recreating it. (This is why the numbered fixture UUIDs use
a distinct `NNNNNNNN-...` prefix per file: `10...`, `20...`, `30...`, etc. —
purely to make failures easy to trace back to a file, not because the data
would otherwise collide.)

## What's covered

| File | Covers |
|---|---|
| `000_helpers.sql` | `test_as_ops()` / `test_as(role, user_id, scope_id)` — thin wrappers around the three `set_config('app.*', ..., true)` calls `withRole()` issues in `src/client.ts`. |
| `010_rls_organizations_and_properties.sql` | `organizations`/`properties`: a host sees only its own org; a host scoped to an unrelated/unknown org sees nothing; `ops` sees everything. |
| `011_rls_turnover_tasks_and_column_guard.sql` | `turnover_tasks` RLS scoping for host/partner; the `partner_visible_tasks` view genuinely omits `price_*` at the column level (not just app-side filtering); the column-guard trigger silently denies a host's direct `UPDATE` of `status` (RLS has no policy for it) while `ops` can still override directly. |
| `012_rls_partners_workers_and_access_code.sql` | `workers`/`partners` isolation per partner; host gets **zero** rows from raw `workers` and must use `fn_task_worker_card()`, which explicitly rejects non-host callers; `fn_reveal_access_code()` denies before an `arrived` event, succeeds for the assigned worker after one, and denies a different worker even after arrival. |
| `020_illegal_transitions.sql` | Every `fn_*` transition in `sql/020_functions_task_transitions.sql`, called from a status it does not accept, raises a specific, greppable exception (not a generic error) and leaves the row untouched; a role-mismatched call (a worker calling an ops-only function) is rejected with a role-requirement message. |
| `021_turnover_engine_and_append_only_events.sql` | The Turnover Engine (`sql/030_triggers_turnover_engine.sql`): re-syncing the same booking never duplicates its task; a ≥7-night stay is tagged `deep`; with no next booking the window defaults to `window_start + 24h`; inserting the next booking recomputes the *previous* task's `window_end`; cancelling a booking cancels its still-scheduled task. Also: `task_events` rejects `UPDATE`/`DELETE` outright, even for `ops` — it is a true append-only log. |

## Adding a test

- New RLS policy → extend the matching `01x_rls_*.sql` file (or add a new
  one) rather than duplicating the fixture setup.
- New `fn_*` transition → add one `throws_like()` per illegal source status
  to `020_illegal_transitions.sql`, following the existing pattern.
- Always assert the **row is unchanged** after a rejected call, not just
  that an exception was thrown — a function that raises AFTER a partial
  write is a worse bug than one that doesn't raise at all.
