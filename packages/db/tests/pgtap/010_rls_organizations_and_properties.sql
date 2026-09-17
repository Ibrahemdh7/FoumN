-- pgTAP: organizations/properties RLS — host_owner sees only its own org;
-- a different org sees nothing; ops sees everything.
-- Run as the `foumn_app` login (see README) — as the table owner, RLS is
-- bypassed entirely and this file would pass vacuously. Requires
-- 000_helpers.sql to already be loaded (as a superuser/owner) — see README.
begin;
select plan(7);

select test_as_ops();
insert into organizations (id, name) values
  ('10000000-0000-0000-0000-000000000001', 'Org A'),
  ('10000000-0000-0000-0000-000000000002', 'Org B');
insert into partners (id, type, name) values ('10000000-0000-0000-0000-0000000000f1', 'network', 'Net Partner');
insert into properties (id, org_id, label, unit_type, access_mode, primary_partner_id) values
  ('10000000-0000-0000-0000-000000000011', '10000000-0000-0000-0000-000000000001', 'Prop A1', 'studio', 'lockbox', '10000000-0000-0000-0000-0000000000f1'),
  ('10000000-0000-0000-0000-000000000012', '10000000-0000-0000-0000-000000000002', 'Prop B1', 'studio', 'lockbox', '10000000-0000-0000-0000-0000000000f1');

-- host_owner of Org A
select test_as('host_owner', 'host-a', '10000000-0000-0000-0000-000000000001');
select is((select count(*) from organizations)::int, 1, 'host_owner sees exactly its own organization row');
select is((select count(*) from properties)::int, 1, 'host_owner sees exactly its own org''s properties');
select is((select id from properties limit 1), '10000000-0000-0000-0000-000000000011'::uuid, 'host_owner sees the correct property id');

-- host_owner of Org B must not see Org A's rows
select test_as('host_owner', 'host-b', '10000000-0000-0000-0000-000000000002');
select is((select count(*) from organizations)::int, 1, 'Org B host sees exactly its own organization row');
select is((select count(*) from properties)::int, 1, 'Org B host does not see Org A''s property');

-- a host with no matching org at all sees nothing
select test_as('host_owner', 'host-nobody', '99999999-9999-9999-9999-999999999999');
select is((select count(*) from organizations)::int, 0, 'a host scoped to an unknown org sees zero organizations');
select is((select count(*) from properties)::int, 0, 'a host scoped to an unknown org sees zero properties');

select * from finish();
rollback;
