-- مولَّد تلقائياً من packages/db/sql/010_rls_policies.sql
-- لا تحرّر هذا الملف — حرّر المصدر ثم: npm run supabase:migrations --workspace=@foumn/db

-- 010_rls_policies.sql — row-level security for every table, per the
-- permission table in FOUMN-SPEC.txt "الأمان والامتثال":
--   host_owner    -> only their own organization's units/bookings/tasks/invoices
--   partner_admin -> only their own partner's offers/tasks/workers/inventory/payouts;
--                    NEVER the host's full price, NEVER the access code before "arrived"
--   worker        -> only their own tasks, today/tomorrow; access code only via RPC
--                    after an "arrived" event, within the window
--   ops           -> everything (audited separately via audit_log)
--
-- ── How the app role model maps onto Postgres ──────────────────────────
-- One non-owner login role (`foumn_app`, created below) is used by the
-- Next.js server for ALL requests, regardless of who is logged in. Per-user
-- authorization is carried entirely by three session GUCs that
-- packages/db/src/client.ts's `withRole()` sets at the start of every
-- request transaction (see sql/002_roles_and_helpers.sql):
--   app.role    -> host_owner | partner_admin | worker | ops
--   app.user_id -> the caller's better-auth id
--   app.org_id  -> a generic SCOPE id, reused per role: organizations.id for
--                  host_owner, partners.id for partner_admin, workers.id
--                  for worker, unset for ops.
-- Every policy below reads these through current_app_role()/current_app_org().
--
-- ── Why tables are NOT set FORCE ROW LEVEL SECURITY ────────────────────
-- Postgres exempts a table's OWNER from RLS by default (only FORCE changes
-- that). Migrations run as the owner, and — critically — every
-- SECURITY DEFINER transition function in sql/020_functions_task_transitions.sql
-- is owned by that same owner, so its internal UPDATEs bypass RLS
-- automatically. This is the mechanism the spec means by "الكتابة عبر دوال
-- لا عبر الجداول": the owner/functions can write, the `foumn_app` login
-- (non-owner) is always subject to RLS, so every client request path goes
-- through the policies below no matter which API route touches it.
-- (Guard against ops widening `foumn_app` privileges to the schema owner —
-- that would silently disable every policy in this file.)
--
-- ── Column-level secrets (access code, host pricing) ───────────────────
-- RLS filters ROWS, not columns. Two columns must never reach the wrong
-- role even though the row itself is visible:
--   - properties.access_secret_encrypted (never to partner/worker directly)
--   - turnover_tasks.price_* (never to partner/worker — partner sees only
--     their own computed payout share)
-- Two views below (`partner_safe_properties`, `partner_visible_tasks`)
-- provide the narrow, column-safe shape those roles' API routes MUST query
-- instead of the base tables. RLS row-filtering is identical either way;
-- the view only limits which columns can come back.

-- ── App connection role ─────────────────────────────────────────────────
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'foumn_app') then
    create role foumn_app login nosuperuser nocreatedb nocreaterole nobypassrls;
  end if;
end
$$;

comment on role foumn_app is
  'Least-privileged login used by the Next.js server for every request. Set its password out of band (never in SQL/git) and point DATABASE_URL at it, never at the migration/owner role — see the note at the top of this file.';

grant usage on schema public to foumn_app;
grant select, insert, update, delete on all tables in schema public to foumn_app;
grant usage, select on all sequences in schema public to foumn_app;
alter default privileges in schema public
  grant select, insert, update, delete on tables to foumn_app;
alter default privileges in schema public
  grant usage, select on sequences to foumn_app;

-- ── organizations ────────────────────────────────────────────────────────
alter table organizations enable row level security;

drop policy if exists organizations_ops_all on organizations;
create policy organizations_ops_all on organizations
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists organizations_host_select on organizations;
create policy organizations_host_select on organizations
  for select using (current_app_role() = 'host_owner' and id = current_app_org());

drop policy if exists organizations_host_update on organizations;
create policy organizations_host_update on organizations
  for update using (current_app_role() = 'host_owner' and id = current_app_org())
  with check (current_app_role() = 'host_owner' and id = current_app_org());

-- ── memberships ──────────────────────────────────────────────────────────
alter table memberships enable row level security;

