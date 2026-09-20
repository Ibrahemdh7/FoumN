-- pgTAP: تحصين دوال الانتقال في sql/020_functions_task_transitions.sql.
-- ثلاث نتائج من مراجعة 2026-09-20، كلٌّ منها «نجاح صامت» — الدالة تعود
-- بلا خطأ بينما لم تفعل ما يظنّه المستدعي:
--
--   ⟨rev-06⟩ `search_path = public` بلا `pg_temp` على كل دالة SECURITY
--            DEFINER. حين لا يُذكر `pg_temp` صراحةً يبحثه Postgres **أوّلاً**
--            (قبل pg_catalog) عند حلّ أسماء الجداول والأنواع. ودور التطبيق
--            `foumn_app` يملك إنشاء جداول مؤقتة (مقاس حيّاً على النسخة)، فمن
--            يُنفّذ SQL حرّاً يزرع `pg_temp.turnover_tasks` فتلتقطه دالة تعمل
--            بصلاحيات المالك. الإصلاح: `search_path = public, pg_temp` —
--            pg_temp **آخراً** فيُبحث أخيراً بدل أوّلاً.
--
--   ⟨rev-07⟩ `fn_resolve_dispute` بقرار `partial_credit` تبتلع مبلغ الخصم:
--            لا صفّ في `price_adjustments`، ولا أثر على الفاتورة. القرار
--            «ينجح» والمضيف يُفوتَر بالمبلغ كاملاً.
--
--   ⟨rev-08⟩ `fn_create_manual_task` تسعّر بـ`urgent_fee_halalas` (رسوم
--            الاستعجال) بدل سعر الأساس، وبـ**صفر** إن لم يوجد صفّ مطابق في
--            `price_book` — مهمة مفوترة مجاناً بلا إنذار.
--
-- يُشغَّل بدور `foumn_app` مثل بقية الحزمة. لا يعتمد على 000_helpers.sql:
-- تلك الدوال تحتاج صلاحية CREATE على مخطط public (لا يملكها دور التطبيق)،
-- فنضبط سياق الجلسة بـ`set_config` مباشرةً — وهي دالة مدمجة متاحة للجميع.
--
-- ملاحظة على القراءة: 011 يسحب SELECT على أعمدة `price_*` من `foumn_app`،
-- فلا يمكن قراءتها من `turnover_tasks` مباشرةً داخل هذا الملف. لذلك تُلتقط
-- المهمة اليدوية من **القيمة المركّبة التي تعيدها الدالة نفسها** (امتياز
-- الأعمدة لا ينطبق على قيمة مركّبة راجعة من دالة) إلى جدول مؤقّت.
begin;
select plan(18);

-- سياق العمليات: ops لا يحتاج org_id (سياساته تفحص الدور وحده).
select set_config('app.role', 'ops', true);
select set_config('app.user_id', 'pgtap-031', true);
select set_config('app.org_id', '', true);

-- ═══════════════════════════════════════════════════════════════════════
-- 1. ⟨rev-06⟩ search_path على كل دالة SECURITY DEFINER في 020
-- ═══════════════════════════════════════════════════════════════════════
-- الجرد يدويّ **مرة واحدة** هنا، والفحص بعده آليّ: التأكيد الأول يثبت أن
-- الأربع عشرة موجودة فعلاً وبصفة SECURITY DEFINER، وإلا مرّ التأكيدان
-- التاليان فراغياً (مجموعة فارغة تمرّ في is_empty دائماً — وهو بعينه
-- «الأخضر الكاذب» الذي يحرس منه 999_harness_selfcheck.sql).
-- ⚠️ عند إضافة دالة SECURITY DEFINER جديدة إلى 020: أضف اسمها هنا وارفع 14.
create temporary table t31_sd_functions (proname text primary key);
insert into t31_sd_functions (proname) values
  ('fn_offer_task'),
  ('fn_accept_offer'),
  ('fn_assign_worker'),
  ('fn_mark_en_route'),
  ('fn_mark_arrived'),
  ('fn_start_task'),
  ('fn_complete_task'),
  ('fn_verify_task'),
  ('fn_dispute_task'),
  ('fn_resolve_dispute'),
  ('fn_cancel_task'),
  ('fn_escalate_task'),
  ('fn_create_manual_task'),
  ('fn_bill_invoice');

