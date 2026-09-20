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
--   4. mints a **write grant for the one task row it is about to write**
--      (`perform fn_grant_row_write('turnover_tasks', <id>)`) on the line
--      immediately above the UPDATE, so sql/010_rls_policies.sql's column
--      guard lets that row — and only that row, and only once — through
--      ⟨fnw-01⟩,
--   5. appends a row to task_events.
--
-- ══════════════════════════════════════════════════════════════════════
-- ⟨fnw-01⟩ لماذا صار المنح سطراً ملاصقاً للكتابة، لا شرطاً على الدالة
-- ══════════════════════════════════════════════════════════════════════
-- الخلل الذي يسدّه هذا التغيير (النسخة السابقة من هذا الملف):
--
--   perform set_config('app.fn_write', 'on', true);   -- في جسم كل دالة
--
-- و`set_config(..., true)` محليّ **بالمعاملة** لا بالجملة، ولا موضع واحد في
-- المستودع كان يعيده إلى 'off' (14 موضعاً هنا · 1 في 030 · 3 في 050 · صفر
-- إعادة). و`withRole()` في `src/client.ts` يفتح **معاملة واحدة لكل طلب**،
-- فأوّل نداء RPC في الطلب كان يرفع العلم ويتركه مرفوعاً إلى آخر الطلب — أي
-- أن حارسَي «الأعمدة المُدارة ذاتياً» في 010 (partners و workers) يصيران بلا
-- أثر لبقيّة الطلب:
--
--   select fn_accept_offer(...);              -- يرفع العلم
--   update partners set score = 100 ...;      -- الحارس يرى 'on' ⇒ يمرّ
--
-- ⇒ الشريك يرفع درجة موثوقيته إلى 100 فيتصدّر ترتيب كل عرض توزيع ⟨ptn-07⟩،
-- ونظيره: العامل يعيد كتابة `workers.partner_id` فينتقل إلى مستأجر آخر
-- ⟨wrk-08⟩. الثغرتان اللتان أغلقتهما W2 كانتا مفتوحتين من هذا الباب.
-- (الدليل أن الفريق اصطدم بالسلوك ولم يُصلحه في الإنتاج: التفافة صريحة داخل
-- `tests/pgtap/042_booking_uniqueness.sql:112-115` تعيد العلم إلى 'off'
-- يدوياً «حتى لا يُخفي هذا الملف حارس الأعمدة في 010».)
--
-- ── ما رفضته المنصّة، فلا يُعاد ⟨fnw-01⟩ ────────────────────────────────
-- الحلّ الأنيق كان شرط `SET` على **تعريف** الدالة (فيموت العلم بخروجها).
-- جُرّب ففشل التطبيق على النسخة الحيّة عند كرانل — الدور ليس superuser:
--   create function … set app.fn_write='on'   ⇒ permission denied to set parameter
--   alter database  … set app.fn_write='off'  ⇒ permission denied to set parameter
--   grant set on parameter app.fn_write …     ⇒ permission denied for parameter
-- فـ`set_config(..., true)` هي الآلية الوحيدة المتاحة لنا (LESSONS.md).
--
-- ── المُعتمَد: تصريح كتابة لصفّ واحد، يُصرف مرّة واحدة ──────────────────
-- الآلية كاملةً موصوفة في رأس `sql/010_rls_policies.sql` (كتلة ⟨fnw-01⟩).
-- ما يلزم كاتبَ هذا الملف منها ثلاثة أسطر:
--
--   ① المنح يذكر **الجدول ومعرّف الصفّ**، ويُكتب في السطر الملاصق لـUPDATE
--     لا في رأس الدالة. بينهما لا شيء.
--   ② حارس 010 يستهلكه لحظة قبوله. فلا «إعادة إلى off» تُنسى، ولا يعني
--     عددُ مخارج الدالة شيئاً: ما لم تقع الكتابة لا يُمنح شيء، وما مُنح
--     لا يطابق إلا صفّه.
--   ③ الإدراج (INSERT) لا يحتاج منحاً إطلاقاً: حرّاس 010 ثلاثتهم
--     `before update` ولا يرون الإدراج. ولهذا لا منح في
--     `fn_create_manual_task` (تُدرج ولا تُحدّث).
--
-- استثناء وحيد موثّق: `fn_bill_invoice` تُحدّث **عدّة صفوف** بجملة واحدة
-- (كل مهمّة تغطّيها الفاتورة)، والتصريح يسمّي صفّاً واحداً لا مجموعة. وهي
-- لا تحتاج تصريحاً أصلاً: `fn_require_role(array['ops'])` أوّل سطر فيها،
-- وحارس `turnover_tasks` يُعفي ops صراحةً (التجاوز اليدوي الذي تشترطه
-- المواصفة). مفروض آلياً في `tests/pgtap/060_fn_write_scope.sql`: لا منح في
-- جسمها ولا في جسم `fn_create_manual_task`. ⚠️ من يوسّع أدوار أيٍّ منهما
-- يوماً يكسر هذا الاستثناء — ويكسره **بصوت**: الحارس يرفع 42501 وتحمرّ
-- الاختبارات، لا أن تمرّ كتابة بلا حارس.
--
-- All are `security definer` and owned by the migration role, so — per the
-- note atop sql/010_rls_policies.sql — they bypass RLS for their own
-- internal writes regardless of which app role is calling them.
--
-- ⟨rev-06⟩ ولهذا السبب بالذات `search_path` على كلٍّ منها هو
-- `public, pg_temp` — لا `public` وحده. حين لا يُذكر `pg_temp` في المسار
-- صراحةً، يبحثه Postgres **أوّلاً** (قبل pg_catalog) عند حلّ أسماء الجداول
-- والعروض والأنواع. ودور التطبيق `foumn_app` يملك إنشاء جداول مؤقّتة (مُقاس
-- حيّاً على النسخة)، فمن يُنفّذ SQL حرّاً يزرع `pg_temp.turnover_tasks`
-- فتلتقطه دالة تعمل بصلاحيات المالك — تصعيد صلاحيات كلاسيكي. ذكره **آخراً**
-- ينقله إلى آخر المسار بدل أوّله. يُفحص آلياً في
-- tests/pgtap/031_function_hardening.sql (14 دالة، لا مراجعة يدوية).
--
-- الدوال الثلاث المساعدة أدناه (fn_lock_task, fn_require_role,
-- fn_append_task_event) ليست SECURITY DEFINER عن قصد: تعمل بصلاحيات
-- المُستدعي، وترث `search_path` المُحصَّن من الدالة التي تناديها.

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
set search_path = public, pg_temp
as $$
declare
  v_task turnover_tasks;