drop policy if exists memberships_ops_all on memberships;
create policy memberships_ops_all on memberships
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists memberships_host_select on memberships;
create policy memberships_host_select on memberships
  for select using (current_app_role() = 'host_owner' and org_id = current_app_org());

drop policy if exists memberships_host_manage_team on memberships;
create policy memberships_host_manage_team on memberships
  for insert with check (
    current_app_role() = 'host_owner' and org_id = current_app_org() and role = 'host_owner'
  );

drop policy if exists memberships_host_delete_team on memberships;
create policy memberships_host_delete_team on memberships
  for delete using (
    current_app_role() = 'host_owner' and org_id = current_app_org() and role = 'host_owner'
  );

-- ── partners / partner_slots / workers ──────────────────────────────────
alter table partners enable row level security;
alter table partner_slots enable row level security;
alter table workers enable row level security;

drop policy if exists partners_ops_all on partners;
create policy partners_ops_all on partners
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists partners_partner_select on partners;
create policy partners_partner_select on partners
  for select using (current_app_role() = 'partner_admin' and id = current_app_org());

drop policy if exists partners_partner_update on partners;
create policy partners_partner_update on partners
  for update using (current_app_role() = 'partner_admin' and id = current_app_org())
  with check (current_app_role() = 'partner_admin' and id = current_app_org());

-- Host sees only the partner(s) already assigned to one of their own
-- properties (primary or backup) — never the full partner directory.
-- TODO(M2): partner *discovery* for first-time property setup needs its
-- own ops-curated read path; this policy intentionally does not provide it.
drop policy if exists partners_host_select on partners;
create policy partners_host_select on partners
  for select using (
    current_app_role() = 'host_owner'
    and exists (
      select 1 from properties p
      where p.org_id = current_app_org()
        and (p.primary_partner_id = partners.id or p.backup_partner_id = partners.id)
    )
  );

drop policy if exists partner_slots_ops_all on partner_slots;
create policy partner_slots_ops_all on partner_slots
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists partner_slots_partner_all on partner_slots;
create policy partner_slots_partner_all on partner_slots
  for all using (current_app_role() = 'partner_admin' and partner_id = current_app_org())
  with check (current_app_role() = 'partner_admin' and partner_id = current_app_org());

drop policy if exists workers_ops_all on workers;
create policy workers_ops_all on workers
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

-- Partner manages its own roster (invite, deactivate, update language).
drop policy if exists workers_partner_all on workers;
create policy workers_partner_all on workers
  for all using (current_app_role() = 'partner_admin' and partner_id = current_app_org())
  with check (current_app_role() = 'partner_admin' and partner_id = current_app_org());

-- A worker may read (and lightly update, e.g. photo/consent) their own row.
drop policy if exists workers_worker_select on workers;
create policy workers_worker_select on workers
  for select using (current_app_role() = 'worker' and id = current_app_org());

drop policy if exists workers_worker_update_self on workers;
create policy workers_worker_update_self on workers
  for update using (current_app_role() = 'worker' and id = current_app_org())
  with check (current_app_role() = 'worker' and id = current_app_org());

-- Host is deliberately given NO policy on `workers` (never phones/roster —
-- see fn_task_worker_card() below for the narrow name/photo/company read).

-- ── kits / kit_items (reference catalog) ────────────────────────────────
alter table kits enable row level security;
alter table kit_items enable row level security;

drop policy if exists kits_ops_all on kits;
create policy kits_ops_all on kits
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists kits_authenticated_select on kits;
create policy kits_authenticated_select on kits
  for select using (current_app_role() is not null);

drop policy if exists kit_items_ops_all on kit_items;
create policy kit_items_ops_all on kit_items
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists kit_items_authenticated_select on kit_items;
create policy kit_items_authenticated_select on kit_items
  for select using (current_app_role() is not null);

-- ── inventory_ledger / kit_deliveries / task_kit_usage ──────────────────
alter table inventory_ledger enable row level security;
alter table kit_deliveries enable row level security;
alter table task_kit_usage enable row level security;

