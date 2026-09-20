-- مولَّد تلقائياً من packages/db/sql/050_notifications_outbox.sql
-- لا تحرّر هذا الملف — حرّر المصدر ثم: npm run supabase:migrations --workspace=@foumn/db

-- 050_notifications_outbox.sql
-- fn_claim_notifications(): the outbox drain. jobs/notify (a scheduled
-- cron entrypoint outside packages/db) calls this every minute, sends each
-- claimed row through WhatsApp Cloud API / the SMS gateway, then calls
-- fn_mark_notification_sent()/fn_mark_notification_failed(). Spec:
-- "جدول notifications يُملأ بـ trigger ويُفرَّغ بمهمة مجدولة على كرانل
-- كل دقيقة بقفل FOR UPDATE SKIP LOCKED وحالة «قيد الإرسال»، فلا يتكرر
-- إشعار عند تداخل التشغيل."
--
-- FOR UPDATE SKIP LOCKED means two overlapping cron runs (or a slow run
-- still in flight when the next one starts) never claim the same row
-- twice — each just gets whatever the other hasn't already locked.
create or replace function fn_claim_notifications(p_limit integer default 50)
returns setof notifications
language plpgsql
security definer
set search_path = public
as $$
begin
  perform fn_require_role(array['ops']);
  perform set_config('app.fn_write', 'on', true);

  return query
    update notifications
    set status = 'sending', claimed_at = now(), attempts = attempts + 1
    where id in (
      select id from notifications
      where status = 'pending'
         or (status = 'sending' and claimed_at < now() - interval '5 minutes') -- reclaim stuck rows
      order by created_at
      limit p_limit
      for update skip locked
    )
    returning *;
end;
$$;

create or replace function fn_mark_notification_sent(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform fn_require_role(array['ops']);
  update notifications set status = 'sent', sent_at = now() where id = p_id;
end;
$$;

create or replace function fn_mark_notification_failed(p_id uuid, p_error text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform fn_require_role(array['ops']);
  update notifications set status = 'failed', last_error = p_error where id = p_id;
end;
$$;

grant execute on function fn_claim_notifications(integer) to foumn_app;
grant execute on function fn_mark_notification_sent(uuid) to foumn_app;
grant execute on function fn_mark_notification_failed(uuid, text) to foumn_app;
