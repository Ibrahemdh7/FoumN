-- مولَّد تلقائياً من packages/db/sql/040_triggers_inventory_and_billing.sql
-- لا تحرّر هذا الملف — حرّر المصدر ثم: npm run supabase:migrations --workspace=@foumn/db

-- 040_triggers_inventory_and_billing.sql
-- Three side effects that must never depend on the app remembering to
-- trigger them: kit consumption when a task completes, an invoice line
-- when a task is verified, and outbox notification rows for the
-- lifecycle events partners/hosts/workers need pinged about.
--
-- `notifications.to` stores a resolvable target, not a raw phone number —
-- this package has no `users` table (better-auth owns it) and
-- `organizations`/`partners` don't carry a phone column of their own, so
-- rows are addressed as 'org:<uuid>' | 'partner:<uuid>' | 'worker:<uuid>'.
-- jobs/notify (outside packages/db) is expected to resolve that to an
-- actual WhatsApp/SMS recipient via the auth layer before sending.
-- TODO(M2): if that indirection proves awkward, the auth-owning package
-- should expose a `phone_for(target)` SQL function this trigger can call
-- directly instead.

-- ── kit consumption on completion ───────────────────────────────────────
create or replace function fn_task_kit_consumption() returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'completed' and old.status is distinct from 'completed' and new.kit_id is not null and new.partner_id is not null then
    insert into task_kit_usage (task_id, kit_id, quantity) values (new.id, new.kit_id, 1);
    insert into inventory_ledger (partner_id, kit_id, delta, reason, task_id, note)
      values (new.partner_id, new.kit_id, -1, 'task', new.id, 'auto: task completed');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_turnover_tasks_kit_consumption on turnover_tasks;
create trigger trg_turnover_tasks_kit_consumption
  after update of status on turnover_tasks
  for each row execute function fn_task_kit_consumption();

-- Low-stock alert: "تنبيه عند الهبوط تحت استهلاك أسبوع".
-- TODO(M2): "a week's usage" is approximated as 7 units — replace with a
-- rolling 7-day consumption average per partner/kit once there is real data.
create or replace function fn_inventory_low_stock_check() returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance integer;
begin
  select coalesce(sum(delta), 0) into v_balance from inventory_ledger
  where partner_id = new.partner_id and kit_id = new.kit_id;

  if v_balance < 7 then
    insert into notifications (channel, "to", template, lang, payload)
    values ('whatsapp', 'partner:' || new.partner_id, 'kit_low_stock', 'ar',
      jsonb_build_object('partner_id', new.partner_id, 'kit_id', new.kit_id, 'balance', v_balance));
    insert into notifications (channel, "to", template, lang, payload)
    values ('in_app', 'ops', 'kit_low_stock', 'ar',
      jsonb_build_object('partner_id', new.partner_id, 'kit_id', new.kit_id, 'balance', v_balance));
  end if;
  return new;
end;
$$;

drop trigger if exists trg_inventory_ledger_low_stock on inventory_ledger;
create trigger trg_inventory_ledger_low_stock
  after insert on inventory_ledger
  for each row execute function fn_inventory_low_stock_check();

-- ── invoice line on verification ────────────────────────────────────────
-- Finds or creates the org's draft weekly (Mon-Sun) invoice and appends a
-- line for this task. Spec: "عند اعتماد المهام تنشئ invoice أسبوعية...
-- بالضريبة ورمز QR وتسلسل غير قابل للحذف". VAT 15%, halalas are already
-- VAT-inclusive, so vat_amount is extracted, not added.
create or replace function fn_get_or_create_weekly_invoice(p_org_id uuid, p_at timestamptz)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_period_start date;
  v_period_end date;
  v_invoice_id uuid;
  v_riyadh_date date;