drop policy if exists inventory_ledger_ops_all on inventory_ledger;
create policy inventory_ledger_ops_all on inventory_ledger
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists inventory_ledger_partner_select on inventory_ledger;
create policy inventory_ledger_partner_select on inventory_ledger
  for select using (current_app_role() = 'partner_admin' and partner_id = current_app_org());

drop policy if exists kit_deliveries_ops_all on kit_deliveries;
create policy kit_deliveries_ops_all on kit_deliveries
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists kit_deliveries_partner_select on kit_deliveries;
create policy kit_deliveries_partner_select on kit_deliveries
  for select using (current_app_role() = 'partner_admin' and partner_id = current_app_org());

drop policy if exists task_kit_usage_ops_all on task_kit_usage;
create policy task_kit_usage_ops_all on task_kit_usage
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists task_kit_usage_partner_select on task_kit_usage;
create policy task_kit_usage_partner_select on task_kit_usage
  for select using (
    current_app_role() = 'partner_admin'
    and exists (
      select 1 from turnover_tasks tt
      where tt.id = task_kit_usage.task_id and tt.partner_id = current_app_org()
    )
  );
drop policy if exists task_kit_usage_host_select on task_kit_usage;
create policy task_kit_usage_host_select on task_kit_usage
  for select using (
    current_app_role() = 'host_owner'
    and exists (
      select 1 from turnover_tasks tt
      join properties p on p.id = tt.property_id
      where tt.id = task_kit_usage.task_id and p.org_id = current_app_org()
    )
  );

-- ── properties / channel_connections ────────────────────────────────────
alter table properties enable row level security;
alter table channel_connections enable row level security;

drop policy if exists properties_ops_all on properties;
create policy properties_ops_all on properties
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists properties_host_all on properties;
create policy properties_host_all on properties
  for all using (current_app_role() = 'host_owner' and org_id = current_app_org())
  with check (current_app_role() = 'host_owner' and org_id = current_app_org());

drop policy if exists properties_partner_select on properties;
create policy properties_partner_select on properties
  for select using (
    current_app_role() = 'partner_admin'
    and (primary_partner_id = current_app_org() or backup_partner_id = current_app_org())
  );

-- NOTE: this checks turnover_tasks through a SECURITY DEFINER function, not
-- an inline EXISTS subquery, on purpose. turnover_tasks_host_select (below)
-- queries `properties`; an inline subquery here would make the two tables'
-- RLS policies mutually reference each other, and Postgres's rewriter
-- rejects that outright with "infinite recursion detected in policy for
-- relation ...". The function is owned by the migration role and these
-- tables do not have FORCE ROW LEVEL SECURITY, so it bypasses RLS on its
-- own internal read (see the header note on FORCE RLS) — it is only used
-- for this existence check, never to return task data.
create or replace function fn_worker_has_task_on_property(p_property_id uuid, p_worker_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from turnover_tasks tt
    where tt.property_id = p_property_id and tt.assigned_worker_id = p_worker_id
  );
$$;

grant execute on function fn_worker_has_task_on_property(uuid, uuid) to foumn_app;

drop policy if exists properties_worker_select on properties;
create policy properties_worker_select on properties
  for select using (
    current_app_role() = 'worker'
    and fn_worker_has_task_on_property(properties.id, current_app_org())
  );

-- Partner- and worker-facing API routes MUST select from this view, never
-- from `properties` directly, so access_secret_encrypted never leaves the
-- database outside fn_reveal_access_code(). RLS above still governs which
-- ROWS come back; this view only trims the column list.
create or replace view partner_safe_properties as
  select
    id, org_id, label, district, unit_type, checkout_time, checkin_time,
    access_mode, linen_mode, linen_sets_on_site, default_kit_id,
    primary_partner_id, backup_partner_id, checklist_overrides,
    created_at, updated_at
  from properties;

comment on view partner_safe_properties is
  'Property columns safe for partner_admin/worker API responses — omits access_secret_encrypted. See fn_reveal_access_code() in sql/021_function_reveal_access_code.sql for the sanctioned, gated read path.';

grant select on partner_safe_properties to foumn_app;