select is(
  (select count(*)::int
     from t31_sd_functions f
     join pg_proc p on p.proname = f.proname
    where p.pronamespace = 'public'::regnamespace
      and p.prosecdef),
  14,
  'الأربع عشرة دالة انتقال في 020 موجودة وبصفة SECURITY DEFINER — وإلا مرّ التأكيدان التاليان فراغياً'
);

-- عدد دوال SECURITY DEFINER على مستوى المخطط كله، للعلم لا للحكم: ملفات
-- 021/030/040/050 يملكها وكلاء آخرون في موجات لاحقة، فلا يُفشل هذا الملف
-- بسببها. (diag لا يُحتسب في plan.)
select diag(
  'دوال SECURITY DEFINER في مخطط public كلّه: '
  || (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and prosecdef)::text
  || ' — منها بلا pg_temp: '
  || (select count(*) from pg_proc p
       where p.pronamespace = 'public'::regnamespace and p.prosecdef
         and not coalesce(array_to_string(p.proconfig, ' '), '') like '%pg_temp%')::text
);

select is_empty(
  $$
  with sd as (
    select f.proname as name, p.proconfig
      from t31_sd_functions f
      join pg_proc p on p.proname = f.proname
     where p.pronamespace = 'public'::regnamespace
       and p.prosecdef
  ), parsed as (
    select sd.name,
           coalesce(
             string_to_array(replace(cfg.sp_text, ' ', ''), ','),
             '{}'::text[]
           ) as parts
      from sd
      left join lateral (
        select substr(cfgs.v, 13) as sp_text
          from unnest(coalesce(sd.proconfig, '{}'::text[])) as cfgs(v)
         where cfgs.v like 'search_path=%'
         limit 1
      ) cfg on true
  )
  select name from parsed where not ('pg_temp' = any (parts))
  $$,
  'كل دالة SECURITY DEFINER في 020 تذكر pg_temp صراحةً في search_path — بلا ذكره يُبحث المخطط المؤقّت أوّلاً فيُختطف اسم جدول أو نوع'
);

select is_empty(
  $$
  with sd as (
    select f.proname as name, p.proconfig
      from t31_sd_functions f
      join pg_proc p on p.proname = f.proname
     where p.pronamespace = 'public'::regnamespace
       and p.prosecdef
  ), parsed as (
    select sd.name,
           coalesce(
             string_to_array(replace(cfg.sp_text, ' ', ''), ','),
             '{}'::text[]
           ) as parts
      from sd
      left join lateral (
        select substr(cfgs.v, 13) as sp_text
          from unnest(coalesce(sd.proconfig, '{}'::text[])) as cfgs(v)
         where cfgs.v like 'search_path=%'
         limit 1
      ) cfg on true
  )
  select name from parsed where parts[1] = 'pg_temp'
  $$,
  'pg_temp ليس أوّل عنصر في search_path لأي دالة — ذكره أوّلاً يعيد الثغرة نفسها بدل أن يسدّها'
);

-- ═══════════════════════════════════════════════════════════════════════
-- بذرة الاختبار
-- ═══════════════════════════════════════════════════════════════════════
insert into organizations (id, name) values
  ('31000000-0000-0000-0000-000000000001', 'مؤسسة اختبار 031');
insert into partners (id, type, name) values
  ('31000000-0000-0000-0000-0000000000a1', 'network', 'شريك اختبار 031');
insert into properties (id, org_id, label, unit_type, access_mode, primary_partner_id) values
  ('31000000-0000-0000-0000-000000000011', '31000000-0000-0000-0000-000000000001',
   'وحدة 031', 'studio', 'lockbox', '31000000-0000-0000-0000-0000000000a1');

