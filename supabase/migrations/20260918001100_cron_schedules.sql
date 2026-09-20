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
--
-- ══ لماذا أُعيدت كتابة هذا الملف: النجاح الصامت (مُقاس على النسخة 2026-09-20) ══
--
-- القياس: ثلاث مهام `pg_cron` نشطة، و`cron.job_run_details` **كلها
-- `succeeded`**، و`net._http_response` **صفر صفوف** — أي أنّ أيّ نداء خارجي لم
-- يُنفَّذ قطّ منذ التسجيل. السبب: `app.base_url` و`app.cron_secret` غير مضبوطين،
-- والنسخة السابقة من `fn_cron_call` كانت تُصدر تنبيهاً وتخرج **عائدةً بقيمة
-- فارغة** — وخروجٌ طبيعي من دالة = وظيفة `pg_cron` ناجحة. النتيجة: 36 إشعاراً
-- عالقاً في `pending` منذ البذر، ولوحة مراقبة تعتمد على حالة الوظائف ترى
-- **أخضر كاملاً**.
--
-- القاعدة التي يفرضها هذا الملف الآن: **صمتٌ يُبلّغ بالنجاح أسوأ من عطل صريح.**
-- كل نقص في التهيئة يرفع `exception`، فتظهر الوظيفة `failed` في
-- `cron.job_run_details` — وهو ما نريده بالضبط. لا مخرج صامت واحد من
-- `fn_cron_call`.
--
--
-- ══ الضبط لمرّة واحدة بعد نشر apps/web ══
--
-- 1) العنوان الأساسي — **ليس سرّاً**، فمستوى القاعدة مناسب له:
--
--      alter database postgres set app.base_url = 'https://app.foumn.sa';
--
--    الشكل المقبول: أصل فقط (`https://host[:port]`) بلا مسار ولا `/` أخيرة ولا
--    `@`. السبب ليس تجميلياً: `v_base || p_path` مع أصل يحمل `@` أو مع مسار
--    يبدأ بـ`@` يُنتج مضيفاً آخر تماماً (`https://app.foumn.sa@evil.tld/…`)،
--    فيسافر رأس `Authorization` — ومعه السرّ — إلى طرف ثالث. لذلك يُتحقَّق من
--    الأصل ومن المسار معاً قبل أي نداء.
--
-- 2) السرّ — ⟨`cron-02`⟩ **لا يُضبط على مستوى القاعدة أبداً**:
--
--      -- ❌ ممنوع: يُورَّث لكل جلسة تتصل بالقاعدة، بما فيها دور التطبيق
--      --    (`foumn_app`) وأي مسار PostgREST (`anon` / `authenticated`).
--      -- alter database postgres set app.cron_secret = '<CRON_SECRET>';
--
--    **الخيار المُعتمد — `vault`** (مخطط `vault` موجود على النسخة):
--
--      select vault.create_secret(
--        '<CRON_SECRET>', 'foumn_cron_secret',
--        'سرّ مصادقة نداءات الجدولة إلى /api/cron/*');
--
--    (التدوير لاحقاً ليس جملة واحدة — انظر «تدوير السرّ» أدناه.)
--
--    **لماذا `vault` وليس `alter role … set`** (الخياران المطروحان في
--    `design.md` §4):
--      • `alter role` يُصلح **الوراثة** فقط: الجلسة التي تسجّل الدخول بدور آخر
--        لا ترث الإعداد. لكن القيمة تبقى مخزّنة نصّاً صريحاً في الكتالوج
--        المشترك `pg_catalog.pg_db_role_setting` — وسعة اطّلاع الأدوار غير
--        المالكة على ذلك الكتالوج تختلف بين الإصدارات والتوزيعات، ولم تُقَس على
--        هذه النسخة. أن يعتمد سرّ على افتراض غير مُقاس هو نفس نوع الخطأ الذي
--        أنتج «النجاح الصامت» أعلاه.
--      • `vault` يخزّنه **مشفّراً** خارج ذلك الكتالوج، وقراءته تمرّ عبر
--        `vault.decrypted_secrets` المحصورة بالأدوار الممنوحة على مخطط `vault`
--        (المالك/`supabase_admin`) — فلا `foumn_app` ولا PostgREST يصلان إليه،
--        ولا يظهر في تفريغ إعدادات الأدوار.
--      • التدوير: قيمة `vault` تُقرأ **عند كل نداء** (صفّ في جدول، لا إعداد
--        جلسة)، فالقيمة الجديدة تسري على التشغيل التالي بلا لمس كتالوج الأدوار
--        ولا إعادة تسجيل الوظائف. وهذا **نصف الإجراء فقط**: الطرف الآخر هو
--        `CRON_SECRET` في بيئة التطبيق — انظر «تدوير السرّ» أدناه.
--
--    **البديل المحمول** (Postgres بلا `supabase_vault`، مثل CI أو عنقود محلي):
--    يُحصر على الدور الذي **يشغّل** الجدولة وحده، لا على القاعدة:
--
--      -- الدور الذي يشغّل الوظائف هو الذي سجّلها:
--      --   select distinct username from cron.job where jobname like 'foumn\_%';
--      alter role postgres set app.cron_secret = '<CRON_SECRET>';
--
--    (وظائف `pg_cron` تفتح اتصالاً جديداً لكل تشغيل، وإعدادات الدور تُطبَّق عند
--     تهيئة الاتصال — فالضبط يسري على التشغيل التالي بلا إعادة تسجيل.)
--
--    `fn_cron_secret()` تقرأ `vault` أولاً ثم تسقط إلى `app.cron_secret`، وهي
--    `security definer` بلا أي منح — لا دور التطبيق ولا PostgREST يستطيع
--    استدعاءها، فالسرّ لا يصل إلى أي جلسة تطبيق أو عميل عبر هذا المسار.
--    ⚠️ لكنه **يعبر** إلى مخطط `net`: `net.http_post` غير متزامنة، تُدرج صفّاً
--    في `net.http_request_queue` يحمل `Authorization: Bearer <السرّ>` **نصاً
--    صريحاً** في عمود `headers` حتى يلتقطه العامل الخلفي. احتواء ذلك وقياسه في
--    القسم 4 أدناه.
--
--
-- ══ تدوير السرّ — إجراء من طرفين، بهذا الترتيب ══
--
-- ⚠️ الطرف المتحقِّق ليس القاعدة: `apps/web/src/lib/api/cron-guard.ts:11` يقارن
-- الرأس الوارد بـ`process.env.CRON_SECRET` — متغيّر بيئة يُقرأ عند إقلاع
-- العملية، لا قيمة تُقرأ من القاعدة عند كل طلب. فتدوير `vault` **وحده** يُنتج
-- `Bearer` جديداً يُقابَل بسرّ قديم ⇒ نقاط `/api/cron/*` الثلاث تردّ 401.
--
--   1) دوّر القيمة في القاعدة:
--        select vault.update_secret(
--          (select id from vault.secrets where name = 'foumn_cron_secret'),
--          '<CRON_SECRET_الجديد>');
--      (وبالبديل المحمول بلا vault:
--        alter role <دور الجدولة> set app.cron_secret = '<CRON_SECRET_الجديد>';)
--   2) اضبط `CRON_SECRET` على **القيمة نفسها** في بيئة التطبيق (متغيّرات
--      البيئة في كرانل، أو `.env` محلياً).
--   3) أعد تشغيل/انشر الحاوية — حفظ المتغيّر وحده لا يكفي، القيمة مخبوزة في
--      العملية القائمة حتى تُعاد.
--
-- بين (1) و(3) نافذة تردّ فيها نقاط النهاية 401. وانتبه إلى **شكل** هذا الفشل:
-- pg_net غير متزامن، فوظيفة `pg_cron` تبقى `succeeded` (هي أدرجت الطلب في
-- الطابور فقط) — الـ401 يظهر في `net._http_response.status_code`، لا في
-- `cron.job_run_details`. لا يضيع عمل: صفوف `notifications` تبقى `pending`
-- ويلتقطها التشغيل التالي بعد إعادة التشغيل. قصّر النافذة بتجهيز (2) قبل
-- تنفيذ (1)، ثم نفّذ (1) و(3) متتابعتين، وراقب `net._http_response` لا حالة
-- الوظائف.
--
-- تدوير بلا نافذة 401 يتطلّب أن يقبل الحارس سرّين (الحالي والسابق) خلال
-- التدوير — تغيير في `cron-guard.ts` خارج نطاق هذا الملف، **غير منفَّذ اليوم**.
-- ولهذا فسيناريو «The secret is rotated» في `specs/notifications/spec.md`
-- («the new secret takes effect without redeploying the application») لا
-- يتحقّق بالتصميم الحالي: إمّا يُقبل سرّان في الحارس أو يُعدَّل السيناريو.
--
--
-- ══ ما يستطيع اختبار pgTAP إثباته وما لا يستطيع ══
--
-- `tests/pgtap/050_cron_and_outbox.sql` يعمل بدور `foumn_app`، ودور التطبيق
-- **لا يملك ولا يجوز أن يملك** `EXECUTE` على `fn_cron_call` (وإلا استطاع
-- التطبيق دفع القاعدة إلى نداءات مصادَق عليها بالسرّ). لذلك فُصل قرار
-- «هل هذه التهيئة كافية؟» في دالة **نقية** `fn_cron_assert_configured` لا تقرأ
-- أي إعداد ولا تعيد أي سرّ — تأخذ (المسار، الأصل، **هل يوجد سرّ** كقيمة
-- منطقية) وترفع استثناءً يسمّي الناقص. هذه وحدها هي الممنوحة لدور التطبيق،
-- فيُثبَت سلوك «الفشل بصوت» مباشرةً، ويُثبَت أن `fn_cron_call` تمرّ بها عبر
-- الكتالوج (`pg_get_functiondef`).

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

