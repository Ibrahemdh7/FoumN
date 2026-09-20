-- 050_cron_and_outbox.sql
-- pgTAP: «الجدولة تفشل بصوت» — القسم 4 من tasks.md، مقابل
-- `specs/notifications/spec.md` §«A scheduled delivery run that cannot
-- dispatch reports failure» و§«The scheduling shared secret is unreadable
-- from application and client sessions» ⟨`cron-02`⟩ ⟨`rev-06`⟩.
--
-- ما يحرسه هذا الملف — العطل المُقاس على النسخة (2026-09-20):
--   ثلاث وظائف `pg_cron` نشطة · `cron.job_run_details` **كلها `succeeded`** ·
--   `net._http_response` **صفر صفوف** · `app.base_url` و`app.cron_secret`
--   كلاهما غير مضبوط · 36 إشعاراً عالقاً في `pending` منذ البذر.
--   السبب: `fn_cron_call` كانت تُصدر تنبيهاً وتخرج خروجاً **طبيعياً** عند غياب
--   التهيئة — وخروج طبيعي من دالة = وظيفة `pg_cron` ناجحة. لوحة مراقبة تقرأ
--   حالة الوظائف ترى أخضر كاملاً بينما لم يُنفَّذ نداء واحد قطّ.
--   صمتٌ يُبلّغ بالنجاح أسوأ من عطل صريح.
--
-- ⚠️ حدّ مقصود لا ثغرة في التغطية — اقرأه قبل أن تقترح «اختبر fn_cron_call مباشرةً»:
--   الحزمة تعمل بدور `foumn_app`، ودور التطبيق **لا يملك ولا يجوز أن يملك**
--   `EXECUTE` على `fn_cron_call` (`revoke all … from public` في sql/060، بلا
--   منح). المنح كان سيسمح لدور التطبيق بأن يدفع القاعدة إلى نداءات HTTP
--   مصادَق عليها بسرّ الجدولة — وهو تصعيد امتياز حقيقي، لا تفصيل اختبار.
--   لذلك:
--     • قرار «هل هذه التهيئة كافية؟» معزول في دالة **نقية**
--       `fn_cron_assert_configured(المسار، الأصل، هل يوجد سرّ)` — لا تقرأ أي
--       إعداد ولا تستقبل السرّ نفسه ولا تعيده. هي وحدها الممنوحة لدور
--       التطبيق، فالتأكيدات 2–6 و10 و19 تُشغّل **سلوك الفشل بصوت فعلياً**.
--     • وأن `fn_cron_call` تمرّ بذلك الحارس ولم يبقَ فيها مخرج صامت: يُثبَت من
--       الكتالوج (`pg_get_functiondef`) في التأكيدات 7–9 — نفس أسلوب التأكيد
--       الأخير في `042_booking_uniqueness.sql`.
--   وكون الدالة النقية لا تقرأ الإعدادات هو ما يجعل التأكيدات مستقلة عن حالة
--   النسخة: لو ضُبط `app.base_url` غداً على القاعدة لبقيت 2–6 صحيحة.
--
-- ⚠️ حدّ ثانٍ: `cron.job` قد لا يكون مرئياً لدور `foumn_app` إطلاقاً (لا
--   `USAGE` على مخطط `cron`، و RLS في pg_cron تحصر الصفوف بـ`username =
--   current_user`). فالتأكيدات 16–18 تُبنى عبر `do` + `set_config` — لا
--   بإشارة مباشرة إلى `cron.job` داخل تعبير `case`، لأن فحص الصلاحية يقع عند
--   التخطيط فيُجهض العبارة كلها حتى لو لم يُنفَّذ الفرع. وعند تعذّر الرؤية
--   تُبلِّغ `skip(...)` بالسبب حرفياً بدل تمرير تأكيد فارغ.
--
-- نطاق الملف: نصف «الجدولة» من القسم 4. نصف «الصندوق الصادر» (سقف المحاولات
-- ⟨`outbox-01`⟩ وكبح تنبيه المخزون ⟨`inv-01`⟩ وتصريف الـ36 العالقة) يخصّ
-- `sql/050_notifications_outbox.sql` و`sql/040` — ملفات وكلاء آخرين، ولا
-- تأكيد عليها هنا.
--
-- لا يحتاج 000_helpers.sql (لا بيانات مستأجرين ولا سياق دور). يُشغَّل بدور
-- `foumn_app` مثل بقية الحزمة.
begin;
select plan(19);

