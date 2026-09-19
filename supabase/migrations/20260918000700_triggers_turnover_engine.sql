-- مولَّد تلقائياً من packages/db/sql/030_triggers_turnover_engine.sql
-- لا تحرّر هذا الملف — حرّر المصدر ثم: npm run supabase:migrations --workspace=@foumn/db

-- 030_triggers_turnover_engine.sql — "Turnover Engine": one turnover_task
-- per confirmed booking, kept in sync as bookings change.
-- Spec: "لكل حجز مؤكد تحسب النافذة من تاريخ المغادرة + وقت مغادرة الوحدة
-- إلى القدوم التالي + وقته (أو +24 ساعة)، وتحسب slack_minutes = النافذة −
-- مدة التنفيذ المتوقعة، وتنشئ turnover_task بنوع turnover (أو deep بعد
-- إقامة ≥7 ليالٍ)، وتعيد حساب نافذة المهمة السابقة عند إدراج أو إلغاء
-- الحجز التالي."
--
-- All times are computed in Asia/Riyadh (the spec's timezone for every
-- window calculation) then stored as timestamptz.

-- Expected two-worker execution time — pinned here as the spec's own
-- baseline (90-120 min); tune post-pilot. TODO(M2): make this a
-- price_book/plan input instead of a hardcoded constant once execution
-- data exists.
create or replace function fn_expected_execution_minutes(p_kind task_kind)
returns integer language sql immutable as $$
  select case p_kind when 'deep' then 180 else 120 end;
$$;

-- Deep-clean threshold: a stay of >= 7 nights auto-generates a `deep` task.
create or replace function fn_task_kind_for_stay(p_checkin date, p_checkout date)
returns task_kind language sql immutable as $$
  select case when (p_checkout - p_checkin) >= 7 then 'deep'::task_kind else 'turnover'::task_kind end;
$$;

-- Pins price_* and partner_share_pct from price_book/plans at creation
-- time — never recomputed retroactively (spec: "price_* (مثبتة)").
-- TODO(M2): season_pct compounding, subscription-included-turnover
-- decrementing, and per-district price_book rows are intentionally not
-- modeled yet; this picks the closest-matching single price_book/plan row.
create or replace function fn_price_turnover_task(
  p_property properties, p_kind task_kind, p_slack_minutes integer
)
returns table (base_halalas integer, kit_halalas integer, urgent_fee_halalas integer, total_halalas integer, partner_share_pct integer)
language plpgsql as $$
declare
  v_price price_book;
  v_plan plans;
  v_base integer := 0;
  v_kit integer := 0;
  v_urgent integer := 0;
  v_share integer := 70; -- TODO(M2): source the platform-wide fallback share from config, not a literal.
begin
  select * into v_price from price_book
  where unit_type is null or unit_type = p_property.unit_type
  order by (unit_type is not null) desc, valid_from desc
  limit 1;

  select pl.* into v_plan
  from subscriptions s join plans pl on pl.id = s.plan_id
  where s.property_id = p_property.id
    and s.period = date_trunc('month', now() at time zone 'Asia/Riyadh')::date
  order by s.period desc
  limit 1;

  if v_plan.id is not null then
    v_share := v_plan.partner_share_pct;
    v_base := case
      when p_kind = 'deep' then v_plan.deep_price_halalas
      when v_plan.included_turnovers > coalesce((select turnovers_used from subscriptions s2 where s2.property_id = p_property.id and s2.period = date_trunc('month', now() at time zone 'Asia/Riyadh')::date), 0)
        then 0
      else v_plan.overage_price_halalas
    end;
  elsif v_price.id is not null then
    v_base := v_price.urgent_fee_halalas; -- TODO(M2): no payg default lives in price_book yet — wire a real payg_price_halalas source per unit type.
  end if;

  if p_property.default_kit_id is not null and v_price.id is not null then
    v_kit := v_price.kit_price_halalas;
  end if;

  if v_price.id is not null and p_slack_minutes < 180 then
    v_urgent := v_price.urgent_fee_halalas;
  end if;

  return query select v_base, v_kit, v_urgent, (v_base + v_kit + v_urgent), v_share;
end;
$$;

