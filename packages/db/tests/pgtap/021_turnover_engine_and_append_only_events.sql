-- pgTAP: the Turnover Engine trigger (window/slack/kind computation, never
-- duplicating a task for one booking, recomputing the previous booking's
-- window) and task_events' true append-only guarantee. Requires
-- 000_helpers.sql pre-loaded. Run as `foumn_app`.
begin;
select plan(8);

select test_as_ops();
insert into organizations (id, name) values ('50000000-0000-0000-0000-000000000001', 'Org E');
insert into partners (id, type, name) values ('50000000-0000-0000-0000-0000000000a1', 'network', 'Partner E');
insert into properties (id, org_id, label, unit_type, access_mode, primary_partner_id, checkout_time, checkin_time) values
  ('50000000-0000-0000-0000-000000000011', '50000000-0000-0000-0000-000000000001', 'Prop E1', 'studio', 'lockbox', '50000000-0000-0000-0000-0000000000a1', '12:00:00', '16:00:00');

-- a 2-night stay, then a re-sync of the SAME booking (same id, unchanged
-- dates) must never create a second task.
insert into bookings (id, property_id, checkin_date, checkout_date, status)
  values ('50000000-0000-0000-0000-00000000000a', '50000000-0000-0000-0000-000000000011', current_date, current_date + 2, 'confirmed');
update bookings set status = 'confirmed' where id = '50000000-0000-0000-0000-00000000000a'; -- re-sync, no real change

select is(
  (select count(*) from turnover_tasks where booking_id = '50000000-0000-0000-0000-00000000000a')::int,
  1,
  'inserting then re-syncing the same booking never creates a duplicate task'
);
select is(
  (select kind from turnover_tasks where booking_id = '50000000-0000-0000-0000-00000000000a'),
  'turnover',
  'a 2-night stay produces a `turnover` (not `deep`) task'
);
select is(
  (select window_end from turnover_tasks where booking_id = '50000000-0000-0000-0000-00000000000a'),
  ((current_date + 2)::timestamp + time '12:00:00') at time zone 'Asia/Riyadh' + interval '24 hours',
  'with no next booking yet, window_end defaults to window_start (checkout_date + checkout_time) + 24h'
);

-- a 7-night booking -> `deep`
insert into bookings (id, property_id, checkin_date, checkout_date, status)
  values ('50000000-0000-0000-0000-00000000000c', '50000000-0000-0000-0000-000000000011', current_date + 10, current_date + 17, 'confirmed');
select is(
  (select kind from turnover_tasks where booking_id = '50000000-0000-0000-0000-00000000000c'),
  'deep',
  'a 7-night stay produces a `deep` task'
);

-- a booking immediately after the first must recompute the FIRST task's
-- window_end to land on its own check-in.
insert into bookings (id, property_id, checkin_date, checkout_date, status)
  values ('50000000-0000-0000-0000-00000000000b', '50000000-0000-0000-0000-000000000011', current_date + 2, current_date + 4, 'confirmed');
select is(
  (select window_end from turnover_tasks where booking_id = '50000000-0000-0000-0000-00000000000a'),
  ((current_date + 2)::timestamp + time '16:00:00') at time zone 'Asia/Riyadh',
  'inserting the next booking recomputes the PREVIOUS task''s window_end to that booking''s check-in'
);

-- cancelling a booking cancels its (still-scheduled) task
update bookings set status = 'cancelled' where id = '50000000-0000-0000-0000-00000000000c';
select is(
  (select status from turnover_tasks where booking_id = '50000000-0000-0000-0000-00000000000c'),
  'cancelled',
  'cancelling a booking cancels its still-scheduled task'
);

-- append-only task_events: nobody, not even ops, may UPDATE or DELETE
select throws_like(
  $$ update task_events set type = 'tampered' where id = (select id from task_events limit 1) $$,
  '%append-only%',
  'UPDATE on task_events is rejected even for ops'
);
select throws_like(
  $$ delete from task_events where id = (select id from task_events limit 1) $$,
  '%append-only%',
  'DELETE on task_events is rejected even for ops'
);

select * from finish();
rollback;