-- ── 1. الحارس النقي: أي نقص تهيئة = استثناء يسمّي الناقص ────────────────
-- نقية عمداً: لا تقرأ `current_setting` ولا `vault`، ولا تستقبل السرّ نفسه بل
-- وجوده فقط. فمنحها لدور التطبيق لا يكشف شيئاً — لا قيمة السرّ ولا ما إذا كانت
-- النسخة مهيّأة — بينما يجعل «الفشل بصوت» قابلاً للإثبات بدور خاضع لـRLS.
-- ترتيب الفحوص مقصود ومُعتمَد عليه في الاختبار: الأصل، ثم شكله، ثم السرّ، ثم
-- المسار.
create or replace function fn_cron_assert_configured(
  p_path       text,
  p_base_url   text,
  p_has_secret boolean
)
returns void
language plpgsql
stable
set search_path = public, pg_temp
as $$
begin
  if p_base_url is null or btrim(p_base_url) = '' then
    raise exception 'الجدولة غير مهيّأة: app.base_url غير مضبوط'
      using detail = format('المسار المطلوب: %s', coalesce(p_path, '(فارغ)')),
            hint   = 'alter database postgres set app.base_url = ''https://app.foumn.sa'';';
  end if;

  -- أصل فقط. `http` مسموح للتطوير المحلي وحده؛ أي `@` أو مسار أو `/` أخيرة
  -- تُحوِّل وجهة النداء إلى مضيف آخر ومعها رأس Authorization.
  if btrim(p_base_url) !~ '^(https://[^/@?#]+|http://(localhost|127\.0\.0\.1|host\.docker\.internal)(:[0-9]{1,5})?)$' then
    raise exception 'الجدولة غير مهيّأة: app.base_url ليس أصلاً صالحاً'
      using detail = format('القيمة: %s', p_base_url),
            hint   = 'أصل فقط بلا مسار ولا / أخيرة ولا @ — مثال: https://app.foumn.sa';
  end if;

  if p_has_secret is not true then
    raise exception 'الجدولة غير مهيّأة: سرّ الجدولة غير مضبوط'
      using detail = format('المسار المطلوب: %s', coalesce(p_path, '(فارغ)')),
            hint   = 'select vault.create_secret(''<CRON_SECRET>'', ''foumn_cron_secret''); '
                     || '-- أو، بلا vault: alter role <دور الجدولة> set app.cron_secret = ''<CRON_SECRET>''';
  end if;

  if p_path is null or p_path !~ '^/api/cron/[a-z0-9-]+$' then
    raise exception 'الجدولة: مسار نداء غير مسموح'
      using detail = format('المسار: %s', coalesce(p_path, '(فارغ)')),
            hint   = 'المسموح: /api/cron/<اسم> بحروف صغيرة وأرقام وشَرطات فقط — لا @ ولا // ولا معاملات استعلام';
  end if;