begin
  perform fn_require_role(array['ops']);

  v_task := fn_lock_task(p_task_id);
  if v_task.status not in ('scheduled', 'escalated') then
    raise exception 'cannot offer task %: status is %, expected scheduled or escalated', p_task_id, v_task.status
      using errcode = '22023';
  end if;

  insert into task_offers (task_id, partner_id, mode, expires_at, response)
  values (p_task_id, p_partner_id, p_mode, now() + make_interval(mins => p_ttl_minutes), 'pending');

  perform fn_grant_row_write('turnover_tasks', p_task_id);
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
set search_path = public, pg_temp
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

  update task_offers set response = 'accepted', responded_at = now() where id = p_offer_id;
  -- Any other still-pending offer for this task (broadcast mode) loses.
  update task_offers set response = 'expired', responded_at = now()
  where task_id = v_task.id and id <> p_offer_id and response = 'pending';

  perform fn_grant_row_write('turnover_tasks', v_task.id);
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
set search_path = public, pg_temp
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

  perform fn_grant_row_write('turnover_tasks', p_task_id);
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
set search_path = public, pg_temp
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

  perform fn_grant_row_write('turnover_tasks', p_task_id);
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
set search_path = public, pg_temp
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

  perform fn_grant_row_write('turnover_tasks', p_task_id);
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
set search_path = public, pg_temp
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

  perform fn_grant_row_write('turnover_tasks', p_task_id);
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
set search_path = public, pg_temp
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

  perform fn_grant_row_write('turnover_tasks', p_task_id);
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
set search_path = public, pg_temp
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

  perform fn_grant_row_write('turnover_tasks', p_task_id);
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
set search_path = public, pg_temp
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

  perform fn_grant_row_write('turnover_tasks', p_task_id);
  update turnover_tasks set status = 'disputed', updated_at = now() where id = p_task_id returning * into v_task;

  perform fn_append_task_event(p_task_id, 'disputed', current_app_user(), jsonb_build_object('reason', p_reason));
  -- Billing is halted while disputed: sql/040_triggers_inventory_and_billing.sql
  -- checks task status before generating/settling an invoice line.
  return v_task;
