-- pgTAP: turnover_tasks RLS (host/partner/worker scoping), the
-- partner_visible_tasks column-safe view, and the column guard trigger
-- that denies a direct UPDATE of status/price_* for non-ops roles.
-- Requires 000_helpers.sql pre-loaded (see README). Run as `foumn_app`.
begin;
select plan(9);

select test_as_ops();
insert into organizations (id, name) values ('20000000-0000-0000-0000-000000000001', 'Org T');
insert into partners (id, type, name) values
  ('20000000-0000-0000-0000-0000000000a1', 'network', 'Partner A'),
  ('20000000-0000-0000-0000-0000000000a2', 'network', 'Partner B');
insert into properties (id, org_id, label, unit_type, access_mode, primary_partner_id) values
  ('20000000-0000-0000-0000-000000000011', '20000000-0000-0000-0000-000000000001', 'Prop T1', 'studio', 'lockbox', '20000000-0000-0000-0000-0000000000a1');
insert into turnover_tasks (id, property_id, kind, window_start, window_end, slack_minutes, status, partner_id, price_base_halalas, price_total_halalas)
  values ('20000000-0000-0000-0000-000000000021', '20000000-0000-0000-0000-000000000011', 'turnover', now(), now() + interval '4 hours', 120, 'scheduled', '20000000-0000-0000-0000-0000000000a1', 4000, 4000);

-- host sees its own task with full price columns
select test_as('host_owner', 'host-t', '20000000-0000-0000-0000-000000000001');
select is((select count(*) from turnover_tasks)::int, 1, 'host_owner sees its own org''s task');
select is((select price_total_halalas from turnover_tasks limit 1)::int, 4000, 'host_owner sees the real price_total_halalas on the base table');

-- Partner A (assigned) sees it via partner_visible_tasks with no raw price columns
select test_as('partner_admin', 'partner-a', '20000000-0000-0000-0000-0000000000a1');
select is((select count(*) from turnover_tasks)::int, 1, 'partner_admin (assigned) sees its own task on the base table');
select is((select count(*) from partner_visible_tasks)::int, 1, 'partner_admin sees its task via partner_visible_tasks');
select throws_like(
  $$ select price_total_halalas from partner_visible_tasks limit 1 $$,
  '%column%does not exist%',
  'partner_visible_tasks does not expose price_total_halalas at all'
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