begin
  v_riyadh_date := (p_at at time zone 'Asia/Riyadh')::date;
  -- ISO week: Monday start.
  v_period_start := v_riyadh_date - ((extract(isodow from v_riyadh_date)::int - 1));
  v_period_end := v_period_start + 6;

  select id into v_invoice_id from invoices
  where org_id = p_org_id and period_start = v_period_start and period_end = v_period_end and status = 'draft'
  limit 1;

  if v_invoice_id is null then
    insert into invoices (org_id, period_start, period_end, status)
    values (p_org_id, v_period_start, v_period_end, 'draft')
    returning id into v_invoice_id;
  end if;

  return v_invoice_id;
end;
$$;

create or replace function fn_task_verified_invoice_line() returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
  v_invoice_id uuid;
  v_vat integer;
begin
  if new.status = 'verified' and old.status is distinct from 'verified' then
    select org_id into v_org_id from properties where id = new.property_id;
    if v_org_id is null then
      return new;
    end if;

    v_invoice_id := fn_get_or_create_weekly_invoice(v_org_id, now());

    insert into invoice_lines (invoice_id, task_id, description, quantity, unit_price_halalas, amount_halalas)
    values (v_invoice_id, new.id, 'دوران ' || new.kind::text || ' — مهمة ' || new.id::text, 1, new.price_total_halalas, new.price_total_halalas);

    -- VAT-inclusive amount -> extract the 15% component: total * 15/115.
    v_vat := round(new.price_total_halalas * 15.0 / 115.0);

    update invoices
    set subtotal_halalas = subtotal_halalas + (new.price_total_halalas - v_vat),
        vat_amount_halalas = vat_amount_halalas + v_vat,
        total_halalas = total_halalas + new.price_total_halalas
    where id = v_invoice_id;

    insert into notifications (channel, "to", template, lang, payload)
    values ('whatsapp', 'org:' || v_org_id, 'task_verified', 'ar', jsonb_build_object('task_id', new.id));
  end if;
  return new;
end;
$$;

drop trigger if exists trg_turnover_tasks_verified_invoice on turnover_tasks;
create trigger trg_turnover_tasks_verified_invoice
  after update of status on turnover_tasks
  for each row execute function fn_task_verified_invoice_line();

-- ── lifecycle notifications outbox ──────────────────────────────────────
-- One row per event the spec's Notifications module lists as needing a
-- WhatsApp template (scheduled/offered/assigned/en_route/completed with
-- link/dispute/escalation/kit reminder...). Kept intentionally small: only
-- statuses with a directly interested party get a row here; richer
-- fan-out (e.g. "remind the backup partner too") belongs in jobs/notify.
create or replace function fn_task_status_notify() returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_template text;
  v_target text;
begin
  v_template := case new.status
    when 'offered' then 'task_offered'
    when 'accepted' then 'task_accepted'
    when 'en_route' then 'task_en_route'
    when 'completed' then 'task_completed'
    when 'disputed' then 'task_disputed'
    when 'escalated' then 'task_escalated'
    when 'cancelled' then 'task_cancelled'
    else null
  end;

  if v_template is null or old.status = new.status then
    return new;
  end if;

  if new.partner_id is not null then
    insert into notifications (channel, "to", template, lang, payload)
    values ('whatsapp', 'partner:' || new.partner_id, v_template, 'ar', jsonb_build_object('task_id', new.id, 'status', new.status));
  end if;

  if new.status in ('completed', 'disputed', 'escalated', 'cancelled') then
    insert into notifications (channel, "to", template, lang, payload)
    select 'whatsapp', 'org:' || p.org_id, v_template, 'ar', jsonb_build_object('task_id', new.id, 'status', new.status)
    from properties p where p.id = new.property_id;
  end if;

  if new.status = 'escalated' then
    insert into notifications (channel, "to", template, lang, payload)
    values ('in_app', 'ops', v_template, 'ar', jsonb_build_object('task_id', new.id));
  end if;

  return new;
end;
$$;

drop trigger if exists trg_turnover_tasks_status_notify on turnover_tasks;
create trigger trg_turnover_tasks_status_notify
  after update of status on turnover_tasks
  for each row execute function fn_task_status_notify();