end;
$$;

-- ── fn_resolve_dispute: disputed -> verified | billed | (+ optional reclean) ──
-- p_decision: 'approve' (verify as-is), 'partial_credit' (verify + credit
-- note in price_adjustments against p_task_id's invoice line), 'reclean'
-- (verify original at zero fault to host, spawn a child `reclean` task on
-- the partner's tab).
--
-- ⟨rev-07⟩ كانت تقبل `p_credit_halalas` وتبتلعه: لا صفّ في
-- `price_adjustments`، ولا أثر على الفاتورة، ولا قارئ لاحق. فالقرار يعود
-- «ناجحاً» بينما يُفوتَر المضيف بالمبلغ كاملاً — نجاح صامت، وهو أسوأ من
-- خطأ صريح. صارت الآن:
--   1. ترفض مبلغاً غير موجب مع `partial_credit`، وأي مبلغ مع قرار آخر،
--   2. تُنشئ إشعاراً دائناً حقيقياً (مبلغ سالب، وتسلسله من `credit_note_seq`),
--   3. تُعيد **اشتقاق** مجاميع الفاتورة من مجموع أسطرها وتسوياتها — لا
--      زيادة/نقصاً تراكمياً، فالاشتقاق لا ينحرف عند إعادة التطبيق.
create or replace function fn_resolve_dispute(
  p_task_id uuid,
  p_decision text,
  p_reason text,
  p_credit_halalas integer default 0
)
returns turnover_tasks
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_task turnover_tasks;
  v_child_id uuid;
  v_credit integer := coalesce(p_credit_halalas, 0);
  v_invoice_id uuid;
  v_invoice_status invoice_status;
  v_billed_halalas integer;
  v_restated boolean := false;
begin
  perform fn_require_role(array['ops']);
  if p_decision not in ('approve', 'partial_credit', 'reclean') then
    raise exception 'unknown dispute decision %, expected approve|partial_credit|reclean', p_decision
      using errcode = '22023';
  end if;
  if p_reason is null or length(trim(p_reason)) = 0 then
    raise exception 'a reason is required to resolve a dispute' using errcode = '22023';
  end if;

  -- المبلغ له معنى واحد فقط. صفر مع partial_credit = قرار خصم بلا خصم،
  -- ومبلغ مع approve/reclean = نيّة ضائعة. كلاهما رُفض صراحةً بدل تجاهله.
  if p_decision = 'partial_credit' then
    if v_credit <= 0 then
      raise exception
        'decision partial_credit requires a positive p_credit_halalas (halalas), got %', v_credit
        using errcode = '22023';
    end if;
  elsif v_credit <> 0 then
    raise exception
      'p_credit_halalas is only meaningful for decision partial_credit, got % with decision %',
      v_credit, p_decision
      using errcode = '22023';
  end if;

  v_task := fn_lock_task(p_task_id);
  if v_task.status <> 'disputed' then
    raise exception 'cannot resolve dispute for task %: status is %, expected disputed', p_task_id, v_task.status
      using errcode = '22023';
  end if;

  perform fn_grant_row_write('turnover_tasks', p_task_id);
  update turnover_tasks set status = 'verified', updated_at = now() where id = p_task_id returning * into v_task;
  -- ⚠️ ترتيب مقصود: هذا التحديث يُطلق trg_turnover_tasks_verified_invoice
  -- (sql/040) الذي ينشئ سطر الفاتورة. ومشغّلات AFTER ROW تكتمل قبل نهاية
  -- الجملة، فالسطر موجود ومقروء في الجملة التالية — لا قبلها.

  if p_decision = 'partial_credit' then
    select il.invoice_id, sum(il.amount_halalas)::integer
      into v_invoice_id, v_billed_halalas
    from invoice_lines il
    where il.task_id = p_task_id
    group by il.invoice_id
    order by max(il.created_at) desc
    limit 1;

    if v_invoice_id is null then
      raise exception
        'cannot apply a partial credit to task %: it has no invoice line, so there is nothing to credit',
        p_task_id
        using errcode = '22023';
    end if;
    if v_credit > v_billed_halalas then
      raise exception
        'partial credit % exceeds the amount billed (%) for task %',
        v_credit, v_billed_halalas, p_task_id
        using errcode = '22023';
    end if;

    -- الإشعار الدائن: مبلغ **سالب** (الاتجاه نحو المضيف)، وتسلسله الخاص
    -- من credit_note_seq — لا يُحذف ولا يُعدَّل، كما تقتضي الفوترة الضريبية.
    insert into price_adjustments (invoice_id, reason, amount_halalas, actor_id)
    values (v_invoice_id, p_reason, -v_credit, current_app_user());

    select status into v_invoice_status from invoices where id = v_invoice_id for update;

    -- فاتورة مُصدَرة لا تُعاد كتابة مجاميعها بأثر رجعي (ZATCA: التصحيح
    -- بإشعار دائن مستقل، لا بتعديل المستند الصادر). أما المسوّدة فتُعاد
    -- مجاميعها بالاشتقاق من مجموع الأسطر + التسويات.
    if v_invoice_status = 'draft' then
      -- مصدر وحيد لاشتقاق المجاميع: fn_rederive_invoice_totals في sql/040.
      -- كانت هنا نسخة مضمّنة من الصيغة نفسها — ونسختان من حساب مالي تتباعدان
      -- بصمت عند أول تعديل يُطبَّق على إحداهما (نفس صنف الانحراف الذي جعل
      -- supabase/migrations/ البائد خطراً). التوحيد مطلوب صراحةً في مراجعة W3.
      -- القفل أعلاه (for update) يبقى: مطلوب قبل قرار الحالة، والدالة تقفل
      -- مرة أخرى بلا ضرر — نفس القفل داخل نفس المعاملة.
      perform fn_rederive_invoice_totals(v_invoice_id);
      v_restated := true;
    end if;
  end if;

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
    jsonb_build_object(
      'decision', p_decision, 'reason', p_reason, 'credit_halalas', v_credit,
      'child_task_id', v_child_id, 'invoice_id', v_invoice_id,
      -- false مع خصم فعلي = الفاتورة كانت مُصدَرة، فالمستحق = مجموعها +
      -- التسويات. على طبقة التحصيل قراءة price_adjustments لا invoices وحدها.
      'invoice_restated', v_restated
    )
  );
  return v_task;
end;
$$;

-- ── fn_cancel_task: any non-terminal status -> cancelled ────────────────
create or replace function fn_cancel_task(p_task_id uuid, p_reason text)
returns turnover_tasks
language plpgsql
security definer
set search_path = public, pg_temp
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

  perform fn_grant_row_write('turnover_tasks', p_task_id);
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
set search_path = public, pg_temp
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

  perform fn_grant_row_write('turnover_tasks', p_task_id);
  update turnover_tasks set status = 'escalated', updated_at = now() where id = p_task_id returning * into v_task;

  perform fn_append_task_event(p_task_id, 'escalated', current_app_user(), jsonb_build_object('reason', p_reason));
  return v_task;
end;
$$;

-- ── سعر الأساس في price_book: كشف العمود ثم قراءة الصفّ ────────────────
-- ⟨rev-08b⟩ الحارس السابق كان يفحص **وجود صفّ** في `price_book`، وهذا لا
-- يثبت شيئاً: الصفّ العام (`unit_type is null`) موجود على النسخة الحيّة وفي
-- البذر (`src/seed.ts`)، ويحمل `kit_price_halalas` و`urgent_fee_halalas`
-- **فقط** — بلا أيّ سعر أساس. فكان الحارس يمرّ والدالة تسقط إلى رسوم
-- الاستعجال كما كانت. مُقاس على النسخة: المهام الإحدى عشرة كلّها سعر أساسها
-- 30.00 ر.س مهما كان نوع الوحدة (studio · 1br · 2br · 3br) — أي رسوم
-- الاستعجال بالضبط.
--
-- عمود سعر الأساس لكل نوع وحدة **لم يُضف بعد** إلى `price_book`؛ يضيفه وكيل
-- موجة الفوترة في `sql/030` وفي `src/schema/billing.ts` (الاسم المرجّح
-- `payg_price_halalas` — مطابقةً لـ`plans` ولـTODO(M2) داخل
-- `fn_price_turnover_task`). فالكشف هنا **ديناميكي عن قصد**: يقرأ كتالوج
-- Postgres بدل أن يذكر العمود نصاً، لأن ذكره نصاً اليوم يجعل الدالة تفشل
-- بخطأ «عمود غير موجود» غامض عند أوّل نداء بدل رسالة تشرح السبب. فالنتيجة:
--   • العمود غير موجود ⇒ null ⇒ الحارس يرفض برسالة تسمّي نوع الوحدة والسبب،
--   • العمود موجود ⇒ يعمل فوراً بلا أيّ تعديل هنا.
-- الأسماء المقبولة مرتّبة بالأولوية، فأيّاً اختار وكيل الفوترة عمل الحارس.
create or replace function fn_price_book_base_column()
returns text
language sql
stable
as $$
  select a.attname::text
  from pg_attribute a
  join pg_class c on c.oid = a.attrelid
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relname = 'price_book'
    and c.relkind in ('r', 'p')
    and a.attnum > 0
    and not a.attisdropped
    and a.attname = any (array['payg_price_halalas', 'base_price_halalas', 'base_halalas'])
    -- أعداد صحيحة فقط: المبالغ كلّها integer بالهللة (الثابت رقم 3). عمود
    -- numeric بريالات ليس سعر أساس صالحاً هنا، ويُعامَل كغير موجود.
    and a.atttypid = any (array['int2'::regtype, 'int4'::regtype, 'int8'::regtype])
  order by array_position(
    array['payg_price_halalas', 'base_price_halalas', 'base_halalas'],
    a.attname::text
  )
  limit 1;
$$;

-- يعيد سعر الأساس (هللات) من **نفس الصفّ** الذي يختاره `fn_price_turnover_task`
-- (sql/030): ترتيب الاختيار أدناه نسخة حرفية من ترتيبه — صفّ نوع الوحدة يسبق
-- الصفّ العام، والأحدث `valid_from` يسبق الأقدم. لو اختار الحارس صفّاً آخر
-- لأمكن أن يجد سعراً في صفّ قديم بينما يُسعّر 030 من صفّ أحدث بلا سعر — وهو
-- الخطأ الصامت نفسه من باب آخر.
-- يعيد null حين: لا عمود أساس، أو لا صفّ مطابق، أو الصفّ المختار سعره null.
create or replace function fn_price_book_base_halalas(p_unit_type unit_type)
returns integer
language plpgsql
stable
as $$
declare
  v_col text := fn_price_book_base_column();
  v_base integer;
begin
  if v_col is null then
    return null;
  end if;

  execute format(
    'select pb.%I::integer
       from public.price_book pb
      where pb.unit_type is null or pb.unit_type = $1
      order by (pb.unit_type is not null) desc, pb.valid_from desc
      limit 1',
    v_col
  ) into v_base using p_unit_type;

  return v_base;
end;
$$;

-- نفس منطق fn_append_task_event أعلاه: لا داعي لأن يناديهما أحد من العملاء.
-- الدالتان تعملان بصلاحيات المُستدعي (لا SECURITY DEFINER) وترثان
-- `search_path` المُحصَّن من fn_create_manual_task التي تناديهما.
revoke execute on function fn_price_book_base_column() from public;
revoke execute on function fn_price_book_base_halalas(unit_type) from public;

-- ── fn_create_manual_task: host-initiated "طلب تنظيف يدوي" ──────────────
-- Not one of the state *transitions* above, but creation needs the same
-- write-through-a-function discipline (price pinning from price_book) so
-- a host can never set their own price. Spec: Host Portal "طلب يدوي".
--
-- ⟨rev-08⟩ كانت تسعّر بـ`coalesce(v_price.urgent_fee_halalas, 0)`: رسوم
-- الاستعجال بدل سعر الأساس، و**صفر** إن لم يوجد صفّ مطابق في `price_book` —
-- فتُنشأ مهمة مفوترة بسعر خاطئ أو مجاناً بلا أي إنذار. صارت الآن:
--   1. ترفض صراحةً (raise) إن لم يتوفّر **سعر أساس صالح** للوحدة — لا سقوط
--      صامت إلى صفر ولا إلى رسوم الاستعجال،
--   2. تسعّر عبر `fn_price_turnover_task` (sql/030): مصدر التسعير الوحيد في
--      النظام، فالمهمة اليدوية والمهمة المولَّدة تُسعَّران بالمنطق نفسه.
-- ⚠️ اعتماد معلوم (على وكيل موجة الفوترة، ملف 030 + `src/schema/billing.ts`):
--   أ. إضافة عمود سعر أساس لكل نوع وحدة في `price_book` — بلا هذا العمود
--      ترفض هذه الدالة كل مهمة يدوية على وحدة بلا اشتراك، عمداً،
--   ب. وصل `fn_price_turnover_task` بالعمود بدل سقوطها إلى
--      `urgent_fee_halalas` ⟨price-01⟩. الفحص الثاني بعد التسعير أدناه
--      يحرس هذه النقطة: أساس غير موجب بلا اشتراك ⇒ رفض، لا مهمة مجانية.
create or replace function fn_create_manual_task(
  p_property_id uuid,
  p_window_start timestamptz,
  p_window_end timestamptz,
  p_kind task_kind default 'manual'
)
returns turnover_tasks
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_property properties;
  v_task turnover_tasks;
  v_slack integer;
  v_base integer;
  v_kit integer;
  v_urgent integer;
  v_total integer;
  v_share integer;
  v_has_subscription boolean;
  v_book_base integer;
  v_base_column text;
  v_reason text;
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

  -- slack = النافذة − مدة التنفيذ المتوقعة، بنفس صيغة fn_generate_turnover_task
  -- (sql/030). المهام اليدوية كانت تحسبه = النافذة كاملة، فتطول مهلة العرض
  -- (min(30, slack/3)) ويسقط شرط البث للاحتياطي ورسوم العاجل (slack < 180).
  -- يُحسَب قبل التسعير لأن رسوم الاستعجال تعتمد عليه.
  v_slack := greatest(
    0,
    extract(epoch from (p_window_end - p_window_start))::integer / 60
      - fn_expected_execution_minutes(p_kind)
  );

  -- ⟨rev-08⟩ لا سعر أساس ⇒ رفض صريح. مهمة بسعر صفر تمرّ عبر الفوترة بلا
  -- أي إنذار، فتُنجَز وتُسلَّم ولا يُحاسَب عليها أحد — الخطأ الصامت هنا
  -- أغلى من فشل الطلب.
  --
  -- ⟨rev-08b⟩ الفحص على **توفّر سعر أساس صالح**، لا على وجود صفّ في
  -- `price_book`: الصفّ العام موجود على النسخة وفي البذر بلا سعر أساس، فكان
  -- الحارس يمرّ على لا شيء. مصدران مقبولان لا ثالث لهما:
  --   (أ) اشتراك يغطّي شهر الرياض الحالي ⇒ الأساس من `plans`، وأعمدة السعر
  --       فيها NOT NULL فالمصدر مضمون (شاملاً الأساس صفراً حين تغطّي الباقة
  --       الدوران — صفر مشروع لأن المضيف دفع شهرياً)،
  --   (ب) سعر أساس موجب في **الصفّ الذي يختاره 030 نفسه** من `price_book`.
  v_has_subscription := exists (
    select 1 from subscriptions s
    join plans pl on pl.id = s.plan_id
    where s.property_id = p_property_id
      and s.period = date_trunc('month', now() at time zone 'Asia/Riyadh')::date
  );

  if not v_has_subscription then
    v_base_column := fn_price_book_base_column();
    v_book_base := fn_price_book_base_halalas(v_property.unit_type);

    if v_book_base is null or v_book_base <= 0 then
      v_reason := case
        when v_base_column is null then
          'price_book has no per-unit-type base price column yet (expected one of '
          || 'payg_price_halalas / base_price_halalas / base_halalas, integer halalas) — '
          || 'sql/030 and the Drizzle schema must add it'
        when v_book_base is null then
          'the price_book row that pricing would use leaves ' || v_base_column || ' null'
        else
          'the price_book row that pricing would use has ' || v_base_column || ' = ' || v_book_base
      end;

      raise exception
        'cannot price a % task for property % (unit_type %): no subscription covers this month and no usable base price exists in price_book for unit_type % — % — refusing to create a task at an invented price',
        p_kind, p_property_id, v_property.unit_type, v_property.unit_type, v_reason
        using errcode = '22023';
    end if;
  end if;

  select pr.base_halalas, pr.kit_halalas, pr.urgent_fee_halalas, pr.total_halalas, pr.partner_share_pct
    into v_base, v_kit, v_urgent, v_total, v_share
  from fn_price_turnover_task(v_property, p_kind, v_slack) pr;

  if not found or v_total is null then
    raise exception
      'pricing returned no row for property % (kind %) — refusing to create an unpriced task',
      p_property_id, p_kind
      using errcode = '22023';
  end if;

  -- ⟨rev-08b⟩ طبقة ثانية، **بعد** التسعير: الحارس أعلاه أثبت أن `price_book`
  -- يحمل سعر أساس موجباً لهذه الوحدة، فإن عاد المُسعِّر بأساس غير موجب فذلك
  -- يعني أن `fn_price_turnover_task` لم تُوصَل بعد بعمود سعر الأساس
  -- ⟨price-01⟩. لا نمرّر مهمة مجانية بصمت لأن الخلل في ملف آخر.
  -- (لا يُفحص مع الاشتراك: باقة تغطّي الدوران أساسها صفر مشروعاً.)
  if not v_has_subscription and coalesce(v_base, 0) <= 0 then
    raise exception
      'pricing returned base % for property % (kind %) although price_book holds a usable base price (% = %) — fn_price_turnover_task (sql/030) is not wired to the base price column yet; refusing to create a task at an invented price',
      coalesce(v_base, 0), p_property_id, p_kind, v_base_column, v_book_base
      using errcode = '22023';
  end if;

  -- ⟨fnw-01⟩ لا `fn_grant_row_write` هنا عمداً: هذه الدالة **تُدرج** ولا
  -- تُحدّث، وحرّاس الأعمدة في 010 ثلاثتهم `before update` فلا يرون الإدراج.
  -- منحٌ بلا كتابة محروسة هو تصريح معلّق بلا مستهلِك — وهو أصل ⟨fnw-01⟩.
  insert into turnover_tasks (
    property_id, kind, window_start, window_end, slack_minutes, status,
    partner_id, price_base_halalas, price_kit_halalas, price_urgent_fee_halalas,
    price_total_halalas, partner_share_pct
  ) values (
    p_property_id, p_kind, p_window_start, p_window_end, v_slack,
    'scheduled', v_property.primary_partner_id,
    v_base, v_kit, v_urgent, v_total, v_share
  ) returning * into v_task;

  perform fn_append_task_event(
    v_task.id, 'created_manual', current_app_user(),
    jsonb_build_object('property_id', p_property_id, 'price_total_halalas', v_total)
  );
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
set search_path = public, pg_temp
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

  update invoices
  set status = 'issued', issued_at = now(), due_at = now() + interval '7 days',
      qr = 'zatca-p1:' || p_invoice_id::text
  where id = p_invoice_id
  returning * into v_invoice;

  -- ⟨fnw-01⟩ الاستثناء الموثّق الوحيد: الجملة تُحدّث **عدّة صفوف** (كل مهمّة
  -- تغطّيها الفاتورة) والتصريح يسمّي صفّاً واحداً. ولا حاجة إليه أصلاً —
  -- `fn_require_role(array['ops'])` أعلاه، وحارس 010 يُعفي ops صراحةً. ⚠️ من
  -- يوسّع أدوار هذه الدالة يوماً يلزمه منحٌ لكل صفّ (حلقة)، لا منحٌ واحد.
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