-- ═══════════════════════════════════════════════════════════════════════
-- 2. ⟨rev-08⟩ المهمة اليدوية ترفض بلا سعر، وتُسعَّر بالأساس لا بالاستعجال
-- ═══════════════════════════════════════════════════════════════════════
-- بلا أيّ مصدر سعر إطلاقاً: لا صفّ price_book (حتى الصفّ العام unit_type
-- is null) ولا اشتراك على الوحدة. الحذف داخل معاملة تنتهي بـrollback، فبيانات
-- البذر على النسخة لا تتأثر.
delete from price_book;

select throws_like(
  $$ select fn_create_manual_task(
       '31000000-0000-0000-0000-000000000011',
       now(), now() + interval '8 hours'
     ) $$,
  '%refusing to create a task at an invented price%',
  'fn_create_manual_task() ترفض صراحةً حين لا يوجد مصدر سعر — لا تسقط إلى صفر بصمت'
);

-- الآن مصدر سعر حقيقي: خطة باشتراك فعّال على الوحدة (المسار الذي يعطي سعر
-- أساس مؤكّداً اليوم وبعد موجة الفوترة)، وصفّ price_book برسوم استعجال
-- **مختلفة عن سعر الأساس** حتى ينكشف الخلط بينهما في التأكيدات التالية.
insert into price_book (unit_type, kit_price_halalas, urgent_fee_halalas) values
  (null, 0, 1500);
insert into plans (id, name, unit_type, monthly_gross_halalas, included_turnovers,
                   overage_price_halalas, payg_price_halalas, deep_price_halalas, partner_share_pct)
values ('31000000-0000-0000-0000-0000000000c1', 'خطة اختبار 031', 'studio',
        0, 0, 8500, 8500, 12000, 70);
insert into subscriptions (property_id, plan_id, period) values
  ('31000000-0000-0000-0000-000000000011', '31000000-0000-0000-0000-0000000000c1',
   date_trunc('month', now() at time zone 'Asia/Riyadh')::date);

-- النافذة 8 ساعات ⇒ 480 دقيقة − 120 (مدة تنفيذ المهمة اليدوية) = 360 slack،
-- أي ≥ 180 ⇒ **لا** رسوم استعجال. فكل مبلغ غير صفري في price_urgent_fee
-- أو أيّ أثر لـ1500 في السعر الكلي دليل على الخلط الذي يصفه rev-08.
create temporary table t31_manual as
  select * from fn_create_manual_task(
    '31000000-0000-0000-0000-000000000011',
    now(), now() + interval '8 hours'
  );

select is(
  (select slack_minutes from t31_manual),
  360,
  'slack المهمة اليدوية = النافذة − مدة التنفيذ (480 − 120) — شرط سقوط رسوم الاستعجال'
);
select is(
  (select price_base_halalas from t31_manual),
  8500,
  'سعر الأساس من مصدر التسعير (8500) لا رسوم الاستعجال (1500) ⟨rev-08⟩'
);
select is(
  (select price_urgent_fee_halalas from t31_manual),
  0,
  'لا رسوم استعجال على مهمة slack‑ها 360 دقيقة'
);
select is(
  (select price_total_halalas from t31_manual),
  8500,
  'السعر الكلي = الأساس + الحقيبة + الاستعجال = 8500 + 0 + 0'
);
select is(
  (select partner_share_pct from t31_manual),
  70,
  'نصيب الشريك مثبّت من مصدر التسعير (70٪) لا صفراً — وإلا عمل الشريك بلا مقابل'
);

-- ═══════════════════════════════════════════════════════════════════════
-- 3. ⟨rev-07⟩ الائتمان الجزئي يُنتج إشعاراً دائناً ويخفض المستحق
-- ═══════════════════════════════════════════════════════════════════════
-- المسار المختار: completed → disputed → verified. عمداً **لا** نمرّ بـ
-- verified قبل النزاع، لأن المسار verified → disputed → verified يُنتج سطر
-- فاتورة ثانياً ⟨bill-01⟩ — وهو خلل يملكه ملف 040 ووكيل آخر. هذا الملف يقيس
-- الائتمان الجزئي وحده، بلا تشويش من خلل غيره.
insert into turnover_tasks (
  id, property_id, kind, window_start, window_end, slack_minutes, status,
  partner_id, price_base_halalas, price_kit_halalas, price_urgent_fee_halalas,
  price_total_halalas, partner_share_pct
) values (
  '31000000-0000-0000-0000-000000000031', '31000000-0000-0000-0000-000000000011',
  'turnover', now(), now() + interval '4 hours', 120, 'completed',
  '31000000-0000-0000-0000-0000000000a1', 8500, 0, 0, 8500, 70
);

