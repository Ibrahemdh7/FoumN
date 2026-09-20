-- pgTAP: turnover_tasks RLS (host/partner/worker scoping), the two safe
-- views that own the price columns (host_ops_tasks for host/ops,
-- partner_visible_tasks for partner/worker), and the column guard trigger
-- that denies a direct UPDATE of status/price_* for non-ops roles.
--
-- ⟨rgr-11⟩ sql/011_column_privileges_and_safe_views.sql revokes SELECT on
-- the five price/share columns from the application role outright — 16 of
-- turnover_tasks' 21 columns are granted, and the four roles share ONE
-- database role (foumn_app), so a column privilege cannot tell a host from
-- a partner. Consequence: **nobody** reads a price off the base table, not
-- even the owning host. The read goes through host_ops_tasks, a
-- security-definer view carrying the same org filter as the RLS policy.
--
-- This file used to assert the opposite — that host_owner reads
-- price_total_halalas straight from turnover_tasks — i.e. it asserted
-- exactly what 011 was written to take away ⟨tst-12⟩. The assertion below
-- is inverted, not deleted: the base-table read failing with
-- `permission denied for table turnover_tasks` is the FEATURE, and it now
-- has a test that turns red the moment that revoke is reverted, next to a
-- positive assertion proving the sanctioned path still returns the price
-- (a barrier that also blocks the host would be an outage, not a fix).
--
-- ⚠️ Never `select *` from turnover_tasks here — name the columns. A star
-- expands to all 21 and dies on the five revoked ones for every role
-- alike, which would erase the very distinction this file exists to draw.
--
-- Requires 000_helpers.sql pre-loaded (see README). Run as `foumn_app`.
begin;
select plan(11);

select test_as_ops();
insert into organizations (id, name) values ('20000000-0000-0000-0000-000000000001', 'Org T');
insert into partners (id, type, name) values
  ('20000000-0000-0000-0000-0000000000a1', 'network', 'Partner A'),
  ('20000000-0000-0000-0000-0000000000a2', 'network', 'Partner B');
insert into properties (id, org_id, label, unit_type, access_mode, primary_partner_id) values
  ('20000000-0000-0000-0000-000000000011', '20000000-0000-0000-0000-000000000001', 'Prop T1', 'studio', 'lockbox', '20000000-0000-0000-0000-0000000000a1');
insert into turnover_tasks (id, property_id, kind, window_start, window_end, slack_minutes, status, partner_id, price_base_halalas, price_total_halalas)
  values ('20000000-0000-0000-0000-000000000021', '20000000-0000-0000-0000-000000000011', 'turnover', now(), now() + interval '4 hours', 120, 'scheduled', '20000000-0000-0000-0000-0000000000a1', 4000, 4000);

-- host sees its own task — but the price is NOT readable on the base table,
-- not even for the host that owns it. RLS filters rows; the price barrier is
-- a column privilege, and column privileges cannot see app.role at all.
select test_as('host_owner', 'host-t', '20000000-0000-0000-0000-000000000001');
select is((select count(*) from turnover_tasks)::int, 1, 'host_owner sees its own org''s task');
select throws_like(
  $$ select price_total_halalas from turnover_tasks limit 1 $$,
  '%permission denied for table turnover_tasks%',
  '⟨rgr-11⟩ even host_owner is refused price_total_halalas on the BASE TABLE — the column is revoked from foumn_app, and this failure is the barrier working'
);
-- ...and the sanctioned path still delivers it. Without this second half the
-- assertion above would also pass on a schema that simply hid the price from
-- everyone — which is an outage wearing a barrier's clothes.
select is(
  (select price_total_halalas from host_ops_tasks where id = '20000000-0000-0000-0000-000000000021')::int,
  4000,
  'host_owner reads the real price_total_halalas through host_ops_tasks — the one authorised path to the price columns'
);

-- Partner A (assigned) sees it via partner_visible_tasks with no raw price columns
select test_as('partner_admin', 'partner-a', '20000000-0000-0000-0000-0000000000a1');
select is((select count(*) from turnover_tasks)::int, 1, 'partner_admin (assigned) sees its own task on the base table');
select is((select count(*) from partner_visible_tasks)::int, 1, 'partner_admin sees its task via partner_visible_tasks');
select throws_like(
  $$ select price_total_halalas from partner_visible_tasks limit 1 $$,
  '%column%does not exist%',
  'partner_visible_tasks does not expose price_total_halalas at all'
);
-- host_ops_tasks is security-definer and therefore reads the price columns
-- as its owner. Its WHERE clause is the only thing standing between a
-- partner and the host's full price, so assert it directly: the view must
-- not become the back door around partner_visible_tasks.
select is(
  (select count(*) from host_ops_tasks)::int,
  0,
  'partner_admin gets zero rows from host_ops_tasks — the price-carrying view is host/ops only, never a back door'
);

-- Partner B (not assigned) sees nothing
select test_as('partner_admin', 'partner-b', '20000000-0000-0000-0000-0000000000a2');
select is((select count(*) from turnover_tasks)::int, 0, 'a different partner sees zero rows for a task it is not offered/assigned');

-- host_owner cannot change status directly (no UPDATE policy at all for that role)
select test_as('host_owner', 'host-t', '20000000-0000-0000-0000-000000000001');
update turnover_tasks set status = 'verified' where id = '20000000-0000-0000-0000-000000000021';
select is(
  (select status from turnover_tasks where id = '20000000-0000-0000-0000-000000000021'),
  'scheduled',
  'host_owner''s direct UPDATE of status is silently denied by RLS (no matching UPDATE policy) — status stays scheduled'
);

-- ops has both the RLS UPDATE policy and the guard trigger's explicit
-- 'ops' bypass, for the manual-override capability the spec requires
-- ("التجاوز اليدوي دائماً ممكن" — every stuck state has an ops override).
select test_as_ops();
select lives_ok(
  $$ update turnover_tasks set linen_sets_used = 2 where id = '20000000-0000-0000-0000-000000000021' $$,
  'ops can update a non-protected column directly'
);
select lives_ok(
  $$ update turnover_tasks set status = 'cancelled' where id = '20000000-0000-0000-0000-000000000021' $$,
  'ops CAN update the protected status column directly (manual override), unlike every other role'
);

select * from finish();
rollback;