drop policy if exists channel_connections_ops_all on channel_connections;
create policy channel_connections_ops_all on channel_connections
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists channel_connections_host_all on channel_connections;
create policy channel_connections_host_all on channel_connections
  for all using (
    current_app_role() = 'host_owner'
    and exists (select 1 from properties p where p.id = channel_connections.property_id and p.org_id = current_app_org())
  )
  with check (
    current_app_role() = 'host_owner'
    and exists (select 1 from properties p where p.id = channel_connections.property_id and p.org_id = current_app_org())
  );

-- ── bookings ─────────────────────────────────────────────────────────────
alter table bookings enable row level security;

drop policy if exists bookings_ops_all on bookings;
create policy bookings_ops_all on bookings
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists bookings_host_all on bookings;
create policy bookings_host_all on bookings
  for all using (
    current_app_role() = 'host_owner'
    and exists (select 1 from properties p where p.id = bookings.property_id and p.org_id = current_app_org())
  )
  with check (
    current_app_role() = 'host_owner'
    and exists (select 1 from properties p where p.id = bookings.property_id and p.org_id = current_app_org())
  );

drop policy if exists bookings_partner_select on bookings;
create policy bookings_partner_select on bookings
  for select using (
    current_app_role() = 'partner_admin'
    and exists (
      select 1 from properties p
      where p.id = bookings.property_id
        and (p.primary_partner_id = current_app_org() or p.backup_partner_id = current_app_org())
    )
  );

-- ── turnover_tasks (the core table) ─────────────────────────────────────
alter table turnover_tasks enable row level security;

drop policy if exists turnover_tasks_ops_all on turnover_tasks;
create policy turnover_tasks_ops_all on turnover_tasks
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

-- host_owner: read-only. All writes happen through the RPCs in
-- sql/020_functions_task_transitions.sql, which run as the table owner and
-- so bypass RLS on their own internal UPDATEs (see the header note above).
drop policy if exists turnover_tasks_host_select on turnover_tasks;
create policy turnover_tasks_host_select on turnover_tasks
  for select using (
    current_app_role() = 'host_owner'
    and exists (select 1 from properties p where p.id = turnover_tasks.property_id and p.org_id = current_app_org())
  );

drop policy if exists turnover_tasks_partner_select on turnover_tasks;
create policy turnover_tasks_partner_select on turnover_tasks
  for select using (current_app_role() = 'partner_admin' and partner_id = current_app_org());

-- worker: only their own tasks, today or tomorrow (Asia/Riyadh).
-- TODO(M2): a task started yesterday that is still `in_progress` past
-- midnight falls out of this window — revisit once real SLA data exists.
drop policy if exists turnover_tasks_worker_select on turnover_tasks;
create policy turnover_tasks_worker_select on turnover_tasks
  for select using (
    current_app_role() = 'worker'
    and assigned_worker_id = current_app_org()
    and (window_start at time zone 'Asia/Riyadh')::date
      between (now() at time zone 'Asia/Riyadh')::date
          and (now() at time zone 'Asia/Riyadh')::date + 1
  );

-- Partner/worker-facing routes MUST select from this view: it replaces the
-- host's price_* columns with the partner's own computed payout share, and
-- is otherwise identical. Never expose price_base/kit/urgent_fee/total
-- halalas to partner_admin or worker sessions.
create or replace view partner_visible_tasks as
  select
    id, booking_id, property_id, kind, parent_task_id, window_start, window_end,
    slack_minutes, status, partner_id, assigned_worker_id, kit_id, linen_sets_used,
    partner_share_pct,
    (price_total_halalas * partner_share_pct / 100) as partner_share_halalas,
    pending_upload, created_at, updated_at
  from turnover_tasks;

comment on view partner_visible_tasks is
  'turnover_tasks shape safe for partner_admin/worker: replaces price_* with the computed partner_share_halalas. Host/ops keep using the base table.';

grant select on partner_visible_tasks to foumn_app;

