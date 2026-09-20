-- pgTAP: نزاهة الفوترة — `sql/040_triggers_inventory_and_billing.sql`
-- ⟨bill-01⟩ ⟨bill-02⟩ ⟨inv-01⟩ ⟨rev-06⟩ + حارس الضريبة الشاملة.
--
-- ما يُثبته هذا الملف، وما كان يفعله الكود قبله:
--
--   ⟨bill-01⟩ 🔴 المسار المدعوم `verified → disputed → verified` كان يُدخل
--             سطر فاتورة **ثانياً** لنفس المهمة، ويزيد مجاميع الفاتورة مرة
--             أخرى (`total := total + x`) ⇒ المضيف يُحاسَب مرتين على دوران
--             واحد. القسم 2 و3 أدناه يقيسان ذلك بالهللة: سطر واحد ومجموع
--             واحد بعد دورة النزاع كاملة.
--
--   ⟨bill-02⟩ 🟡 لا قيد فريد على (المؤسسة، الفترة) ⇒ اعتمادان متزامنان
--             يُنشئان فاتورتين. السباق نفسه لا يُعاد إنتاجه في جلسة واحدة،
--             فالمُختبَر هو **الحاجز** الذي يجعله مستحيلاً: القيد الفريد
--             موجود، وإدراج ثانٍ لنفس (المؤسسة، الفترة) يُرفض.
--
--   ⟨inv-01⟩  🟡 تنبيه نقص المخزون كان يُطلق عند كل إدخال ما دام الرصيد تحت
--             الحد، وكل مهمة مكتملة تُدخل صفّاً ⇒ إشعاران لكل مهمة. القسم 5
--             يثبت: تنبيه عند **العبور**، صمت عند البقاء تحته، وتنبيه جديد
--             عند عبور جديد بعد إعادة التخزين.
--
--   🛡️ الضريبة **سليمة اليوم** — والاختبار يحفظها لا يغيّرها: 85.00 ر.س =
--      73.91 صافياً + 11.09 ضريبة، والمجموع 8500 هللة بالضبط، و
--      7391 × 1.15 = 8500. أي تغيير لاحق يجعل الضريبة تُضاف فوق السعر بدل
--      أن تُستخرَج من داخله يكسر أربعة تأكيدات هنا.
--
-- ─── موجة W3-fix (مراجعة 2026-09-20) — القسم 7 ──────────────────────────
--
--   ⟨w3-01⟩ 🔴 `invoices_org_period_uq` كان **غير مشروط**، فإلغاء فاتورة
--           وإعادة إصدارها لنفس الفترة مستحيل بنيوياً إلى الأبد: الملغاة
--           تحتلّ المفتاح ولا تُحذف. القسم 7 يقيس المسار كاملاً — إلغاء، ثم
--           إصدار جديد لنفس الفترة **ينجح**، ثم اعتماد مهمة جديدة يقع على
--           المستند الجديد لا على أسبوع تالٍ.
--
--   ⟨w3-02⟩ 🔴 الحالات الستّ كانت تُعامَل ثنائياً (`draft` / «غير مسوّدة»)،
--           فتُخلط `void` بـ`paid` و`overdue` بـ`issued`. القسم 7 يمرّ على
--           الخمس الحاجزة واحدةً واحدةً ويؤكّد أن كلاً منها يمنع فاتورة
--           أخرى، بينما `void` وحدها لا تمنع — ستّ حالات، حكمان، لا حكم
--           ثنائي واحد.
--
--   ⟨w3-05⟩ اشتقاق المجاميع له مصدر واحد (`fn_rederive_invoice_totals`)،
--           وفي 020 نسخة مضمّنة منه داخل `fn_resolve_dispute`. القسم 7 يمرّ
--           بمسار `partial_credit` ويؤكّد أن المجاميع = المجموع المشتقّ من
--           الأسطر والتسويات بالهللة — فأي انحراف للنسخة المضمّنة يحمرّ هنا
--           عند أول انحراف لا بعد أول فاتورة خاطئة.
--
-- يتطلّب `000_helpers.sql` محمّلاً مسبقاً. يُشغَّل بدور `foumn_app`.
-- ⚠️ لا يُقرأ أي عمود سعر من `turnover_tasks` مباشرةً: دور التطبيق مسحوب منه
-- `select` على `price_*` (sql/011 القسم 6). كل قياس نقدي هنا من `invoices`
-- و`invoice_lines` — وهما المستند الذي يراه المضيف فعلاً على أي حال.
begin;
select plan(44);