-- ═══ أ. الحارس يفشل بصوت: كل نقص تهيئة = استثناء يسمّي الناقص ═══════════

-- 1. الحارس موجود بالتوقيع المتوقَّع.
--    قبل تطبيق sql/060 المُحدَّث يسقط هذا التأكيد — الفشل المقصود في TDD.
--    `to_regprocedure` لا `has_function`: الأخيرة تأخذ قائمة الأنواع كـ`name[]`
--    فـ`array['text',…]` (وهي `text[]`) لا تُطابق أي حِمل زائد، والفشل يظهر
--    «الدالة غير موجودة» فيُقرأ خطأ الاختبار كعطل في المنتج. و`to_regprocedure`
--    تعيد NULL بلا خطأ حين تغيب الدالة، فيبقى الفشل نظيفاً ومقروءاً.
select ok(
  to_regprocedure('public.fn_cron_assert_configured(text,text,boolean)') is not null,
  'fn_cron_assert_configured(المسار، الأصل، هل يوجد سرّ) موجودة — قرار التهيئة معزول في دالة نقية قابلة للاستدعاء بدور التطبيق'
);

-- 2. غياب العنوان الأساسي ⇒ استثناء، لا خروج صامت.
--    هذا هو العطل المُقاس حرفياً: `app.base_url` غير مضبوط على النسخة.
select throws_ok(
  $$ select fn_cron_assert_configured('/api/cron/notify', null, true) $$,
  'P0001'::char(5),
  'الجدولة غير مهيّأة: app.base_url غير مضبوط',
  'غياب app.base_url يرفع استثناءً يسمّيه — الوظيفة تظهر failed في cron.job_run_details لا succeeded'
);

-- 3. عنوان فارغ = عنوان غائب. القيمة '' تأتي من `alter … set app.base_url = ''`
--    أو من إعداد مُمسوح، وكانت ستمرّ من أي فحص `is null` وحده.
select throws_ok(
  $$ select fn_cron_assert_configured('/api/cron/notify', '   ', true) $$,
  'P0001'::char(5),
  'الجدولة غير مهيّأة: app.base_url غير مضبوط',
  'عنوان فارغ أو مسافات بيضاء يُعامَل معاملة الغائب — لا نداء إلى مضيف فارغ'
);

-- 4. غياب السرّ ⇒ استثناء. يُمرَّر **وجود** السرّ كقيمة منطقية لا السرّ نفسه:
--    الحارس ممنوح لدور التطبيق، فلو أخذ السرّ نصّاً لصار المنح تسريباً.
select throws_ok(
  $$ select fn_cron_assert_configured('/api/cron/notify', 'https://app.foumn.sa', false) $$,
  'P0001'::char(5),
  'الجدولة غير مهيّأة: سرّ الجدولة غير مضبوط',
  'غياب سرّ الجدولة يرفع استثناءً يسمّيه — لا نداء برأس Authorization فارغ يردّه التطبيق بصمت'
);

-- 5. سرّ «غير معروف» (null) يُعامَل معاملة الغائب لا معاملة الموجود.
--    `p_has_secret is not true` لا `= false`: ثلاثية المنطق تفتح ثغرة هنا.
select throws_ok(
  $$ select fn_cron_assert_configured('/api/cron/notify', 'https://app.foumn.sa', null) $$,
  'P0001'::char(5),
  'الجدولة غير مهيّأة: سرّ الجدولة غير مضبوط',
  'حالة السرّ المجهولة (null) تُعامَل معاملة الغياب — لا تمرّ لأنها «ليست false»'
);