-- Deny direct UPDATE of status/price_* columns for everyone except ops or
-- a transition function acting on its own behalf (see the app.fn_write
-- bypass set by every function in sql/020_functions_task_transitions.sql).
-- This is enforced with a trigger, not RLS, because RLS's WITH CHECK
-- cannot compare OLD vs NEW column values.
create or replace function fn_guard_turnover_tasks_protected_columns() returns trigger
language plpgsql as $$
begin
  if current_app_role() = 'ops' or coalesce(current_setting('app.fn_write', true), '') = 'on' then
    return new;
  end if;

  if new.status is distinct from old.status
     or new.price_base_halalas is distinct from old.price_base_halalas
     or new.price_kit_halalas is distinct from old.price_kit_halalas
     or new.price_urgent_fee_halalas is distinct from old.price_urgent_fee_halalas
     or new.price_total_halalas is distinct from old.price_total_halalas
     or new.partner_share_pct is distinct from old.partner_share_pct
  then
    raise exception
      'turnover_tasks.status and price_* columns can only change through the transition RPCs (sql/020_functions_task_transitions.sql) or the ops role, not a direct UPDATE'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_turnover_tasks_guard_columns on turnover_tasks;
create trigger trg_turnover_tasks_guard_columns
  before update on turnover_tasks
  for each row execute function fn_guard_turnover_tasks_protected_columns();

-- ── task_events (append-only) ───────────────────────────────────────────
alter table task_events enable row level security;

drop policy if exists task_events_ops_all on task_events;
create policy task_events_ops_all on task_events
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists task_events_host_select on task_events;
create policy task_events_host_select on task_events
  for select using (
    current_app_role() = 'host_owner'
    and exists (
      select 1 from turnover_tasks tt join properties p on p.id = tt.property_id
      where tt.id = task_events.task_id and p.org_id = current_app_org()
    )
  );

drop policy if exists task_events_partner_select on task_events;
create policy task_events_partner_select on task_events
  for select using (
    current_app_role() = 'partner_admin'
    and exists (select 1 from turnover_tasks tt where tt.id = task_events.task_id and tt.partner_id = current_app_org())
  );

drop policy if exists task_events_worker_select on task_events;
create policy task_events_worker_select on task_events
  for select using (
    current_app_role() = 'worker'
    and exists (select 1 from turnover_tasks tt where tt.id = task_events.task_id and tt.assigned_worker_id = current_app_org())
  );

-- Inserts happen from the transition functions (owner-bypass) or directly
-- from a role recording its own event (e.g. worker geolocation ping).
drop policy if exists task_events_self_insert on task_events;
create policy task_events_self_insert on task_events
  for insert with check (
    current_app_role() = 'worker'
    and exists (select 1 from turnover_tasks tt where tt.id = task_events.task_id and tt.assigned_worker_id = current_app_org())
  );

-- Truly append-only: nobody, including ops, may UPDATE or DELETE a
-- recorded event — corrections happen by appending a new event instead.
create or replace function fn_forbid_task_events_mutation() returns trigger
language plpgsql as $$
begin
  raise exception 'task_events is append-only; insert a correcting event instead of modifying % %', tg_op, old.id
    using errcode = '42501';
end;
$$;

drop trigger if exists trg_task_events_forbid_update on task_events;
create trigger trg_task_events_forbid_update
  before update on task_events for each row execute function fn_forbid_task_events_mutation();

drop trigger if exists trg_task_events_forbid_delete on task_events;
create trigger trg_task_events_forbid_delete
  before delete on task_events for each row execute function fn_forbid_task_events_mutation();

-- ── task_offers ──────────────────────────────────────────────────────────
alter table task_offers enable row level security;

drop policy if exists task_offers_ops_all on task_offers;
create policy task_offers_ops_all on task_offers
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists task_offers_partner_select on task_offers;
create policy task_offers_partner_select on task_offers
  for select using (current_app_role() = 'partner_admin' and partner_id = current_app_org());

drop policy if exists task_offers_host_select on task_offers;
create policy task_offers_host_select on task_offers
  for select using (
    current_app_role() = 'host_owner'
    and exists (
      select 1 from turnover_tasks tt join properties p on p.id = tt.property_id
      where tt.id = task_offers.task_id and p.org_id = current_app_org()
    )
  );

-- ── checklist_templates / checklist_results ─────────────────────────────
alter table checklist_templates enable row level security;
alter table checklist_results enable row level security;

drop policy if exists checklist_templates_ops_all on checklist_templates;
create policy checklist_templates_ops_all on checklist_templates
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists checklist_templates_authenticated_select on checklist_templates;
create policy checklist_templates_authenticated_select on checklist_templates
  for select using (current_app_role() is not null);

