-- pgTAP: partner/worker RLS isolation, the host-facing fn_task_worker_card()
-- narrow accessor (host never gets raw `workers` rows), and
-- fn_reveal_access_code() gating (assigned worker + 'arrived' event +
-- inside the task window).
--
-- ⟨evt-05⟩ The 'arrived' event has exactly ONE sanctioned producer:
-- fn_mark_arrived(). fn_append_task_event() is one of only two functions in
-- the schema with EXECUTE revoked from the application role (the other is
-- fn_cron_call), because an `arrived` event is not a log line — it is the
-- key fn_reveal_access_code() turns. A caller able to write that event
-- directly authors the condition that opens the unit's door.
--
-- This file's fixture used to mint the event with a bare
-- `select fn_append_task_event(..., 'arrived', ...)` under the ops context,
-- which is the shape the revoke exists to stop; it now fails with
-- `permission denied for function fn_append_task_event`. The call is
-- replaced by the real path — the assigned worker calling fn_mark_arrived()
-- and satisfying its state machine — and the forbidden shortcut is kept as
-- an explicit negative assertion so a re-granted EXECUTE turns this red.
--
-- Requires 000_helpers.sql pre-loaded. Run as `foumn_app`.
begin;
select plan(13);

select test_as_ops();
insert into organizations (id, name) values ('30000000-0000-0000-0000-000000000001', 'Org W');
insert into partners (id, type, name) values
  ('30000000-0000-0000-0000-0000000000a1', 'network', 'Partner A'),
  ('30000000-0000-0000-0000-0000000000a2', 'network', 'Partner B');
insert into workers (id, partner_id, phone, lang, display_name) values
  ('30000000-0000-0000-0000-0000000000b1', '30000000-0000-0000-0000-0000000000a1', '+966500000001', 'ar', 'Worker One'),
  ('30000000-0000-0000-0000-0000000000b2', '30000000-0000-0000-0000-0000000000a2', '+966500000002', 'ar', 'Worker Two');
insert into properties (id, org_id, label, unit_type, access_mode, primary_partner_id, access_secret_encrypted) values
  ('30000000-0000-0000-0000-000000000011', '30000000-0000-0000-0000-000000000001', 'Prop W1', 'studio', 'lockbox', '30000000-0000-0000-0000-0000000000a1', 'enc:secret-w1');
insert into turnover_tasks (id, property_id, kind, window_start, window_end, slack_minutes, status, partner_id, assigned_worker_id)
  values ('30000000-0000-0000-0000-000000000021', '30000000-0000-0000-0000-000000000011', 'turnover', now() - interval '10 minutes', now() + interval '4 hours', 120, 'en_route', '30000000-0000-0000-0000-0000000000a1', '30000000-0000-0000-0000-0000000000b1');

-- worker isolation on the raw `workers` table
select test_as('worker', 'w1', '30000000-0000-0000-0000-0000000000b1');
select is((select count(*) from workers)::int, 1, 'a worker sees exactly its own row in `workers`');
select is((select display_name from workers limit 1), 'Worker One', 'a worker sees its own display_name');

select test_as('worker', 'w2', '30000000-0000-0000-0000-0000000000b2');
select is((select count(*) from turnover_tasks)::int, 0, 'a worker not assigned to any task sees zero turnover_tasks rows');

-- partner isolation
select test_as('partner_admin', 'partner-a', '30000000-0000-0000-0000-0000000000a1');
select is((select count(*) from workers)::int, 1, 'partner_admin sees only its own roster in `workers`');

select test_as('partner_admin', 'partner-b', '30000000-0000-0000-0000-0000000000a2');
select is((select count(*) from workers)::int, 1, 'a different partner_admin sees only ITS own roster, not the other partner''s');

-- host never gets raw worker rows, only the narrow card via fn_task_worker_card()
select test_as('host_owner', 'host-w', '30000000-0000-0000-0000-000000000001');
select is((select count(*) from workers)::int, 0, 'host_owner has zero visibility into the raw `workers` table');
select results_eq(
  $$ select worker_display_name, partner_name from fn_task_worker_card('30000000-0000-0000-0000-000000000021') $$,
  $$ values ('Worker One'::text, 'Partner A'::text) $$,
  'fn_task_worker_card() gives the host the worker''s name + company for its own task'
);

select test_as('partner_admin', 'partner-a', '30000000-0000-0000-0000-0000000000a1');
select throws_like(
  $$ select worker_display_name from fn_task_worker_card('30000000-0000-0000-0000-000000000021') $$,
  '%host_owner only%',
  'fn_task_worker_card() explicitly rejects a partner_admin caller'
);

-- fn_reveal_access_code(): denied before 'arrived', allowed after, denied to the wrong worker
select test_as('worker', 'w1', '30000000-0000-0000-0000-0000000000b1');
select throws_like(
  $$ select fn_reveal_access_code('30000000-0000-0000-0000-000000000021') $$,
  '%before an "arrived" event%',
  'fn_reveal_access_code() refuses before any "arrived" event is recorded'
);

-- The forbidden shortcut, asserted as forbidden ⟨evt-05⟩. Still in the w1
-- context: this is the exact caller that would profit from forging the
-- event, and the app role has no EXECUTE on the function at all.
select throws_like(
  $$ select fn_append_task_event('30000000-0000-0000-0000-000000000021', 'arrived', 'w1') $$,
  '%permission denied for function fn_append_task_event%',
  '⟨evt-05⟩ nobody writes an "arrived" event by calling fn_append_task_event() — EXECUTE is revoked from the app role'
);

-- The sanctioned path: fn_mark_arrived() is security-definer, so it reaches
-- fn_append_task_event() as the owner, but only after checking that the
-- caller is the assigned worker and the task is actually en_route. The
-- revoke above does not remove the capability, it routes it through the
-- state machine.
select lives_ok(
  $$ select fn_mark_arrived('30000000-0000-0000-0000-000000000021') $$,
  'the assigned worker records its arrival through fn_mark_arrived() — the only producer of an "arrived" event'
);

select is(
  (select fn_reveal_access_code('30000000-0000-0000-0000-000000000021')),
  'enc:secret-w1',
  'the assigned worker reveals the access code after a valid "arrived" event inside the window'
);

select test_as('worker', 'w2', '30000000-0000-0000-0000-0000000000b2');
select throws_like(
  $$ select fn_reveal_access_code('30000000-0000-0000-0000-000000000021') $$,
  '%not assigned to this worker%',
  'a worker who is NOT assigned to the task is refused even after arrival'
);

select * from finish();
rollback;