end
$$;

revoke all on function fn_cron_assert_configured(text, text, boolean) from public;
-- المنح الوحيد لدور التطبيق في هذا الملف، ولغرض واحد: أن تُثبِت حزمة pgTAP
-- (التي تعمل بدور `foumn_app`) أن الحارس يرفع استثناءً بدل الخروج الصامت.
grant execute on function fn_cron_assert_configured(text, text, boolean) to foumn_app;

-- ── 2. قراءة السرّ: vault أولاً، ثم إعداد الدور ⟨`cron-02`⟩ ─────────────
-- `security definer` **بلا أي منح**: لا `public` ولا `foumn_app` ولا PostgREST
-- يستدعيها. المستدعي الوحيد هو `fn_cron_call` (نفس المالك).
create or replace function fn_cron_secret()
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_secret text;
begin
  -- الفحصان **متداخلان لا مجموعان بـand**: Postgres لا يضمن التقييم القصير في
  -- `and`، فقد يُقيَّم الطرف الثاني ويرفع خطأً رغم كذب الأول. التداخل يجعل
  -- الترتيب مضموناً: لا وجود للمخطط (Postgres عادي / CI) ⇒ لا لمس للعرض.
  if to_regnamespace('vault') is not null then
   if to_regclass('vault.decrypted_secrets') is not null then
    begin
      execute $q$
        select decrypted_secret
          from vault.decrypted_secrets
         where name = 'foumn_cron_secret'
         limit 1
      $q$ into v_secret;
    exception when insufficient_privilege then
      -- لا نبتلع هذا: مخطط vault موجود والسرّ يُفترض فيه، لكن مالك الدالة
      -- ممنوع من قراءته ⇒ عطل تهيئة صريح لا تجاوز صامت إلى الإعداد.
      raise exception 'الجدولة: قراءة السرّ من vault مرفوضة لمالك fn_cron_secret'
        using hint = 'grant usage on schema vault to <مالك الدوال>; grant select on vault.decrypted_secrets to <مالك الدوال>;';
    end;
   end if;
  end if;

  if v_secret is null or v_secret = '' then
    v_secret := nullif(btrim(coalesce(current_setting('app.cron_secret', true), '')), '');
  end if;

  return v_secret;