drop policy if exists checklist_results_ops_all on checklist_results;
create policy checklist_results_ops_all on checklist_results
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists checklist_results_host_select on checklist_results;
create policy checklist_results_host_select on checklist_results
  for select using (
    current_app_role() = 'host_owner'
    and exists (
      select 1 from turnover_tasks tt join properties p on p.id = tt.property_id
      where tt.id = checklist_results.task_id and p.org_id = current_app_org()
    )
  );

drop policy if exists checklist_results_partner_select on checklist_results;
create policy checklist_results_partner_select on checklist_results
  for select using (
    current_app_role() = 'partner_admin'
    and exists (select 1 from turnover_tasks tt where tt.id = checklist_results.task_id and tt.partner_id = current_app_org())
  );

-- Execution detail (not `status`/price_*), so the assigned worker may
-- write it directly while the task is in an active execution state.
drop policy if exists checklist_results_worker_all on checklist_results;
create policy checklist_results_worker_all on checklist_results
  for all using (
    current_app_role() = 'worker'
    and exists (
      select 1 from turnover_tasks tt
      where tt.id = checklist_results.task_id
        and tt.assigned_worker_id = current_app_org()
        and tt.status in ('en_route', 'in_progress')
    )
  )
  with check (
    current_app_role() = 'worker'
    and exists (
      select 1 from turnover_tasks tt
      where tt.id = checklist_results.task_id
        and tt.assigned_worker_id = current_app_org()
        and tt.status in ('en_route', 'in_progress')
    )
  );

-- ── task_photos ──────────────────────────────────────────────────────────
alter table task_photos enable row level security;

drop policy if exists task_photos_ops_all on task_photos;
create policy task_photos_ops_all on task_photos
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists task_photos_host_select on task_photos;
create policy task_photos_host_select on task_photos
  for select using (
    current_app_role() = 'host_owner'
    and exists (
      select 1 from turnover_tasks tt join properties p on p.id = tt.property_id
      where tt.id = task_photos.task_id and p.org_id = current_app_org()
    )
  );

drop policy if exists task_photos_partner_select on task_photos;
create policy task_photos_partner_select on task_photos
  for select using (
    current_app_role() = 'partner_admin'
    and exists (select 1 from turnover_tasks tt where tt.id = task_photos.task_id and tt.partner_id = current_app_org())
  );

drop policy if exists task_photos_worker_all on task_photos;
create policy task_photos_worker_all on task_photos
  for all using (
    current_app_role() = 'worker'
    and exists (select 1 from turnover_tasks tt where tt.id = task_photos.task_id and tt.assigned_worker_id = current_app_org())
  )
  with check (
    current_app_role() = 'worker'
    and exists (select 1 from turnover_tasks tt where tt.id = task_photos.task_id and tt.assigned_worker_id = current_app_org())
  );

-- ── plans / subscriptions / price_book ──────────────────────────────────
alter table plans enable row level security;
alter table subscriptions enable row level security;
alter table price_book enable row level security;

drop policy if exists plans_ops_all on plans;
create policy plans_ops_all on plans
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists plans_authenticated_select on plans;
create policy plans_authenticated_select on plans
  for select using (current_app_role() is not null);

drop policy if exists price_book_ops_all on price_book;
create policy price_book_ops_all on price_book
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists price_book_authenticated_select on price_book;
create policy price_book_authenticated_select on price_book
  for select using (current_app_role() is not null);

drop policy if exists subscriptions_ops_all on subscriptions;
create policy subscriptions_ops_all on subscriptions
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists subscriptions_host_select on subscriptions;
create policy subscriptions_host_select on subscriptions
  for select using (
    current_app_role() = 'host_owner'
    and exists (select 1 from properties p where p.id = subscriptions.property_id and p.org_id = current_app_org())
  );

-- ── invoices / invoice_lines / price_adjustments / payments ────────────
alter table invoices enable row level security;
alter table invoice_lines enable row level security;
alter table price_adjustments enable row level security;
alter table payments enable row level security;