-- 6. وجودهما معاً ⇒ لا استثناء. بدون هذا التأكيد قد يمرّ حارس يرفض كل شيء.
select lives_ok(
  $$ select fn_cron_assert_configured('/api/cron/notify', 'https://app.foumn.sa', true) $$,
  'تهيئة كاملة (أصل صالح + سرّ موجود + مسار مسموح) تمرّ بلا استثناء — الحارس يرفض النقص لا كل شيء'
);

-- ═══ ب. لم يبقَ في fn_cron_call مخرج صامت ═══════════════════════════════
-- تُقاس من الكتالوج لأن دور الاختبار ممنوع من استدعاء الدالة (انظر رأس الملف).

-- 7. fn_cron_call تمرّ بالحارس فعلاً.
--    بدون هذا، قد يمرّ الحارس بامتياز وتبقى الدالة الحقيقية صامتة.
select ok(
  coalesce(
    pg_get_functiondef(to_regprocedure('public.fn_cron_call(text)')) ~ 'fn_cron_assert_configured',
    false),
  'fn_cron_call تستدعي fn_cron_assert_configured — الحارس على مسار النداء الفعلي لا بجانبه'
);

-- 8. لم يبقَ المخرج الصامت القديم: تنبيه ثم عودة بقيمة فارغة.
--    هذان النمطان بعينهما هما ما جعل 36 إشعاراً تتعفّن خلف «أخضر كامل».
select ok(
  coalesce(
    pg_get_functiondef(to_regprocedure('public.fn_cron_call(text)')) !~* 'raise\s+warning'
      and pg_get_functiondef(to_regprocedure('public.fn_cron_call(text)')) !~* 'return\s+null',
    false),
  'لا «تنبيه ثم عودة فارغة» في fn_cron_call — لا مسار يخرج خروجاً طبيعياً بلا تنفيذ نداء'
);

-- 9. ⟨cron-02⟩ السرّ يُقرأ عبر fn_cron_secret() (vault ثم إعداد الدور)، لا
--    بقراءة `app.cron_secret` مباشرةً من الجلسة — فالإعداد لم يعد يُضبط على
--    مستوى القاعدة أصلاً.
select ok(
  coalesce(
    pg_get_functiondef(to_regprocedure('public.fn_cron_call(text)')) ~ 'fn_cron_secret'
      and pg_get_functiondef(to_regprocedure('public.fn_cron_call(text)')) !~ 'app\.cron_secret',
    false),
  'fn_cron_call تقرأ السرّ عبر fn_cron_secret() غير الممنوحة، لا من app.cron_secret الموروث لكل جلسة ⟨cron-02⟩'
);

-- 10. مسار يهرب بالنداء إلى مضيف آخر يُرفض. `''https://app.foumn.sa'' ||
--     ''@evil.example/x''` يُنتج مضيفاً اسمه evil.example، فيسافر رأس
--     Authorization — ومعه السرّ — إلى طرف ثالث.
select throws_ok(
  $$ select fn_cron_assert_configured('@evil.example/x', 'https://app.foumn.sa', true) $$,
  'P0001'::char(5),
  'الجدولة: مسار نداء غير مسموح',
  'مسار يبدأ بـ@ يُرفض — لا يُسلَّم رأس Authorization إلى مضيف غير أصل التطبيق'
);

-- ═══ ج. ⟨rev-06⟩ search_path وأقل امتياز ════════════════════════════════