end
$$;

revoke all on function fn_cron_secret() from public;

-- ── 3. الدالة التي تستدعيها كل وظيفة مجدولة ─────────────────────────────
-- تنادي نقطة نهاية داخل التطبيق برأس Authorization. pg_net غير متزامن: يضع
-- الطلب في طابوره ويعود فوراً، فلا تعلّق وظيفة cron على بطء الشبكة.
--
-- ⚠️ لا مخرج صامت من هذه الدالة. كل مسار غير ناجح ينتهي باستثناء، فتُسجَّل
-- الوظيفة `failed` في `cron.job_run_details`.
create or replace function fn_cron_call(p_path text)
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_base   text := nullif(btrim(coalesce(current_setting('app.base_url', true), '')), '');
  v_secret text := fn_cron_secret();
  v_id     bigint;
begin
  -- الحارس يرفع استثناءً يسمّي الناقص. وجود السرّ يُمرَّر كقيمة منطقية، فالسرّ
  -- نفسه لا يصل إلى `fn_cron_assert_configured` — وهي الدالة الوحيدة الممنوحة
  -- لدور التطبيق في هذا الملف.
  -- (أمّا النداء أدناه فيُمرِّر السرّ إلى مخطط `net` نصاً صريحاً داخل صفّ
  --  `net.http_request_queue` — احتواء ذلك في القسم 4.)
  perform fn_cron_assert_configured(
    p_path,
    v_base,
    v_secret is not null and v_secret <> ''
  );

  select net.http_post(
    url     := v_base || p_path,
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || v_secret
    ),
    body    := '{}'::jsonb,
    timeout_milliseconds := 25000
  ) into v_id;

  -- pg_net يعيد معرّف الطلب فور وضعه في الطابور. غيابه يعني أن النداء لم
  -- يدخل الطابور أصلاً — وهو بالضبط الشكل الذي اتّخذه العطل المُقاس: وظيفة
  -- «ناجحة» بلا صفّ واحد في net._http_response.
  if v_id is null then
    raise exception 'الجدولة: pg_net لم يُصدر معرّف طلب — النداء لم يدخل الطابور'
      using detail = format('المسار: %s', p_path),
            hint   = 'تحقّق من تثبيت pg_net ومن صلاحية مالك fn_cron_call على مخطط net.';
  end if;

  return v_id;
end
$$;

revoke all on function fn_cron_call(text) from public;