select test_as_ops();

-- ═══════════════════════════════════════════════════════════════════════
-- 1. الحواجز البنيوية: القيدان الفريدان وتحصين search_path ⟨rev-06⟩
-- ═══════════════════════════════════════════════════════════════════════
select ok(
  exists (
    select 1
    from pg_index i
    join pg_class c on c.oid = i.indexrelid
    join pg_class t on t.oid = i.indrelid
    where c.relname = 'invoice_lines_task_uq'
      and t.relname = 'invoice_lines'
      and i.indisunique
      and pg_get_indexdef(i.indexrelid) like '%(task_id)%'
  ),
  '⟨bill-01⟩ قيد فريد على invoice_lines(task_id) — سطر فاتورة واحد لكل مهمة، مفروض بالقاعدة لا بانضباط الكود'
);

select ok(
  exists (
    select 1
    from pg_index i
    join pg_class c on c.oid = i.indexrelid
    join pg_class t on t.oid = i.indrelid
    where c.relname = 'invoices_org_period_uq'
      and t.relname = 'invoices'
      and i.indisunique
      and pg_get_indexdef(i.indexrelid) like '%(org_id, period_start, period_end)%'
  ),
  '⟨bill-02⟩ قيد فريد على invoices(org_id, period_start, period_end) — فاتورة فعّالة واحدة لكل مؤسسة لكل فترة (وكونه **جزئياً** يُقاس في القسم 7)'
);

-- الجرد يدويّ **مرة واحدة** هنا والفحص بعده آليّ — نفس عُرف 031: التأكيد
-- الأول يثبت أن الستّ موجودة وبصفة SECURITY DEFINER، وإلا مرّ التأكيدان
-- التاليان فراغياً (مجموعة فارغة تمرّ في is_empty دائماً).
-- ⚠️ عند إضافة دالة SECURITY DEFINER جديدة إلى 040: أضف اسمها هنا وارفع 6.
select is(
  (select count(*)::int
     from (values
       ('fn_task_kit_consumption'),
       ('fn_inventory_low_stock_check'),
       ('fn_rederive_invoice_totals'),
       ('fn_get_or_create_weekly_invoice'),
       ('fn_task_verified_invoice_line'),
       ('fn_task_status_notify')
     ) as f(proname)
     join pg_proc p on p.proname = f.proname
    where p.pronamespace = 'public'::regnamespace
      and p.prosecdef),
  6,
  'الدوال الستّ في 040 موجودة وبصفة SECURITY DEFINER — وإلا مرّ التأكيدان التاليان فراغياً'
);