select fn_dispute_task('31000000-0000-0000-0000-000000000031', 'الوحدة غير نظيفة تماماً');

-- كل نداء رافض أدناه يعود بالمهمة إلى `disputed` (pgTAP يلفّ throws_* في
-- كتلة استثناء ⇒ نقطة حفظ ضمنية تُلغي أثر النداء الفاشل).
select throws_like(
  $$ select fn_resolve_dispute('31000000-0000-0000-0000-000000000031',
       'partial_credit', 'خصم جزئي', 0) $$,
  '%requires a positive p_credit_halalas%',
  'partial_credit بمبلغ صفر مرفوض — قرار خصم بلا خصم نجاح صامت'
);
select throws_like(
  $$ select fn_resolve_dispute('31000000-0000-0000-0000-000000000031',
       'approve', 'اعتماد كما هو', 500) $$,
  '%only meaningful for decision partial_credit%',
  'مبلغ خصم مع قرار approve مرفوض بدل أن يُبتلع بصمت'
);
select throws_like(
  $$ select fn_resolve_dispute('31000000-0000-0000-0000-000000000031',
       'partial_credit', 'خصم أكبر من الفاتورة', 9000) $$,
  '%exceeds the amount billed%',
  'خصم يتجاوز المبلغ المفوتر (8500) مرفوض — وإلا صار مجموع الفاتورة سالباً'
);

-- القرار الناجح: خصم 20.00 ر.س (2000 هللة) من مهمة بـ85.00 ر.س.
select fn_resolve_dispute(
  '31000000-0000-0000-0000-000000000031',
  'partial_credit',
  'خدش في الأريكة — خصم جزئي',
  2000
);

select is(
  (select status::text from turnover_tasks where id = '31000000-0000-0000-0000-000000000031'),
  'verified',
  'المهمة تنتهي verified بعد حسم النزاع'
);
select is(
  (select count(*)::int
     from price_adjustments pa
    where pa.invoice_id = (
      select il.invoice_id from invoice_lines il
       where il.task_id = '31000000-0000-0000-0000-000000000031' limit 1)),
  1,
  'إشعار دائن واحد أُنشئ في price_adjustments ⟨rev-07⟩'
);
select is(
  (select pa.amount_halalas
     from price_adjustments pa
    where pa.invoice_id = (
      select il.invoice_id from invoice_lines il
       where il.task_id = '31000000-0000-0000-0000-000000000031' limit 1)),
  -2000,
  'مبلغ الإشعار الدائن سالب (خصم للمضيف) بقيمة 2000 هللة'
);
select is(
  (select i.total_halalas from invoices i
    where i.id = (select il.invoice_id from invoice_lines il
                   where il.task_id = '31000000-0000-0000-0000-000000000031' limit 1)),
  6500,
  'المستحق على المضيف صار 6500 هللة (8500 − 2000) لا 8500 ⟨rev-07⟩'
);
select is(
  (select i.vat_amount_halalas from invoices i
    where i.id = (select il.invoice_id from invoice_lines il
                   where il.task_id = '31000000-0000-0000-0000-000000000031' limit 1)),
  848,
  'الضريبة مُستخرَجة من داخل المستحق الجديد: round(6500 × 15 ÷ 115) = 848'
);
select is(
  (select i.subtotal_halalas + i.vat_amount_halalas from invoices i
    where i.id = (select il.invoice_id from invoice_lines il
                   where il.task_id = '31000000-0000-0000-0000-000000000031' limit 1)),
  6500,
  'الضريبة تبقى شاملة داخل السعر بعد إعادة الاشتقاق: الصافي + الضريبة = المستحق'
);

select * from finish();
rollback;
