-- مولَّد تلقائياً من packages/db/sql/020_functions_task_transitions.sql
-- لا تحرّر هذا الملف — حرّر المصدر ثم: npm run supabase:migrations --workspace=@foumn/db

-- 020_functions_task_transitions.sql — every legal turnover_tasks state
-- change, as a SECURITY DEFINER function. Spec: "الانتقالات كلها دوال RPC
-- تتحقق من الحالة السابقة وتسجّل حدثاً في task_events".
--
-- Each function:
--   1. locks the task row (SELECT ... FOR UPDATE) to serialize concurrent
--      transitions on the same task,
--   2. validates the CURRENT status is one this transition is legal from,
--      raising a clear, specific exception otherwise (errcode 22023 —
--      invalid_parameter_value — so callers can distinguish "illegal
--      transition" from a generic permission or not-found error),
--   3. checks the calling role is allowed to perform this transition,
--   4. sets the `app.fn_write` bypass flag (transaction-local) so
--      sql/010_rls_policies.sql's column guard trigger lets the UPDATE
--      through, then performs the UPDATE,
--   5. appends a row to task_events.
--
-- All are `security definer` and owned by the migration role, so — per the
-- note atop sql/010_rls_policies.sql — they bypass RLS for their own
-- internal writes regardless of which app role is calling them.

create or replace function fn_lock_task(p_task_id uuid)
returns turnover_tasks
language plpgsql as $$
declare
  v_task turnover_tasks;
begin
  select * into v_task from turnover_tasks where id = p_task_id for update;
  if not found then
    raise exception 'turnover_tasks % not found', p_task_id using errcode = 'P0002';
  end if;
  return v_task;
end;
$$;

create or replace function fn_require_role(p_roles text[])
returns void
language plpgsql as $$
begin
  if current_app_role() is null or not (current_app_role() = any (p_roles)) then
    raise exception 'this action requires role %, caller is %', p_roles, current_app_role()
      using errcode = '42501';
  end if;
end;
$$;

create or replace function fn_append_task_event(p_task_id uuid, p_type text, p_actor_id text, p_meta jsonb default '{}'::jsonb)
returns void
language sql as $$
  insert into task_events (task_id, type, actor_id, meta) values (p_task_id, p_type, p_actor_id, p_meta);
$$;

-- تحصين: PostgreSQL يمنح EXECUTE للعموم افتراضياً على كل دالة جديدة. المراجعة
-- وصفت ذلك بأنه حاجز أمني: الشريك يزوّر حدث «وصلت» ثم يستغل
-- fn_reveal_access_code التي تشترطه. الاختبار الفعلي أثبت أن التزوير يفشل —
-- سياسة RLS على task_events ترفض الإدخال لأن الدالة تعمل بصلاحيات المُستدعي
-- (لا security definer). فليس حاجزاً.
--
-- لكنه اعتماد على طبقة واحدة: أي سياسة INSERT متساهلة تُضاف لاحقاً على
-- task_events تفتح الثغرة فوراً. فنسحب EXECUTE صراحةً ليكون الدفاع طبقتين.
-- دوال الانتقال (security definer، مملوكة لدور الهجرة) تبقى قادرة على ندائها.
revoke execute on function fn_append_task_event(uuid, text, text, jsonb) from public;

-- ── fn_offer_task: scheduled -> offered ─────────────────────────────────
-- Called by the Dispatch job (sql/dispatch.sql owned by another package's
-- cron entrypoint, running as ops) for the primary partner first, the
-- backup after timeout, or both at once when slack_minutes < 24h (broadcast).
create or replace function fn_offer_task(
  p_task_id uuid,
  p_partner_id uuid,
  p_mode offer_mode default 'sequential',
  p_ttl_minutes integer default 30
)
returns turnover_tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task turnover_tasks;
begin
  perform fn_require_role(array['ops']);
  perform set_config('app.fn_write', 'on', true);

  v_task := fn_lock_task(p_task_id);
  if v_task.status not in ('scheduled', 'escalated') then
    raise exception 'cannot offer task %: status is %, expected scheduled or escalated', p_task_id, v_task.status
      using errcode = '22023';
  end if;

  insert into task_offers (task_id, partner_id, mode, expires_at, response)
  values (p_task_id, p_partner_id, p_mode, now() + make_interval(mins => p_ttl_minutes), 'pending');

  update turnover_tasks set status = 'offered', partner_id = p_partner_id, updated_at = now()
  where id = p_task_id
  returning * into v_task;

  perform fn_append_task_event(p_task_id, 'offered', current_app_user(), jsonb_build_object('partner_id', p_partner_id, 'mode', p_mode));
  return v_task;
end;
$$;

-- ── fn_accept_offer: offered -> accepted ────────────────────────────────
create or replace function fn_accept_offer(p_offer_id uuid)
returns turnover_tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  v_offer task_offers;
  v_task turnover_tasks;
begin
  perform fn_require_role(array['partner_admin', 'ops']);

  select * into v_offer from task_offers where id = p_offer_id for update;
  if not found then
    raise exception 'task_offers % not found', p_offer_id using errcode = 'P0002';
  end if;
  if current_app_role() = 'partner_admin' and v_offer.partner_id <> current_app_org() then
    raise exception 'offer % does not belong to this partner' , p_offer_id using errcode = '42501';
  end if;
  if v_offer.response <> 'pending' then
    raise exception 'offer % already resolved: %', p_offer_id, v_offer.response using errcode = '22023';
  end if;
  if v_offer.expires_at < now() then
    raise exception 'offer % expired at %', p_offer_id, v_offer.expires_at using errcode = '22023';
  end if;

  v_task := fn_lock_task(v_offer.task_id);
  if v_task.status <> 'offered' then
    raise exception 'cannot accept offer for task %: status is %, expected offered', v_task.id, v_task.status
      using errcode = '22023';
  end if;

  perform set_config('app.fn_write', 'on', true);

  update task_offers set response = 'accepted', responded_at = now() where id = p_offer_id;
  -- Any other still-pending offer for this task (broadcast mode) loses.
  update task_offers set response = 'expired', responded_at = now()
  where task_id = v_task.id and id <> p_offer_id and response = 'pending';

  update turnover_tasks set status = 'accepted', partner_id = v_offer.partner_id, updated_at = now()
  where id = v_task.id
  returning * into v_task;

  perform fn_append_task_event(v_task.id, 'accepted', current_app_user(), jsonb_build_object('offer_id', p_offer_id, 'partner_id', v_offer.partner_id));
  return v_task;
end;
$$;

-- ── fn_assign_worker: partner assigns one of its workers (status stays 'accepted') ──
create or replace function fn_assign_worker(p_task_id uuid, p_worker_id uuid)
returns turnover_tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task turnover_tasks;
  v_worker workers;
begin
  perform fn_require_role(array['partner_admin', 'ops']);

  v_task := fn_lock_task(p_task_id);
  if v_task.status <> 'accepted' then
    raise exception 'cannot assign a worker to task %: status is %, expected accepted', p_task_id, v_task.status
      using errcode = '22023';
  end if;

  select * into v_worker from workers where id = p_worker_id;
  if not found or v_worker.partner_id <> v_task.partner_id then
    raise exception 'worker % does not belong to the task''s partner', p_worker_id using errcode = '22023';
  end if;
  if current_app_role() = 'partner_admin' and v_task.partner_id <> current_app_org() then
    raise exception 'task % does not belong to this partner', p_task_id using errcode = '42501';
  end if;

  perform set_config('app.fn_write', 'on', true);
  update turnover_tasks set assigned_worker_id = p_worker_id, updated_at = now()
  where id = p_task_id
  returning * into v_task;

  perform fn_append_task_event(p_task_id, 'worker_assigned', current_app_user(), jsonb_build_object('worker_id', p_worker_id));
  return v_task;
end;
$$;

-- ── fn_mark_en_route: accepted -> en_route ──────────────────────────────
create or replace function fn_mark_en_route(p_task_id uuid, p_meta jsonb default '{}'::jsonb)
returns turnover_tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task turnover_tasks;
begin
  perform fn_require_role(array['worker', 'ops']);
  v_task := fn_lock_task(p_task_id);

  if current_app_role() = 'worker' and v_task.assigned_worker_id <> current_app_org() then
    raise exception 'task % is not assigned to this worker', p_task_id using errcode = '42501';
  end if;
  if v_task.status <> 'accepted' then
    raise exception 'cannot mark task % en_route: status is %, expected accepted', p_task_id, v_task.status
      using errcode = '22023';
  end if;
  if v_task.assigned_worker_id is null then
    raise exception 'task % has no assigned worker yet', p_task_id using errcode = '22023';
  end if;

  perform set_config('app.fn_write', 'on', true);
  update turnover_tasks set status = 'en_route', updated_at = now() where id = p_task_id returning * into v_task;

  perform fn_append_task_event(p_task_id, 'en_route', current_app_user(), p_meta);
  return v_task;
end;
$$;

-- ── fn_mark_arrived: logs "وصلت" — required before fn_reveal_access_code will work ──
-- Does not change `status` (still en_route): arrival, before-photos and the
-- checklist all happen while en_route; fn_start_task below is the explicit
-- "بدء التنفيذ" the worker taps once they're ready to start cleaning.
create or replace function fn_mark_arrived(p_task_id uuid, p_meta jsonb default '{}'::jsonb)
returns turnover_tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task turnover_tasks;
begin
  perform fn_require_role(array['worker', 'ops']);
  v_task := fn_lock_task(p_task_id);

  if current_app_role() = 'worker' and v_task.assigned_worker_id <> current_app_org() then
    raise exception 'task % is not assigned to this worker', p_task_id using errcode = '42501';
  end if;
  if v_task.status <> 'en_route' then
    raise exception 'cannot mark task % arrived: status is %, expected en_route', p_task_id, v_task.status
      using errcode = '22023';
  end if;

  perform set_config('app.fn_write', 'on', true);
  update turnover_tasks set updated_at = now() where id = p_task_id returning * into v_task;

  perform fn_append_task_event(p_task_id, 'arrived', current_app_user(), p_meta);
  return v_task;
end;
$$;

-- ── fn_start_task: en_route -> in_progress (requires a prior 'arrived' event) ──
create or replace function fn_start_task(p_task_id uuid)
returns turnover_tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task turnover_tasks;
begin
  perform fn_require_role(array['worker', 'ops']);
  v_task := fn_lock_task(p_task_id);

  if current_app_role() = 'worker' and v_task.assigned_worker_id <> current_app_org() then
    raise exception 'task % is not assigned to this worker', p_task_id using errcode = '42501';
  end if;
  if v_task.status <> 'en_route' then
    raise exception 'cannot start task %: status is %, expected en_route', p_task_id, v_task.status
      using errcode = '22023';
  end if;
  if not exists (select 1 from task_events where task_id = p_task_id and type = 'arrived') then
    raise exception 'task % cannot start before an "arrived" event is recorded', p_task_id using errcode = '22023';
  end if;

  perform set_config('app.fn_write', 'on', true);
  update turnover_tasks set status = 'in_progress', updated_at = now() where id = p_task_id returning * into v_task;

  perform fn_append_task_event(p_task_id, 'started', current_app_user());
  return v_task;
end;
$$;

-- ── fn_complete_task: in_progress -> completed ──────────────────────────
create or replace function fn_complete_task(p_task_id uuid, p_pending_upload boolean default false)
returns turnover_tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task turnover_tasks;
begin
  perform fn_require_role(array['worker', 'ops']);
  v_task := fn_lock_task(p_task_id);

  if current_app_role() = 'worker' and v_task.assigned_worker_id <> current_app_org() then
    raise exception 'task % is not assigned to this worker', p_task_id using errcode = '42501';
  end if;
  if v_task.status <> 'in_progress' then
    raise exception 'cannot complete task %: status is %, expected in_progress', p_task_id, v_task.status
      using errcode = '22023';
  end if;

  perform set_config('app.fn_write', 'on', true);
  update turnover_tasks set status = 'completed', pending_upload = p_pending_upload, updated_at = now()
  where id = p_task_id
  returning * into v_task;

  perform fn_append_task_event(p_task_id, 'completed', current_app_user(), jsonb_build_object('pending_upload', p_pending_upload));
  -- Kit consumption ledger + linen bookkeeping happen in
  -- sql/040_triggers_inventory_and_billing.sql via an AFTER UPDATE trigger.
  return v_task;
end;
$$;

-- ── fn_verify_task: completed -> verified ("اعتماد أو تلقائي") ──────────
create or replace function fn_verify_task(p_task_id uuid)
returns turnover_tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task turnover_tasks;
begin
  perform fn_require_role(array['host_owner', 'ops']);
  v_task := fn_lock_task(p_task_id);

  if current_app_role() = 'host_owner' and not exists (
    select 1 from properties p where p.id = v_task.property_id and p.org_id = current_app_org()
  ) then
    raise exception 'task % does not belong to this organization', p_task_id using errcode = '42501';
  end if;
  if v_task.status <> 'completed' then
    raise exception 'cannot verify task %: status is %, expected completed', p_task_id, v_task.status
      using errcode = '22023';
  end if;
  if v_task.pending_upload then
    raise exception 'task % still has photos pending upload', p_task_id using errcode = '22023';
  end if;

  perform set_config('app.fn_write', 'on', true);
  update turnover_tasks set status = 'verified', updated_at = now() where id = p_task_id returning * into v_task;

  perform fn_append_task_event(p_task_id, 'verified', current_app_user());
  -- Invoice line generation happens in sql/040_triggers_inventory_and_billing.sql.
  return v_task;
end;
$$;

-- ── fn_dispute_task: completed|verified -> disputed ─────────────────────
create or replace function fn_dispute_task(p_task_id uuid, p_reason text)
returns turnover_tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task turnover_tasks;
begin
  perform fn_require_role(array['host_owner', 'ops']);
  if p_reason is null or length(trim(p_reason)) = 0 then
    raise exception 'a reason is required to dispute a task' using errcode = '22023';
  end if;

  v_task := fn_lock_task(p_task_id);
  if current_app_role() = 'host_owner' and not exists (
    select 1 from properties p where p.id = v_task.property_id and p.org_id = current_app_org()
  ) then
    raise exception 'task % does not belong to this organization', p_task_id using errcode = '42501';
  end if;
  if v_task.status not in ('completed', 'verified') then
    raise exception 'cannot dispute task %: status is %, expected completed or verified', p_task_id, v_task.status
      using errcode = '22023';
  end if;

  perform set_config('app.fn_write', 'on', true);
  update turnover_tasks set status = 'disputed', updated_at = now() where id = p_task_id returning * into v_task;

  perform fn_append_task_event(p_task_id, 'disputed', current_app_user(), jsonb_build_object('reason', p_reason));
  -- Billing is halted while disputed: sql/040_triggers_inventory_and_billing.sql
  -- checks task status before generating/settling an invoice line.
  return v_task;
end;
$$;

-- ── fn_resolve_dispute: disputed -> verified | billed | (+ optional reclean) ──
-- p_decision: 'approve' (verify as-is), 'partial_credit' (verify + credit
-- note via price_adjustments, applied by the billing layer against
-- p_task_id's invoice line once one exists), 'reclean' (verify original at
-- zero fault to host, spawn a child `reclean` task on the partner's tab).
create or replace function fn_resolve_dispute(
  p_task_id uuid,
  p_decision text,
  p_reason text,
  p_credit_halalas integer default 0
)
returns turnover_tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task turnover_tasks;
  v_child_id uuid;
begin
  perform fn_require_role(array['ops']);
  if p_decision not in ('approve', 'partial_credit', 'reclean') then
    raise exception 'unknown dispute decision %, expected approve|partial_credit|reclean', p_decision
      using errcode = '22023';
  end if;
  if p_reason is null or length(trim(p_reason)) = 0 then
    raise exception 'a reason is required to resolve a dispute' using errcode = '22023';
  end if;

  v_task := fn_lock_task(p_task_id);
  if v_task.status <> 'disputed' then
    raise exception 'cannot resolve dispute for task %: status is %, expected disputed', p_task_id, v_task.status
      using errcode = '22023';
  end if;

  perform set_config('app.fn_write', 'on', true);
  update turnover_tasks set status = 'verified', updated_at = now() where id = p_task_id returning * into v_task;

  if p_decision = 'reclean' then
    insert into turnover_tasks (
      booking_id, property_id, kind, parent_task_id, window_start, window_end, slack_minutes,
      status, partner_id, kit_id, price_base_halalas, price_kit_halalas, price_urgent_fee_halalas,
      price_total_halalas, partner_share_pct
    ) values (
      v_task.booking_id, v_task.property_id, 'reclean', v_task.id,
      now(), now() + interval '4 hours', 120,
      'scheduled', v_task.partner_id, v_task.kit_id, 0, 0, 0, 0, 0
    ) returning id into v_child_id;

    perform fn_append_task_event(v_child_id, 'created_from_dispute', current_app_user(), jsonb_build_object('parent_task_id', v_task.id));
  end if;

  perform fn_append_task_event(
    p_task_id, 'dispute_resolved', current_app_user(),
    jsonb_build_object('decision', p_decision, 'reason', p_reason, 'credit_halalas', p_credit_halalas, 'child_task_id', v_child_id)
  );
  return v_task;
end;
$$;

-- ── fn_cancel_task: any non-terminal status -> cancelled ────────────────
create or replace function fn_cancel_task(p_task_id uuid, p_reason text)
returns turnover_tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task turnover_tasks;
  v_late boolean;
begin
  perform fn_require_role(array['host_owner', 'partner_admin', 'ops']);
  if p_reason is null or length(trim(p_reason)) = 0 then
    raise exception 'a reason is required to cancel a task' using errcode = '22023';
  end if;

  v_task := fn_lock_task(p_task_id);
  if current_app_role() = 'host_owner' and not exists (
    select 1 from properties p where p.id = v_task.property_id and p.org_id = current_app_org()
  ) then
    raise exception 'task % does not belong to this organization', p_task_id using errcode = '42501';
  end if;
  if current_app_role() = 'partner_admin' and v_task.partner_id <> current_app_org() then
    raise exception 'task % does not belong to this partner', p_task_id using errcode = '42501';
  end if;
  if v_task.status in ('completed', 'verified', 'billed', 'cancelled') then
    raise exception 'cannot cancel task %: status is % (already finished or cancelled)', p_task_id, v_task.status
      using errcode = '22023';
  end if;

  -- "الإلغاء بعد «في الطريق» يُعامل كمهمة بسعر كامل" — late cancellation
  -- keeps the full price; the billing job reads this flag off the event meta.
  v_late := v_task.status in ('en_route', 'in_progress');

  perform set_config('app.fn_write', 'on', true);
  update turnover_tasks set status = 'cancelled', updated_at = now() where id = p_task_id returning * into v_task;

  perform fn_append_task_event(p_task_id, 'cancelled', current_app_user(), jsonb_build_object('reason', p_reason, 'late', v_late));
  return v_task;
end;
$$;

-- ── fn_escalate_task: any active status -> escalated ────────────────────
-- Called by the SLA job (predictive breach, double-reject) or ops.
create or replace function fn_escalate_task(p_task_id uuid, p_reason text)
returns turnover_tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task turnover_tasks;
begin
  perform fn_require_role(array['ops']);

  v_task := fn_lock_task(p_task_id);
  if v_task.status in ('completed', 'verified', 'billed', 'cancelled', 'disputed') then
    raise exception 'cannot escalate task %: status is % (already finished)', p_task_id, v_task.status
      using errcode = '22023';
  end if;

  perform set_config('app.fn_write', 'on', true);
  update turnover_tasks set status = 'escalated', updated_at = now() where id = p_task_id returning * into v_task;

  perform fn_append_task_event(p_task_id, 'escalated', current_app_user(), jsonb_build_object('reason', p_reason));
  return v_task;
end;
$$;

-- ── fn_create_manual_task: host-initiated "طلب تنظيف يدوي" ──────────────
-- Not one of the state *transitions* above, but creation needs the same
-- write-through-a-function discipline (price pinning from price_book) so
-- a host can never set their own price. Spec: Host Portal "طلب يدوي".
create or replace function fn_create_manual_task(
  p_property_id uuid,
  p_window_start timestamptz,
  p_window_end timestamptz,
  p_kind task_kind default 'manual'
)
returns turnover_tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  v_property properties;
  v_price price_book;
  v_task turnover_tasks;
  v_base integer;
begin
  perform fn_require_role(array['host_owner', 'ops']);

  select * into v_property from properties where id = p_property_id;
  if not found then
    raise exception 'property % not found', p_property_id using errcode = 'P0002';
  end if;
  if current_app_role() = 'host_owner' and v_property.org_id <> current_app_org() then
    raise exception 'property % does not belong to this organization', p_property_id using errcode = '42501';
  end if;
  if p_window_end <= p_window_start then
    raise exception 'window_end must be after window_start' using errcode = '22023';
  end if;

  select * into v_price from price_book
  where unit_type is null or unit_type = v_property.unit_type
  order by (unit_type is not null) desc, valid_from desc
  limit 1;

  v_base := coalesce(v_price.urgent_fee_halalas, 0); -- TODO(M2): plug the real payg/manual price once plans wiring lands.

  perform set_config('app.fn_write', 'on', true);
  insert into turnover_tasks (
    property_id, kind, window_start, window_end, slack_minutes, status,
    partner_id, price_base_halalas, price_kit_halalas, price_urgent_fee_halalas,
    price_total_halalas, partner_share_pct
  ) values (
    p_property_id, p_kind, p_window_start, p_window_end,
    -- slack = النافذة − مدة التنفيذ المتوقعة، بنفس صيغة fn_generate_turnover_task
    -- (sql/030). المهام اليدوية كانت تحسبه = النافذة كاملة، فتطول مهلة العرض
    -- (min(30, slack/3)) ويسقط شرط البث للاحتياطي ورسوم العاجل (slack < 180).
    greatest(
      0,
      extract(epoch from (p_window_end - p_window_start))::integer / 60
        - fn_expected_execution_minutes(p_kind)
    ),
    'scheduled', v_property.primary_partner_id, v_base, 0, 0, v_base, 0
  ) returning * into v_task;

  perform fn_append_task_event(v_task.id, 'created_manual', current_app_user(), jsonb_build_object('property_id', p_property_id));
  return v_task;
end;
$$;

-- ── fn_bill_invoice: verified -> billed (issues the weekly invoice) ─────
-- Not one of the 12 core transitions but required to make `billed` (a real
-- enum member of task_status) reachable at all: the weekly billing job
-- calls this once per invoice to move it from 'draft' to 'issued' and mark
-- every verified task it covers as 'billed'. Spec: "دورة حياة المهمة ...
-- مفوترة billed"; "invoice أسبوعية ... تسلسل غير قابل للحذف".
create or replace function fn_bill_invoice(p_invoice_id uuid)
returns invoices
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invoice invoices;
begin
  perform fn_require_role(array['ops']);

  select * into v_invoice from invoices where id = p_invoice_id for update;
  if not found then
    raise exception 'invoice % not found', p_invoice_id using errcode = 'P0002';
  end if;
  if v_invoice.status <> 'draft' then
    raise exception 'cannot bill invoice %: status is %, expected draft', p_invoice_id, v_invoice.status
      using errcode = '22023';
  end if;

  perform set_config('app.fn_write', 'on', true);

  update invoices
  set status = 'issued', issued_at = now(), due_at = now() + interval '7 days',
      qr = 'zatca-p1:' || p_invoice_id::text
  where id = p_invoice_id
  returning * into v_invoice;

  update turnover_tasks
  set status = 'billed', updated_at = now()
  where status = 'verified'
    and id in (select task_id from invoice_lines where invoice_id = p_invoice_id and task_id is not null);

  insert into task_events (task_id, type, actor_id, meta)
  select id, 'billed', current_app_user(), jsonb_build_object('invoice_id', p_invoice_id)
  from turnover_tasks
  where status = 'billed'
    and id in (select task_id from invoice_lines where invoice_id = p_invoice_id and task_id is not null);

  return v_invoice;
end;
$$;

grant execute on function fn_bill_invoice(uuid) to foumn_app;
grant execute on function fn_offer_task(uuid, uuid, offer_mode, integer) to foumn_app;
grant execute on function fn_accept_offer(uuid) to foumn_app;
grant execute on function fn_assign_worker(uuid, uuid) to foumn_app;
grant execute on function fn_mark_en_route(uuid, jsonb) to foumn_app;
grant execute on function fn_mark_arrived(uuid, jsonb) to foumn_app;
grant execute on function fn_start_task(uuid) to foumn_app;
grant execute on function fn_complete_task(uuid, boolean) to foumn_app;
grant execute on function fn_verify_task(uuid) to foumn_app;
grant execute on function fn_dispute_task(uuid, text) to foumn_app;
grant execute on function fn_resolve_dispute(uuid, text, text, integer) to foumn_app;
grant execute on function fn_cancel_task(uuid, text) to foumn_app;
grant execute on function fn_escalate_task(uuid, text) to foumn_app;
grant execute on function fn_create_manual_task(uuid, timestamptz, timestamptz, task_kind) to foumn_app;