select is_empty(
  $$
  with sd as (
    select f.proname as name, p.proconfig
      from (values
        ('fn_task_kit_consumption'),
        ('fn_inventory_low_stock_check'),
        ('fn_rederive_invoice_totals'),
        ('fn_get_or_create_weekly_invoice'),
        ('fn_task_verified_invoice_line'),
        ('fn_task_status_notify')
      ) as f(proname)
      join pg_proc p on p.proname = f.proname
     where p.pronamespace = 'public'::regnamespace
       and p.prosecdef
  ), parsed as (
    select sd.name,
           coalesce(string_to_array(replace(cfg.sp_text, ' ', ''), ','), '{}'::text[]) as parts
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
  '⟨rev-06⟩ كل دالة SECURITY DEFINER في 040 تذكر pg_temp صراحةً في search_path — بلا ذكره يُبحث المخطط المؤقّت أوّلاً فيُختطف اسم جدول'
);

select is_empty(
  $$
  with sd as (
    select f.proname as name, p.proconfig
      from (values
        ('fn_task_kit_consumption'),
        ('fn_inventory_low_stock_check'),
        ('fn_rederive_invoice_totals'),
        ('fn_get_or_create_weekly_invoice'),
        ('fn_task_verified_invoice_line'),
        ('fn_task_status_notify')
      ) as f(proname)
      join pg_proc p on p.proname = f.proname
     where p.pronamespace = 'public'::regnamespace
       and p.prosecdef
  ), parsed as (
    select sd.name,
           coalesce(string_to_array(replace(cfg.sp_text, ' ', ''), ','), '{}'::text[]) as parts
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
  '⟨rev-06⟩ pg_temp ليس أوّل عنصر في search_path لأي دالة في 040 — ذكره أوّلاً يعيد الثغرة نفسها بدل أن يسدّها'
);

-- ═══════════════════════════════════════════════════════════════════════
-- بذرة الاختبار
-- ═══════════════════════════════════════════════════════════════════════
insert into organizations (id, name)
  values ('42000000-0000-0000-0000-000000000001', 'Org W3 — نزاهة الفوترة');
insert into partners (id, type, name)
  values ('42000000-0000-0000-0000-0000000000a1', 'network', 'Partner W3');
insert into properties (id, org_id, label, unit_type, access_mode, primary_partner_id, checkout_time, checkin_time)
  values ('42000000-0000-0000-0000-000000000011', '42000000-0000-0000-0000-000000000001',
          'Prop W3', 'studio', 'lockbox', '42000000-0000-0000-0000-0000000000a1', '12:00:00', '16:00:00');

-- مهمة مكتملة بسعر **شامل الضريبة** = 8500 هللة (85.00 ر.س) — نفس مبلغ
-- الفاتورة رقم 1 على النسخة الحيّة، فالحارس الضريبي يقيس الرقم الحقيقي.
-- `default_kit_id` للوحدة فارغ و`kit_id` للمهمة فارغ عمداً: استهلاك الحقيبة
-- يُدخل صفّاً في inventory_ledger فيلوّث عدّ تنبيهات القسم 5.
insert into turnover_tasks (
  id, property_id, kind, window_start, window_end, slack_minutes, status,
  partner_id, price_base_halalas, price_kit_halalas, price_urgent_fee_halalas,
  price_total_halalas, partner_share_pct
) values (
  '42000000-0000-0000-0000-000000000021', '42000000-0000-0000-0000-000000000011',
  'turnover', now() - interval '4 hours', now() - interval '1 hour', 240, 'completed',
  '42000000-0000-0000-0000-0000000000a1', 6000, 2500, 0, 8500, 70
);

-- ═══════════════════════════════════════════════════════════════════════
-- 2. الاعتماد الأول: سطر واحد، وضريبة مستخرَجة من داخل السعر 🛡️
-- ═══════════════════════════════════════════════════════════════════════
do $$ begin perform fn_verify_task('42000000-0000-0000-0000-000000000021'); end $$;

select is(
  (select count(*)::int from invoice_lines where task_id = '42000000-0000-0000-0000-000000000021'),
  1,
  'الاعتماد الأول يُنتج سطر فاتورة واحداً للمهمة'
);

select is(
  (select count(*)::int from invoices where org_id = '42000000-0000-0000-0000-000000000001'),
  1,
  'الاعتماد الأول يُنشئ فاتورة أسبوعية واحدة للمؤسسة'
);

select is(
  (select total_halalas from invoices where org_id = '42000000-0000-0000-0000-000000000001' order by seq limit 1),
  8500,
  '🛡️ إجمالي الفاتورة 8500 هللة (85.00 ر.س) — شامل الضريبة، لا شيء يُضاف فوقه'
);

select is(
  (select vat_amount_halalas from invoices where org_id = '42000000-0000-0000-0000-000000000001' order by seq limit 1),
  1109,
  '🛡️ الضريبة 1109 هللة (11.09 ر.س) — مستخرَجة من داخل 8500 بنسبة 15 ÷ 115، لا مضافة فوقها'
);

select is(
  (select subtotal_halalas from invoices where org_id = '42000000-0000-0000-0000-000000000001' order by seq limit 1),
  7391,
  '🛡️ الصافي 7391 هللة (73.91 ر.س)'
);

select is(
  (select subtotal_halalas + vat_amount_halalas from invoices where org_id = '42000000-0000-0000-0000-000000000001' order by seq limit 1),
  (select total_halalas from invoices where org_id = '42000000-0000-0000-0000-000000000001' order by seq limit 1),
  '🛡️ 73.91 + 11.09 = 85.00 بالهللة بالضبط — الفاتورة تتصالح بلا كسر'
);

select is(
  (select round(subtotal_halalas * 1.15)::int from invoices where org_id = '42000000-0000-0000-0000-000000000001' order by seq limit 1),
  8500,
  '🛡️ 73.91 × 1.15 = 85.00 — الضريبة 15% فعلاً، لا نسبة أخرى تصادف أن تجمع'
);

-- ═══════════════════════════════════════════════════════════════════════
-- 3. ⟨bill-01⟩ verified → disputed → verified: سطر واحد ومجموع واحد
-- ═══════════════════════════════════════════════════════════════════════
-- هذا هو العيب الحرج بعينه: المسار مدعوم صراحةً في 020 (fn_dispute_task
-- تقبل `verified`، وfn_resolve_dispute تُعيد إلى `verified`)، وكان يُفوتر
-- الدوران مرتين ويضاعف مجاميع الفاتورة.
do $$ begin perform fn_dispute_task('42000000-0000-0000-0000-000000000021', 'اختبار: نزاع على دوران مُعتمَد'); end $$;
do $$ begin perform fn_resolve_dispute('42000000-0000-0000-0000-000000000021', 'approve', 'اختبار: قبول كما هو'); end $$;

select is(
  (select count(*)::int from invoice_lines where task_id = '42000000-0000-0000-0000-000000000021'),
  1,
  '⟨bill-01⟩ بعد verified → disputed → verified: سطر فاتورة **واحد** للمهمة، لا اثنان'
);

select is(
  (select total_halalas from invoices where org_id = '42000000-0000-0000-0000-000000000001' order by seq limit 1),
  8500,
  '⟨bill-01⟩ إجمالي الفاتورة بعد دورة النزاع كما كان: 8500 هللة — لا 17000، والمضيف لم يُحاسَب مرتين'
);

select is(
  (select vat_amount_halalas from invoices where org_id = '42000000-0000-0000-0000-000000000001' order by seq limit 1),
  1109,
  '⟨bill-01⟩ الضريبة بعد دورة النزاع كما كانت: 1109 هللة'
);

select is(
  (select subtotal_halalas from invoices where org_id = '42000000-0000-0000-0000-000000000001' order by seq limit 1),
  7391,
  '⟨bill-01⟩ الصافي بعد دورة النزاع كما كان: 7391 هللة'
);

select is(
  (select count(*)::int from invoices where org_id = '42000000-0000-0000-0000-000000000001'),
  1,
  '⟨bill-01⟩ دورة النزاع لا تُنشئ فاتورة ثانية'
);

-- ═══════════════════════════════════════════════════════════════════════
-- 4. ⟨bill-02⟩ دورانان في الأسبوع نفسه ⇒ فاتورة واحدة، ومجموع مشتقّ
-- ═══════════════════════════════════════════════════════════════════════
insert into turnover_tasks (
  id, property_id, kind, window_start, window_end, slack_minutes, status,
  partner_id, price_base_halalas, price_kit_halalas, price_urgent_fee_halalas,
  price_total_halalas, partner_share_pct
) values (
  '42000000-0000-0000-0000-000000000022', '42000000-0000-0000-0000-000000000011',
  'turnover', now() - interval '3 hours', now() - interval '30 minutes', 240, 'completed',
  '42000000-0000-0000-0000-0000000000a1', 5000, 0, 0, 5000, 70
);
do $$ begin perform fn_verify_task('42000000-0000-0000-0000-000000000022'); end $$;

select is(
  (select count(*)::int from invoices where org_id = '42000000-0000-0000-0000-000000000001'),
  1,
  '⟨bill-02⟩ دورانان في الأسبوع نفسه يقعان على فاتورة واحدة لا اثنتين'
);

select is(
  (select count(*)::int from invoice_lines
    where invoice_id in (select id from invoices where org_id = '42000000-0000-0000-0000-000000000001')),
  2,
  '⟨bill-01⟩ سطران على الفاتورة: واحد لكل دوران — لا ثالث من دورة النزاع'
);

select is(
  (select total_halalas from invoices where org_id = '42000000-0000-0000-0000-000000000001' order by seq limit 1),
  13500,
  '⟨bill-01⟩ الإجمالي مشتقّ من مجموع الأسطر: 8500 + 5000 = 13500 هللة'
);

select is(
  (select vat_amount_halalas from invoices where org_id = '42000000-0000-0000-0000-000000000001' order by seq limit 1),
  1761,
  '🛡️ ضريبة 13500 المستخرَجة من الداخل = 1761 هللة (13500 × 15 ÷ 115)'
);

select is(
  (select subtotal_halalas from invoices where org_id = '42000000-0000-0000-0000-000000000001' order by seq limit 1),
  11739,
  '🛡️ صافي 13500 = 11739 هللة، و11739 + 1761 = 13500 بالضبط'
);

-- ═══════════════════════════════════════════════════════════════════════
-- 5. ⟨inv-01⟩ تنبيه المخزون: عند العبور لا عند البقاء تحت الحد
-- ═══════════════════════════════════════════════════════════════════════
insert into kits (id, name, unit_type, price_halalas)
  values ('42000000-0000-0000-0000-0000000000c1', 'حقيبة اختبار W3', 'studio', 2500);

-- رصيد افتتاحي فوق الحد (7): لا تنبيه.
insert into inventory_ledger (partner_id, kit_id, delta, reason, note)
  values ('42000000-0000-0000-0000-0000000000a1', '42000000-0000-0000-0000-0000000000c1', 10, 'delivery', 'بذر: رصيد افتتاحي 10');

select is(
  (select count(*)::int from notifications
    where template = 'kit_low_stock' and "to" = 'partner:42000000-0000-0000-0000-0000000000a1'),
  0,
  '⟨inv-01⟩ رصيد فوق الحد ⇒ لا تنبيه أصلاً'
);

-- 10 ← 6: **عبور** الحد ⇒ تنبيه واحد.
insert into inventory_ledger (partner_id, kit_id, delta, reason, note)
  values ('42000000-0000-0000-0000-0000000000a1', '42000000-0000-0000-0000-0000000000c1', -4, 'adjustment', 'استهلاك يعبر الحد');

select is(
  (select count(*)::int from notifications
    where template = 'kit_low_stock' and "to" = 'partner:42000000-0000-0000-0000-0000000000a1'),
  1,
  '⟨inv-01⟩ عبور الحد نزولاً (10 ← 6) يُطلق تنبيهاً واحداً — التنبيه لم يُخنق، هو موجود'
);

-- 6 ← 5: **بقاء** تحت الحد ⇒ لا تنبيه جديد. هذا هو العيب بعينه: كل مهمة
-- مكتملة تُدخل صفّاً كهذا، فكان الشريك يتلقّى إشعارين عند كل مهمة.
insert into inventory_ledger (partner_id, kit_id, delta, reason, note)
  values ('42000000-0000-0000-0000-0000000000a1', '42000000-0000-0000-0000-0000000000c1', -1, 'adjustment', 'استهلاك تحت الحد');

select is(
  (select count(*)::int from notifications
    where template = 'kit_low_stock' and "to" = 'partner:42000000-0000-0000-0000-0000000000a1'),
  1,
  '⟨inv-01⟩ البقاء تحت الحد لا يُطلق تنبيهاً جديداً — تنبيه واحد لا اثنان'
);

-- إعادة تخزين فوق الحد ثم عبور جديد ⇒ تنبيه جديد. الكبح لا يجوز أن يتحوّل
-- إلى إسكات دائم: الحدث هو العبور، والعبور تكرّر فعلاً.
-- (تأريخ التنبيه القديم إلى ما قبل يومين يتجاوز الكبح الزمني إن وُجد.)
insert into inventory_ledger (partner_id, kit_id, delta, reason, note)
  values ('42000000-0000-0000-0000-0000000000a1', '42000000-0000-0000-0000-0000000000c1', 10, 'delivery', 'إعادة تخزين إلى 15');
update notifications set created_at = now() - interval '2 days' where template = 'kit_low_stock';
insert into inventory_ledger (partner_id, kit_id, delta, reason, note)
  values ('42000000-0000-0000-0000-0000000000a1', '42000000-0000-0000-0000-0000000000c1', -9, 'adjustment', 'استهلاك يعبر الحد ثانيةً');

select is(
  (select count(*)::int from notifications
    where template = 'kit_low_stock' and "to" = 'partner:42000000-0000-0000-0000-0000000000a1'),
  2,
  '⟨inv-01⟩ عبور جديد بعد إعادة التخزين يُطلق تنبيهاً جديداً — الكبح ليس إسكاتاً دائماً'
);

-- ═══════════════════════════════════════════════════════════════════════
-- 6. القيدان الفريدان مفروضان فعلاً (آخر القسم عمداً)
-- ═══════════════════════════════════════════════════════════════════════
-- ⚠️ الترتيب مقصود: إن غاب القيد نجح الإدراج المكرّر وبقي في المعاملة،
-- فلوث كل عدّ قبله. وضعهما أخيراً يجعل الفشل واحداً لا سلسلة أعراض.
select throws_like(
  $$
  insert into invoice_lines (invoice_id, task_id, description, quantity, unit_price_halalas, amount_halalas)
  select invoice_id, task_id, 'سطر مكرّر يدوياً', 1, amount_halalas, amount_halalas
  from invoice_lines where task_id = '42000000-0000-0000-0000-000000000021'
  $$,
  '%invoice_lines_task_uq%',
  '⟨bill-01⟩ سطر فاتورة ثانٍ لنفس المهمة مرفوض بالقيد الفريد — الحاجز في القاعدة لا في الكود'
);

select throws_like(
  $$
  insert into invoices (org_id, period_start, period_end, status)
  select org_id, period_start, period_end, 'draft'::invoice_status
  from invoices where org_id = '42000000-0000-0000-0000-000000000001'
  $$,
  '%invoices_org_period_uq%',
  '⟨bill-02⟩ فاتورة ثانية لنفس (المؤسسة، الفترة) مرفوضة بالقيد الفريد — اعتمادان متزامنان يلتقيان على فاتورة واحدة'
);

-- ═══════════════════════════════════════════════════════════════════════
-- 7. ⟨w3-01⟩ ⟨w3-02⟩ ⟨w3-05⟩ دورة حياة الفاتورة: الإلغاء وإعادة الإصدار
-- ═══════════════════════════════════════════════════════════════════════
-- القسم 6 أثبت أن القيد **يحجز**. هذا القسم يثبت أنه يحجز على من يجب فقط:
-- قيد غير مشروط يحجز إلى الأبد لمن لا مطالبة له، فيجعل مساراً تجارياً
-- مشروعاً تماماً — ألغِ الفاتورة وأصدر بديلاً لنفس الفترة — مستحيلاً بنيوياً.

-- ── 7-أ. شكل القيدين: جزئي حيث يجب، مطلق حيث يجب ───────────────────────
select ok(
  (select i.indpred is not null
     from pg_index i
     join pg_class c on c.oid = i.indexrelid
     join pg_class t on t.oid = i.indrelid
    where c.relname = 'invoices_org_period_uq' and t.relname = 'invoices'),
  '⟨w3-01⟩ invoices_org_period_uq قيد **جزئي** (indpred موجود) لا مطلق — القيد المطلق يجعل إعادة الإصدار بعد الإلغاء مستحيلة إلى الأبد'
);

select matches(
  (select pg_get_expr(i.indpred, i.indrelid)
     from pg_index i
     join pg_class c on c.oid = i.indexrelid
     join pg_class t on t.oid = i.indrelid
    where c.relname = 'invoices_org_period_uq' and t.relname = 'invoices'),
  'void',
  '⟨w3-01⟩ شرط القيد يستثني `void` تحديداً — لا أي حالة أخرى: المستند الملغى محفوظ للسجلّ لكنه غير فعّال، فلا يحجز الفترة'
);

select ok(
  (select i.indpred is null
     from pg_index i
     join pg_class c on c.oid = i.indexrelid
     join pg_class t on t.oid = i.indrelid
    where c.relname = 'invoice_lines_task_uq' and t.relname = 'invoice_lines'),
  '⟨bill-01⟩ invoice_lines_task_uq **غير مشروط** عمداً — «دوران واحد = محاسبة واحدة» حكم على المهمة لا على المستند، وإعادة الإصدار تنقل السطر القائم لا تُنشئ ثانياً'
);

-- ── 7-ب. الإلغاء ثم إعادة الإصدار لنفس الفترة ──────────────────────────
-- المستند الملغى **لا يُحذف**: تسلسله (seq) جزء من سجلّ الفوترة الضريبية
-- المتّصل، وحذفه يترك ثقباً. فهو يبقى، وتنتفي مطالبته وحدها.
update invoices set status = 'void'
where org_id = '42000000-0000-0000-0000-000000000001' and status = 'draft';

select lives_ok(
  $$
  insert into invoices (org_id, period_start, period_end, status)
  select org_id, period_start, period_end, 'draft'::invoice_status
  from invoices
  where org_id = '42000000-0000-0000-0000-000000000001' and status = 'void'
  order by seq limit 1
  $$,
  '⟨w3-01⟩ 🔴 بعد إلغاء فاتورة الفترة، إصدار فاتورة أخرى لنفس الفترة **ينجح** — هذا بالضبط ما كان القيد غير المشروط يمنعه إلى الأبد'
);

select is(
  (select count(*)::int from invoices
    where org_id = '42000000-0000-0000-0000-000000000001' and status = 'void'),
  1,
  '⟨w3-01⟩ المستند الملغى لم يُحذف ليُفسَح المكان — تسلسله جزء من سجلّ ZATCA المتّصل، والاستثناء من الفهرس لا الحذف هو الحلّ'
);

select is(
  (select total_halalas from invoices
    where org_id = '42000000-0000-0000-0000-000000000001' and status = 'void'),
  13500,
  '⟨w3-01⟩ مجاميع المستند الملغى لم تُمسّ (13500 هللة كما كانت) — الإلغاء ينفي المطالبة ولا يُعيد كتابة المستند بأثر رجعي'
);

-- ── 7-ج. المسار الحقيقي بعد إعادة الإصدار ──────────────────────────────
-- ليس الإدراج اليدوي وحده: اعتماد مهمة جديدة يمرّ بـ
-- fn_get_or_create_weekly_invoice، وهي التي كانت ستلتقط المستند **الملغى**
-- وتقرأ حالته «ليست مسوّدة» فتقفز إلى الأسبوع التالي تاركةً البديل وراءها.
insert into turnover_tasks (
  id, property_id, kind, window_start, window_end, slack_minutes, status,
  partner_id, price_base_halalas, price_kit_halalas, price_urgent_fee_halalas,
  price_total_halalas, partner_share_pct
) values (
  '42000000-0000-0000-0000-000000000023', '42000000-0000-0000-0000-000000000011',
  'turnover', now() - interval '2 hours', now() - interval '15 minutes', 240, 'completed',
  '42000000-0000-0000-0000-0000000000a1', 3000, 0, 0, 3000, 70
);
do $$ begin perform fn_verify_task('42000000-0000-0000-0000-000000000023'); end $$;

select is(
  (select count(*)::int from invoices
    where org_id = '42000000-0000-0000-0000-000000000001' and status <> 'void'),
  1,
  '⟨w3-01⟩ الاعتماد بعد إعادة الإصدار يقع على المستند الجديد لنفس الأسبوع — لا يقفز إلى أسبوع تالٍ ولا يُنشئ مستنداً ثالثاً'
);

select is(
  (select total_halalas from invoices
    where org_id = '42000000-0000-0000-0000-000000000001' and status <> 'void'),
  3000,
  '⟨w3-01⟩ إجمالي المستند الجديد 3000 هللة — مشتقّ من سطره وحده، لا يرث مجاميع الملغى'
);

select is(
  (select vat_amount_halalas from invoices
    where org_id = '42000000-0000-0000-0000-000000000001' and status <> 'void'),
  391,
  '🛡️ ضريبة 3000 المستخرَجة من الداخل = 391 هللة (3000 × 15 ÷ 115) — لا مضافة فوقها'
);

select is(
  (select subtotal_halalas + vat_amount_halalas from invoices
    where org_id = '42000000-0000-0000-0000-000000000001' and status <> 'void'),
  3000,
  '🛡️ 26.09 + 3.91 = 30.00 بالهللة بالضبط — المستند المُعاد إصداره يتصالح بلا كسر'
);

-- ── 7-د. ⟨w3-05⟩ حارس المصدر الوحيد لاشتقاق المجاميع ───────────────────
-- `fn_resolve_dispute` (sql/020) تحمل نسخة **مضمّنة** من صيغة الاشتقاق التي
-- تعيش في `fn_rederive_invoice_totals` (sql/040). التوحيد يقتضي أن تنادي
-- الأولى الثانية، و020 خارج ملفات هذه الموجة — فالانحراف محروس سلوكياً هنا:
-- المجاميع بعد الخصم الجزئي يجب أن تساوي **المجموع المشتقّ** من الأسطر
-- والتسويات بالهللة. أي تقريب مختلف، أو زيادة تراكمية، أو نسبة ضريبة أخرى
-- في إحدى النسختين يحمرّ هذا التأكيد.
do $$ begin perform fn_dispute_task('42000000-0000-0000-0000-000000000023', 'اختبار: نزاع بعد إعادة الإصدار'); end $$;
do $$ begin perform fn_resolve_dispute('42000000-0000-0000-0000-000000000023', 'partial_credit', 'اختبار: خصم جزئي 10.00 ر.س', 1000); end $$;

select is(
  (select total_halalas from invoices
    where org_id = '42000000-0000-0000-0000-000000000001' and status <> 'void'),
  2000,
  '⟨w3-05⟩ بعد خصم جزئي 1000 هللة: الإجمالي 2000 (3000 − 1000) — اشتقاقاً من الأسطر والتسويات لا إنقاصاً تراكمياً'
);

select is(
  (select i.total_halalas from invoices i
    where i.org_id = '42000000-0000-0000-0000-000000000001' and i.status <> 'void'),
  (select coalesce(sum(s.amount_halalas), 0)::int
     from (
       select amount_halalas from invoice_lines
        where invoice_id = (select id from invoices
                             where org_id = '42000000-0000-0000-0000-000000000001' and status <> 'void')
       union all
       select amount_halalas from price_adjustments
        where invoice_id = (select id from invoices
                             where org_id = '42000000-0000-0000-0000-000000000001' and status <> 'void')
     ) s),
  '⟨w3-05⟩ مجاميع الفاتورة = المجموع المشتقّ من أسطرها وتسوياتها بالهللة — حارس ضدّ انحراف النسخة المضمّنة في 020 عن fn_rederive_invoice_totals'
);

select is(
  (select vat_amount_halalas from invoices
    where org_id = '42000000-0000-0000-0000-000000000001' and status <> 'void'),
  261,
  '🛡️ ضريبة 2000 المستخرَجة من الداخل = 261 هللة (2000 × 15 ÷ 115) — الإشعار الدائن لا يكسر شمول الضريبة'
);

select is(
  (select subtotal_halalas + vat_amount_halalas from invoices
    where org_id = '42000000-0000-0000-0000-000000000001' and status <> 'void'),
  2000,
  '🛡️ 17.39 + 2.61 = 20.00 بالهللة بالضبط بعد الخصم الجزئي'
);

-- ── 7-هـ. ⟨w3-02⟩ الحالات الستّ لا تُعامَل ثنائياً ──────────────────────
-- خمس حالات تحجز الفترة (`draft` وعاء مفتوح، و`issued`/`partially_paid`/
-- `paid`/`overdue` مستندات حيّة — السداد يصف التسوية لا الوجود)، وواحدة لا
-- تحجز (`void`، أُثبتت في 7-ب أعلاه). ستّ حالات، حكمان — لا «مسوّدة / غير
-- مسوّدة».
--
-- كل محاولة داخل كتلة `begin ... exception` لها نقطة حفظ ضمنية: التعارض
-- يُلتقَط، والنجاح غير المتوقّع يُرفَع فيُسقط الصفّ المُدرَج معه — فلا تلوّث
-- محاولةٌ ما بعدها مهما كانت النتيجة.
do $$
declare
  v_status text;
  v_blocked integer := 0;
  v_org uuid := '42000000-0000-0000-0000-000000000001';
  v_id uuid;
  v_ps date;
  v_pe date;
begin
  select id, period_start, period_end into v_id, v_ps, v_pe
  from invoices where org_id = v_org and status <> 'void' order by seq limit 1;

  foreach v_status in array array['draft', 'issued', 'partially_paid', 'paid', 'overdue'] loop
    update invoices set status = v_status::invoice_status where id = v_id;
    begin
      insert into invoices (org_id, period_start, period_end, status)
      values (v_org, v_ps, v_pe, 'draft');
      raise exception using errcode = 'P0001', message = 'foumn_not_blocked:' || v_status;
    exception
      when unique_violation then
        v_blocked := v_blocked + 1;
      when others then
        if sqlerrm like 'foumn_not_blocked:%' then
          null;
        else
          raise;
        end if;
    end;
  end loop;

  perform set_config('foumn.w3_blocking_statuses', v_blocked::text, true);
end
$$;

select is(
  current_setting('foumn.w3_blocking_statuses', true)::int,
  5,
  '⟨w3-02⟩ الحالات الخمس draft/issued/partially_paid/paid/overdue **كلها** تحجز الفترة، و`void` وحدها لا تحجزها (7-ب) — ستّ حالات محسومة واحدةً واحدةً، لا قسمة ثنائية'
);

select throws_like(
  $$
  insert into invoices (org_id, period_start, period_end, status)
  select org_id, period_start, period_end, 'draft'::invoice_status
  from invoices where org_id = '42000000-0000-0000-0000-000000000001' and status <> 'void'
  $$,
  '%invoices_org_period_uq%',
  '⟨w3-01⟩ القيد الجزئي ما زال يحجز بعد إعادة الإصدار — استثناء `void` وسّع الباب للمشروع وحده، ولم يفتحه للفوترة المزدوجة'
);

select * from finish();
rollback;