drop policy if exists invoices_ops_all on invoices;
create policy invoices_ops_all on invoices
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists invoices_host_select on invoices;
create policy invoices_host_select on invoices
  for select using (current_app_role() = 'host_owner' and org_id = current_app_org());

drop policy if exists invoice_lines_ops_all on invoice_lines;
create policy invoice_lines_ops_all on invoice_lines
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists invoice_lines_host_select on invoice_lines;
create policy invoice_lines_host_select on invoice_lines
  for select using (
    current_app_role() = 'host_owner'
    and exists (select 1 from invoices i where i.id = invoice_lines.invoice_id and i.org_id = current_app_org())
  );

drop policy if exists price_adjustments_ops_all on price_adjustments;
create policy price_adjustments_ops_all on price_adjustments
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists price_adjustments_host_select on price_adjustments;
create policy price_adjustments_host_select on price_adjustments
  for select using (
    current_app_role() = 'host_owner'
    and exists (select 1 from invoices i where i.id = price_adjustments.invoice_id and i.org_id = current_app_org())
  );

drop policy if exists payments_ops_all on payments;
create policy payments_ops_all on payments
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists payments_host_select on payments;
create policy payments_host_select on payments
  for select using (current_app_role() = 'host_owner' and org_id = current_app_org());

-- ── partner_payouts ──────────────────────────────────────────────────────
alter table partner_payouts enable row level security;

drop policy if exists partner_payouts_ops_all on partner_payouts;
create policy partner_payouts_ops_all on partner_payouts
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists partner_payouts_partner_select on partner_payouts;
create policy partner_payouts_partner_select on partner_payouts
  for select using (current_app_role() = 'partner_admin' and partner_id = current_app_org());

-- ── notifications / whatsapp_inbound ────────────────────────────────────
alter table notifications enable row level security;
alter table whatsapp_inbound enable row level security;

drop policy if exists notifications_ops_all on notifications;
create policy notifications_ops_all on notifications
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists whatsapp_inbound_ops_all on whatsapp_inbound;
create policy whatsapp_inbound_ops_all on whatsapp_inbound
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

-- ── audit_log / ratings ──────────────────────────────────────────────────
alter table audit_log enable row level security;
alter table ratings enable row level security;

drop policy if exists audit_log_ops_all on audit_log;
create policy audit_log_ops_all on audit_log
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists ratings_ops_all on ratings;
create policy ratings_ops_all on ratings
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists ratings_host_all on ratings;
create policy ratings_host_all on ratings
  for all using (
    current_app_role() = 'host_owner'
    and exists (
      select 1 from turnover_tasks tt join properties p on p.id = tt.property_id
      where tt.id = ratings.task_id and p.org_id = current_app_org()
    )
  )
  with check (
    current_app_role() = 'host_owner'
    and exists (
      select 1 from turnover_tasks tt join properties p on p.id = tt.property_id
      where tt.id = ratings.task_id and p.org_id = current_app_org()
    )
  );

drop policy if exists ratings_partner_select on ratings;
create policy ratings_partner_select on ratings
  for select using (current_app_role() = 'partner_admin' and partner_id = current_app_org());

-- ── fn_task_worker_card: the ONLY way host_owner reads worker identity ──
-- Host never gets a row-level grant on `workers` (see above) — this
-- SECURITY DEFINER function is the sanctioned narrow read: name, photo,
-- and partner/company name for the worker assigned to one of the host's
-- own tasks, never the phone number.
create or replace function fn_task_worker_card(p_task_id uuid)
returns table (worker_display_name text, worker_photo_url text, partner_name text)
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_app_role() <> 'host_owner' then
    raise exception 'fn_task_worker_card is for host_owner only' using errcode = '42501';
  end if;

  if not exists (
    select 1 from turnover_tasks tt join properties p on p.id = tt.property_id
    where tt.id = p_task_id and p.org_id = current_app_org()
  ) then
    raise exception 'task % not found for this organization', p_task_id using errcode = '42501';
  end if;

  return query
    select w.display_name, w.photo_url, pa.name
    from turnover_tasks tt
    join workers w on w.id = tt.assigned_worker_id
    join partners pa on pa.id = w.partner_id
    where tt.id = p_task_id;
end;
$$;

grant execute on function fn_task_worker_card(uuid) to foumn_app;