-- ── 4. احتواء السرّ داخل مخطط net ⟨`cron-02`⟩ ───────────────────────────
-- `net.http_post` أعلاه **غير متزامنة**: تُدرج صفّاً في `net.http_request_queue`
-- يحمل `Authorization: Bearer <السرّ>` نصاً صريحاً في عمود `headers` حتى يلتقطه
-- العامل الخلفي، ثم يُكتب الردّ في `net._http_response`. فالسرّ **يعبر** إلى
-- مخطط `net` — وأي قول بأنه «لا يعبر حدود الدالة» غير دقيق.
-- (أعمدة الطابور المقيسة: body · headers · id · method · timeout_milliseconds · url)
--
-- القياس على النسخة (2026-09-20) لـ`anon` · `authenticated` · `service_role` ·
-- `foumn_app`:
--   • `usage` على مخطط `net` = **نعم** لكلٍّ منها
--   • منح على جداول `net`    = **صفر** لكلٍّ منها
-- ⇒ لا أحد منها يقرأ صفّ الطابور اليوم فعلاً، لكن كل الحماية القائمة تستند إلى
--   منح الجداول وحدها، وباب المخطط مفتوح للجميع. ومنح الـ`usage` هذه ليست من
--   صنع هذا المستودع (لا `grant … on schema net` في `packages/db/sql`)، بل من
--   نص تثبيت الامتداد على المنصّة — فقد تعود مع أي ترقية أو إعادة تثبيت له.
--   لذلك يقع السحب **بعد** `create extension`، ويُعاد تطبيقه مع كل تشغيل للملف.
--
-- `service_role` متروك عمداً: دور منصّة مُدار قد تعتمد عليه ميزة لم نقسها، وهو
-- أصلاً مفتاح خادمي يتجاوز RLS — فالمكسب الحدّي من سحبه لا يوازي خطر كسر شيء
-- خارج سيطرتنا. القرار مراجَع إن ظهر مسار يصل منه إلى `net`.
--
-- السحب idempotent ولا يمسّ بيانات: يُنفَّذ فقط حين يكون الامتياز قائماً فعلاً،
-- ويُعاد فحصه بعده، فإن بقي (مثلاً لأن المنح لـ`PUBLIC`، أو لأن منفّذ الملف ليس
-- مالك مخطط `net` على المنصّة) يُرفع `warning` يسمّي الدور.
--
-- ⚠️ حدّ هذا التبليغ — لا تعتمد عليه وحده: `scripts/apply-sql.mjs` يُنشئ الاتصال
--    بـ`onnotice: () => {}`، وpostgres.js يمرّر notice و warning في القناة نفسها
--    ⇒ كلاهما يُبتلع، فلا يظهر شيء في مخرَج المُطبِّق (ينطبق على كل `raise notice`
--    في هذا الملف أصلاً). الرسالة تظهر في سجل الخادم أو عند التشغيل بـpsql.
--    التحقّق المباشر بعد التطبيق:
--      select r.rolname, has_schema_privilege(r.rolname, 'net', 'usage')
--        from pg_roles r
--       where r.rolname in ('anon', 'authenticated', 'foumn_app');
--    ولم يُرفع `exception` هنا عمداً: مالك مخطط `net` قد لا يكون منفّذ الهجرة على
--    المنصّة المُدارة، وإفشال الملف كلّه لأجل تصليب **دفاعي** يمنع نشر بقيّته.
do $$
declare
  v_role text;
begin
  if to_regnamespace('net') is null then
    raise notice '[060] مخطط net غير موجود — تخطّي السحب الدفاعي (متوقّع بلا pg_net).';
    return;
  end if;

  foreach v_role in array array['anon', 'authenticated', 'foumn_app'] loop
    if not exists (select 1 from pg_roles where rolname = v_role) then
      continue;
    end if;

    -- جداول `net` أولاً: هي التي تحمل نصّ الرأس.
    if exists (
      select 1
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'net'
         and c.relkind in ('r', 'p', 'v', 'm', 'f')
         and has_table_privilege(v_role, c.oid, 'select, insert, update, delete')
    ) then
      execute format('revoke all on all tables in schema net from %I', v_role);
    end if;

    -- ثم باب المخطط نفسه — وهو ما يُغلق أيضاً استدعاء دوال `net` مباشرةً.
    if has_schema_privilege(v_role, 'net', 'usage') then
      execute format('revoke usage on schema net from %I', v_role);

      if has_schema_privilege(v_role, 'net', 'usage') then
        -- لا تمرير صامت: سحبٌ لم يقع يعني احتواءً لم يتحقّق.
        raise warning '[060] لم يُسحب usage على مخطط net من % — نفّذ الملف بمالك المخطط، أو افحص منحاً قائماً لـPUBLIC.', v_role;
      end if;
    end if;
  end loop;
end
$$;

-- ── 5. تسجيل الوظائف (idempotent: يُلغى التسجيل السابق أولاً) ───────────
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

    -- الاسم مؤهَّل بالمخطط عمداً: وظيفة cron تعمل بـsearch_path الدور الذي
    -- سجّلها، واسم مجرّد قد يلتقط دالة أخرى في مخطط سابق.
    perform cron.schedule(
      v_job.job_name,
      v_job.schedule,
      format('select public.fn_cron_call(%L)', v_job.path)
    );
  end loop;

  raise notice '[060] سُجِّلت 3 وظائف pg_cron.';
end
$$;