-- 11. كل دالة SECURITY DEFINER في sql/060 تحمل `search_path = public, pg_temp`.
--     العدّ آلي (لا مراجعة يدوية) كما ينصّ البند: اثنتان — fn_cron_call
--     و fn_cron_secret. المقارنة بعد تطبيع المسافات فلا يكسرها تنسيق.
select is(
  (select count(*)::int
     from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('fn_cron_call', 'fn_cron_secret')
      and p.prosecdef
      and exists (
        -- تُطبَّع المسافات وعلامات الاقتباس: Postgres قد يخزّن قيمة GUC من نوع
        -- قائمة كـ`public, pg_temp` أو `"public, pg_temp"` حسب الإصدار، والمُختبَر
        -- هو المحتوى لا تنسيق التخزين.
        select 1
          from unnest(coalesce(p.proconfig, '{}'::text[])) as c
         where regexp_replace(c, '[\s"]', '', 'g') = 'search_path=public,pg_temp'
      )),
  2,
  'دالتا SECURITY DEFINER في sql/060 (fn_cron_call · fn_cron_secret) كلتاهما بـsearch_path = public, pg_temp ⟨rev-06⟩'
);

-- 12. الدالة الوحيدة الممنوحة لدور التطبيق ليست SECURITY DEFINER.
--     لو كانت، لنفّذت بصلاحيات المالك وهي في متناول كل جلسة تطبيق.
select is(
  (select p.prosecdef
     from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'fn_cron_assert_configured'),
  false,
  'fn_cron_assert_configured — الممنوحة لدور التطبيق — ليست SECURITY DEFINER'
);

-- 13. ⟨cron-02⟩ دور التطبيق لا يستطيع تشغيل نداء الجدولة.
select ok(
  to_regprocedure('public.fn_cron_call(text)') is not null
    and not has_function_privilege(current_user, to_regprocedure('public.fn_cron_call(text)')::oid, 'execute'),
  'دور ' || current_user::text || ' بلا EXECUTE على fn_cron_call — التطبيق لا يدفع القاعدة إلى نداء مصادَق عليه بسرّ الجدولة'
);

-- 14. ⟨cron-02⟩ ولا يستطيع قراءة السرّ عبر الدالة التي تقرأه.
--     هذا هو سيناريو «The application''s own session inherits no secret» في
--     `specs/notifications/spec.md` مقيساً على الحدّ الذي نملكه في القاعدة.
select ok(
  to_regprocedure('public.fn_cron_secret()') is not null
    and not has_function_privilege(current_user, to_regprocedure('public.fn_cron_secret()')::oid, 'execute'),
  'دور ' || current_user::text || ' بلا EXECUTE على fn_cron_secret — السرّ لا يُقرأ من جلسة تطبيق ولا من مسار PostgREST ⟨cron-02⟩'
);

-- 15. المنح الوحيد المقصود قائم. تأكيد ذاتي: بدونه كانت 2–6 ستفشل بخطأ
--     صلاحيات فيُقرأ العطل كخلل في الحارس لا كمنح ناقص.
select ok(
  to_regprocedure('public.fn_cron_assert_configured(text,text,boolean)') is not null
    and has_function_privilege(current_user, to_regprocedure('public.fn_cron_assert_configured(text,text,boolean)')::oid, 'execute'),
  'دور الاختبار يملك EXECUTE على الحارس النقي وحده — المنح الوحيد في sql/060'
);

-- ═══ د. الوظائف الثلاث مسجَّلة بجداولها الصحيحة ═════════════════════════
-- الإشارة إلى cron.job تمرّ عبر EXECUTE داخل `do`: فحص الصلاحية على المخطط
-- يقع عند التخطيط، فذِكر `cron.job` داخل تعبير `case` كان سيُجهض العبارة كلها
-- حتى في الفرع غير المنفَّذ.
do $$
declare
  v_visible boolean := false;
  v_rows    text    := '';
