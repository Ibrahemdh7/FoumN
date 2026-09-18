-- pgTAP: one illegal transition per fn_* in
-- sql/020_functions_task_transitions.sql — each must raise a clear
-- exception and leave the row unchanged, never silently no-op. Requires
-- 000_helpers.sql pre-loaded. Run as `foumn_app` (these functions are
-- SECURITY DEFINER, callable regardless of RLS — this file is about the
-- functions' own state-machine guards, not row visibility).
begin;
select plan(12);

select test_as_ops();
insert into organizations (id, name) values ('40000000-0000-0000-0000-000000000001', 'Org X');
insert into partners (id, type, name) values ('40000000-0000-0000-0000-0000000000a1', 'network', 'Partner X');
insert into workers (id, partner_id, phone, lang, display_name) values ('40000000-0000-0000-0000-0000000000b1', '40000000-0000-0000-0000-0000000000a1', '+966500000009', 'ar', 'Worker X');
insert into properties (id, org_id, label, unit_type, access_mode, primary_partner_id) values
  ('40000000-0000-0000-0000-000000000011', '40000000-0000-0000-0000-000000000001', 'Prop X1', 'studio', 'lockbox', '40000000-0000-0000-0000-0000000000a1');

-- a freshly 'scheduled' task
insert into turnover_tasks (id, property_id, kind, window_start, window_end, slack_minutes, status)
  values ('40000000-0000-0000-0000-000000000021', '40000000-0000-0000-0000-000000000011', 'turnover', now(), now() + interval '4 hours', 120, 'scheduled');

select throws_like(
  $$ select fn_accept_offer('00000000-0000-0000-0000-000000000000') $$,
  '%not found%',
  'fn_accept_offer() on a nonexistent offer id raises, not silently no-ops'
);
select throws_like(
  $$ select fn_assign_worker('40000000-0000-0000-0000-000000000021', '40000000-0000-0000-0000-0000000000b1') $$,
  '%expected accepted%',
  'fn_assign_worker() on a scheduled (not accepted) task is illegal'
);
select throws_like(
  $$ select fn_mark_en_route('40000000-0000-0000-0000-000000000021') $$,
  '%expected accepted%',
  'fn_mark_en_route() on a scheduled task is illegal'
);
select throws_like(
  $$ select fn_mark_arrived('40000000-0000-0000-0000-000000000021') $$,
  '%expected en_route%',
  'fn_mark_arrived() on a scheduled task is illegal'
);
select throws_like(
  $$ select fn_start_task('40000000-0000-0000-0000-000000000021') $$,
  '%expected en_route%',
  'fn_start_task() on a scheduled task is illegal'
);
select throws_like(
  $$ select fn_complete_task('40000000-0000-0000-0000-000000000021', false) $$,
  '%expected in_progress%',
  'fn_complete_task() on a scheduled task is illegal'
);
select throws_like(
  $$ select fn_verify_task('40000000-0000-0000-0000-000000000021') $$,
  '%expected completed%',
  'fn_verify_task() on a scheduled task is illegal'
);
select throws_like(
  $$ select fn_dispute_task('40000000-0000-0000-0000-000000000021', 'because') $$,
  '%expected completed or verified%',
  'fn_dispute_task() on a scheduled task is illegal'
);
select throws_like(
  $$ select fn_dispute_task('40000000-0000-0000-0000-000000000021', '') $$,
  '%a reason is required%',
  'fn_dispute_task() with an empty reason is rejected regardless of status'
);
select throws_like(
  $$ select fn_resolve_dispute('40000000-0000-0000-0000-000000000021', 'approve', 'because') $$,
  '%expected disputed%',
  'fn_resolve_dispute() on a non-disputed task is illegal'
);

-- role check (not the status check): a worker may never call fn_offer_task
select test_as('worker', 'w1', '40000000-0000-0000-0000-0000000000b1');
select throws_like(
  $$ select fn_offer_task('40000000-0000-0000-0000-000000000021', '40000000-0000-0000-0000-0000000000a1', 'sequential', 30) $$,
  '%requires role%',
  'fn_offer_task() explicitly rejects a worker-role caller with a role-requirement message'
);
select test_as_ops();

-- and the row must be completely unchanged after every rejected call above
select is(
  (select status from turnover_tasks where id = '40000000-0000-0000-0000-000000000021'),
  'scheduled',
  'the task status is untouched after every illegal transition attempt above'
);

select * from finish();
rollback;