-- Creates or updates the turnover_task for one booking. Idempotent: a live
-- (non-cancelled) task for booking_id is updated in place, never
-- duplicated (see the partial unique index turnover_tasks_booking_unique_live_idx).
create or replace function fn_recompute_task_for_booking(p_booking_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_booking bookings;
  v_property properties;
  v_next_checkin date;
  v_window_start timestamptz;
  v_window_end timestamptz;
  v_slack integer;
  v_kind task_kind;
  v_existing turnover_tasks;
  v_price record;
begin
  select * into v_booking from bookings where id = p_booking_id;
  if not found then
    return;
  end if;

  select * into v_existing from turnover_tasks
  where booking_id = p_booking_id and status <> 'cancelled'
  limit 1;

  perform set_config('app.fn_write', 'on', true);

  if v_booking.status <> 'confirmed' then
    -- block_pending never had a task; a cancelled booking cancels its task.
    if v_existing.id is not null and v_booking.status = 'cancelled' then
      update turnover_tasks set status = 'cancelled', updated_at = now() where id = v_existing.id;
      perform fn_append_task_event(v_existing.id, 'cancelled', current_app_user(), jsonb_build_object('reason', 'booking_cancelled'));
    end if;
    return;
  end if;

  select * into v_property from properties where id = v_booking.property_id;
  if not found then
    return;
  end if;

  v_window_start := (v_booking.checkout_date::timestamp + v_property.checkout_time) at time zone 'Asia/Riyadh';

  select min(b.checkin_date) into v_next_checkin
  from bookings b
  where b.property_id = v_booking.property_id
    and b.status = 'confirmed'
    and b.checkin_date >= v_booking.checkout_date
    and b.id <> v_booking.id;

  if v_next_checkin is not null then
    v_window_end := (v_next_checkin::timestamp + v_property.checkin_time) at time zone 'Asia/Riyadh';
  else
    v_window_end := v_window_start + interval '24 hours';
  end if;

  v_kind := fn_task_kind_for_stay(v_booking.checkin_date, v_booking.checkout_date);
  v_slack := greatest(0, extract(epoch from (v_window_end - v_window_start))::integer / 60 - fn_expected_execution_minutes(v_kind));

  if v_existing.id is not null then
    -- "العرض المقبول يبقى مع الشريك مع إشعار بالموعد": once a partner has
    -- accepted (or moved further), don't silently rewrite the window —
    -- just record the change for ops/partner visibility.
    if v_existing.status in ('scheduled', 'offered') then
      update turnover_tasks
      set window_start = v_window_start, window_end = v_window_end, slack_minutes = v_slack, kind = v_kind, updated_at = now()
      where id = v_existing.id;
      perform fn_append_task_event(v_existing.id, 'window_recomputed', current_app_user(), jsonb_build_object('window_start', v_window_start, 'window_end', v_window_end));
    else
      perform fn_append_task_event(v_existing.id, 'booking_window_changed', current_app_user(), jsonb_build_object('suggested_window_start', v_window_start, 'suggested_window_end', v_window_end));
    end if;
    return;
  end if;

  select * into v_price from fn_price_turnover_task(v_property, v_kind, v_slack);

  insert into turnover_tasks (
    booking_id, property_id, kind, window_start, window_end, slack_minutes, status,
    partner_id, kit_id, price_base_halalas, price_kit_halalas, price_urgent_fee_halalas,
    price_total_halalas, partner_share_pct
  ) values (
    p_booking_id, v_property.id, v_kind, v_window_start, v_window_end, v_slack, 'scheduled',
    v_property.primary_partner_id, v_property.default_kit_id,
    v_price.base_halalas, v_price.kit_halalas, v_price.urgent_fee_halalas, v_price.total_halalas, v_price.partner_share_pct
  ) returning * into v_existing;

  perform fn_append_task_event(v_existing.id, 'created', current_app_user(), jsonb_build_object('booking_id', p_booking_id, 'kind', v_kind));
end;
$$;

create or replace function fn_bookings_turnover_engine() returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prev_booking_id uuid;
begin
  perform fn_recompute_task_for_booking(new.id);

  -- The booking immediately before this one (by checkout date) may need
  -- its task's window_end recomputed now that this booking exists/changed.
  select b.id into v_prev_booking_id
  from bookings b
  where b.property_id = new.property_id
    and b.status = 'confirmed'
    and b.checkout_date <= new.checkin_date
    and b.id <> new.id
  order by b.checkout_date desc
  limit 1;

  if v_prev_booking_id is not null then
    perform fn_recompute_task_for_booking(v_prev_booking_id);
  end if;

  return new;
end;
$$;

drop trigger if exists trg_bookings_turnover_engine on bookings;
create trigger trg_bookings_turnover_engine
  after insert or update on bookings
  for each row execute function fn_bookings_turnover_engine();