begin
  -- الفحوص **متداخلة لا مجموعة بـand**: Postgres لا يضمن التقييم القصير، و
  -- `has_schema_privilege(…, 'cron', …)` يرفع `invalid_schema_name` حين لا
  -- وجود للمخطط — فكان تجميعها بـand يُسقط الملف كله على CI.
  begin
    if to_regnamespace('cron') is not null then
      if has_schema_privilege(current_user, 'cron', 'usage') then
        execute $q$
          select coalesce(
                   string_agg(jobname || '|' || schedule || '|' || command, E'\n' order by jobname),
                   '')
            from cron.job
           where jobname in ('foumn_sync_ical', 'foumn_dispatch_sla', 'foumn_notify')
        $q$ into v_rows;
        -- سلسلة فارغة = المخطط مرئي لكن لا صفّ يخصّ هذا الدور (RLS في pg_cron
        -- تحصر الصفوف بـ`username = current_user`). تُعامَل معاملة «غير مرئي»
        -- لا معاملة «غير مسجَّل»: الادعاء الثاني كاذب وسيُرسل أحدهم يطارد
        -- وظائف موجودة فعلاً.
        v_visible := v_rows <> '';
      end if;
    end if;
  exception when others then
    v_visible := false;
    v_rows    := '';
  end;

  perform set_config('foumn.cron_visible', case when v_visible then '1' else '0' end, true);
  perform set_config('foumn.cron_rows', v_rows, true);
end
$$;

-- 16.
select case
  when coalesce(current_setting('foumn.cron_visible', true), '0') <> '1'
    then skip('cron.job غير مرئي بدور ' || current_user::text
              || ' (لا USAGE على مخطط cron، أو RLS في pg_cron تحصر الصفوف بـusername) — التسجيل يُتحقَّق منه بدور المالك عبر provision:verify', 1)
  else ok(
    coalesce(current_setting('foumn.cron_rows', true), '')
      ~ $re$(^|\n)foumn_sync_ical\|\*/15 \* \* \* \*\|select public\.fn_cron_call\('/api/cron/sync-ical'\)$re$,
    'foumn_sync_ical مسجَّلة كل 15 دقيقة وتنادي public.fn_cron_call(''/api/cron/sync-ical'')'
  )
end;

-- 17.
select case
  when coalesce(current_setting('foumn.cron_visible', true), '0') <> '1'
    then skip('cron.job غير مرئي بدور ' || current_user::text
              || ' — انظر سبب التخطّي في التأكيد 16', 1)
  else ok(
    coalesce(current_setting('foumn.cron_rows', true), '')
      ~ $re$(^|\n)foumn_dispatch_sla\|\* \* \* \* \*\|select public\.fn_cron_call\('/api/cron/dispatch-sla'\)$re$,
    'foumn_dispatch_sla مسجَّلة كل دقيقة وتنادي public.fn_cron_call(''/api/cron/dispatch-sla'')'
  )
end;

-- 18.
select case
  when coalesce(current_setting('foumn.cron_visible', true), '0') <> '1'
    then skip('cron.job غير مرئي بدور ' || current_user::text
              || ' — انظر سبب التخطّي في التأكيد 16', 1)
  else ok(
    coalesce(current_setting('foumn.cron_rows', true), '')
      ~ $re$(^|\n)foumn_notify\|\* \* \* \* \*\|select public\.fn_cron_call\('/api/cron/notify'\)$re$,
    'foumn_notify مسجَّلة كل دقيقة وتنادي public.fn_cron_call(''/api/cron/notify'')'
  )
end;

-- ═══ هـ. المسارات الثلاثة المسجَّلة تعبر الحارس ═════════════════════════
-- 19. حارس مسار صارم بلا هذا التأكيد يعني وظائف تفشل جميعاً بعد النشر —
--     نفس الضرر بإشارة معاكسة.
select lives_ok(
  $$ select fn_cron_assert_configured(p, 'https://app.foumn.sa', true)
       from (values ('/api/cron/sync-ical'), ('/api/cron/dispatch-sla'), ('/api/cron/notify')) as v(p) $$,
  'المسارات الثلاثة المسجَّلة كلها مسموحة في الحارس — التشديد لا يُسقط الوظائف الحقيقية'
);

select * from finish();
rollback;
