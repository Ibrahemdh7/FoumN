-- مولَّد تلقائياً من packages/db/sql/060_cron_schedules.sql
-- لا تحرّر هذا الملف — حرّر المصدر ثم: npm run supabase:migrations --workspace=@foumn/db

-- 060_cron_schedules.sql — المهام المجدولة على Supabase عبر pg_cron + pg_net.
--
-- يحلّ محل "جداول كرانل" في وثيقة المنتج (القسم 07) بعد قرار الانتقال إلى
-- Supabase. المنطق لم يتغيّر: نفس المهام الثلاث، ونفس نقاط النهاية
-- `/api/cron/*` في apps/web، محميّة بـ CRON_SECRET.
--
--   sync-ical     كل 15 دقيقة  — جلب تغذيات iCal وإزالة التكرار
--   dispatch-sla  كل دقيقة     — فحص المهل والتصعيد بالتنبؤ
--   notify        كل دقيقة     — تفريغ طابور notifications (outbox)
--
-- الملف portable: على Postgres عادي (CI، أو عنقود محلي) لا يوجد pg_cron،
-- فيتخطّى نفسه بـ NOTICE بدل أن يفشل. لا تعتمد عليه في الاختبارات.
--
-- قبل التشغيل على Supabase، اضبط العنوان والسر مرة واحدة على مستوى القاعدة:
--
--   alter database postgres set app.base_url  = 'https://app.foumn.sa';
--   alter database postgres set app.cron_secret = '<CRON_SECRET>';
--
-- (وظائف pg_cron تعمل داخل القاعدة فتقرأ هذين الإعدادين؛ هكذا لا نحتاج
--  جدول إعدادات جديداً ولا نضع السر في نص الوظيفة.)

do $$
declare
  v_has_cron boolean;
  v_has_net  boolean;
begin
  select exists (select 1 from pg_available_extensions where name = 'pg_cron') into v_has_cron;
  select exists (select 1 from pg_available_extensions where name = 'pg_net')  into v_has_net;

  if not v_has_cron or not v_has_net then
    raise notice '[060] pg_cron/pg_net غير متاحين — تخطّي الجدولة (متوقّع على Postgres عادي و CI).';
    return;
  end if;

  create extension if not exists pg_cron;
  create extension if not exists pg_net;
end
$$;

-- ── الدالة التي تستدعيها كل وظيفة مجدولة ────────────────────────────────
-- تنادي نقطة نهاية داخل التطبيق برأس Authorization. pg_net غير متزامن:
-- يضع الطلب في طابوره ويعود فوراً، فلا تعلّق وظيفة cron على بطء الشبكة.
create or replace function fn_cron_call(p_path text)
returns bigint
language plpgsql
security definer
set search_path = public, extensions, net
as $$
declare
  v_base   text := current_setting('app.base_url', true);
  v_secret text := current_setting('app.cron_secret', true);
  v_id     bigint;
begin
  if v_base is null or v_base = '' then
    raise warning '[cron] app.base_url غير مضبوط — تخطّي %', p_path;
    return null;
  end if;

  select net.http_post(
    url     := v_base || p_path,
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || coalesce(v_secret, '')
    ),
    body    := '{}'::jsonb,
    timeout_milliseconds := 25000
  ) into v_id;

  return v_id;
end
$$;

revoke all on function fn_cron_call(text) from public;

-- ── تسجيل الوظائف (idempotent: يُلغى التسجيل السابق أولاً) ───────────────
do $$
declare
  v_job record;
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise notice '[060] pg_cron غير مثبّت — تخطّي تسجيل الوظائف.';
    return;
  end if;

  for v_job in
    select * from (values
      ('foumn_sync_ical',    '*/15 * * * *', '/api/cron/sync-ical'),
      ('foumn_dispatch_sla', '* * * * *',    '/api/cron/dispatch-sla'),
      ('foumn_notify',       '* * * * *',    '/api/cron/notify')
    ) as t(job_name, schedule, path)
  loop
    perform cron.unschedule(v_job.job_name)
      where exists (select 1 from cron.job where jobname = v_job.job_name);

    perform cron.schedule(
      v_job.job_name,
      v_job.schedule,
      format('select fn_cron_call(%L)', v_job.path)
    );
  end loop;

  raise notice '[060] سُجِّلت 3 وظائف pg_cron.';
end
$$;
