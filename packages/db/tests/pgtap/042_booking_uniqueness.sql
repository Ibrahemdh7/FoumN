-- 042_booking_uniqueness.sql
-- pgTAP: ⟨task-01⟩ «مهمة حيّة واحدة لكل حجز» — القسم 5 من tasks.md.
--
-- ما يحرسه هذا الملف: `turnover_tasks_booking_unique_live_idx` كان فهرساً
-- **غير فريد** رغم كلمة `unique` في اسمه، بينما `fn_recompute_task_for_booking`
-- في sql/030 يستند إليه كضمان. وفحص تلك الدالة —
--   select ... where booking_id = $1 and status <> 'cancelled' limit 1
-- — قراءة بلا قفل تسبق الإدراج، فمزامنتا تقويم متزامنتان لنفس الحجز تريان
-- كلتاهما «لا مهمة بعد» وتُدرجان. الاسم لا يسلسل شيئاً؛ القيد الفريد وحده
-- يفعل. ولهذا فالتأكيد 2 يسأل `pg_index.indisunique` لا اسم الفهرس: اسم يدّعي
-- الفرادة هو بالضبط ما أنتج هذا الخلل.
--
-- ⚠️ التزامن الحقيقي (جلستان متوازيتان) غير قابل للتمثيل داخل pgTAP: الحزمة
-- كلها معاملة واحدة تُلغى في النهاية. فالمُثبَت هنا هو **الآلية** التي تجعل
-- التزامن آمناً — فرادة الفهرس (التأكيد 2)، ورفض الإدراج الثاني بـ23505
-- (التأكيد 5)، و**تعامل الدالة مع ذلك الرفض** بدل الانفجار به (التأكيد 13)
-- — لا تشغيل جلستين.
--
-- ⟨task-01⟩ النصف الثاني من الآلية: الفهرس وحده كان يجعل المزامنة الثانية
-- تفشل بخطأ قيد (23505) فيُجهض مُشغّل `bookings` وتسقط مزامنة التقويم كلّها
-- بسبب حجز واحد سبقها إليه غيرها بأجزاء من الثانية. الإدراج في
-- `fn_recompute_task_for_booking` صار `on conflict do nothing` ثم `select`
-- — وهو ما يقيسه التأكيد 13 على نصّ الدالة (السلوك نفسه يحتاج جلستين).
--
-- البيانات: الأقسام 1–9 تُبنى من حجوزات `block_pending` عمداً، فلا يُطلق
-- محرّك الدوران ولا يمرّ الاختبار بالمُسعِّر. القسم 10 وحده يحتاج المحرّك
-- (سلوك `parent_task_id is null` لا يظهر إلا من داخله) فيمرّ بحجز `confirmed`
-- ويثبّت صفّ تسعيره محليّاً بدل الاتّكال على بيانات النسخة.
-- المهام تُدرج مباشرةً بدور `ops` (سياسة turnover_tasks_ops_all في 010).
--
-- يتطلّب 000_helpers.sql محمّلاً مسبقاً. يُشغَّل بدور `foumn_app`.
begin;
select plan(13);

select test_as_ops();

-- ── 1. سلامة الترحيل: الفهرس الفريد يفشل عند إنشائه إن حمل حجزٌ مهمتين ──
-- الجدول يحمل بيانات حيّة (11 مهمة وقت كتابة هذا الملف). هذا التأكيد هو فحص
-- ما قبل الترحيل مثبَّتاً في الحزمة: إن سقط، فالقيد لا يمكن إنشاؤه قبل تنظيف
-- الصفوف المخالفة — وهي الحالة التي وُجد القيد أصلاً ليمنع تكرارها.
-- يسبق كل إدراج تجهيزي عمداً: بعده تصير النتيجة عن بيانات الاختبار لا عن
-- بيانات النسخة.
select ok(
  not exists (
    select 1
    from turnover_tasks
    where booking_id is not null
      and parent_task_id is null
      and status <> 'cancelled'
    group by booking_id
    having count(*) > 1
  ),
  'لا حجز يحمل مهمتين جذريتين حيّتين في البيانات القائمة — الفهرس الفريد قابل للإنشاء كما هي'
);

-- ── 2. الفهرس فريد **فعلاً** (الكتالوج لا الاسم) ────────────────────────
-- غياب الفهرس يجعل الاستعلام الفرعي NULL، و`is(NULL, true)` يسقط — وهو
-- بالضبط السلوك المطلوب قبل التطبيق (TDD): يفشل لأن القيد غير موجود.
select is(
  (select i.indisunique
     from pg_index i
     join pg_class c on c.oid = i.indexrelid
     join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'turnover_tasks_booking_live_uq'),
  true,
  'turnover_tasks_booking_live_uq موجود و pg_index.indisunique = true — فرادة مُثبَتة من الكتالوج لا مُستنتَجة من الاسم'
);

-- ── 3. مفتاحه عمود واحد هو booking_id ───────────────────────────────────
select is(
  (select a.attname::text
     from pg_index i
     join pg_class c on c.oid = i.indexrelid
     join pg_namespace n on n.oid = c.relnamespace
     join pg_attribute a on a.attrelid = i.indrelid and a.attnum = i.indkey[0]
    where n.nspname = 'public'
      and c.relname = 'turnover_tasks_booking_live_uq'
      and i.indnkeyatts = 1),
  'booking_id',
  'مفتاح الفهرس عمود واحد هو booking_id — لا مفتاح مركّب يُفلِت التكرار'
);

-- ── 4. الفهرس القديم المضلِّل أُسقط ─────────────────────────────────────
-- بقاؤه إلى جانب الجديد يعيد نصب الفخّ نفسه: اسم يحمل `unique` وهو ليس كذلك.
-- ⚠️ إن أُنشئ القيد يدوياً بدل `npm run db:push` فأضف صراحةً:
--     drop index if exists turnover_tasks_booking_unique_live_idx;
select ok(
  not exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'turnover_tasks_booking_unique_live_idx'
  ),
  'الفهرس القديم turnover_tasks_booking_unique_live_idx (فريد بالاسم فقط) لم يعد موجوداً'
);

-- ── التجهيز ─────────────────────────────────────────────────────────────
insert into organizations (id, name) values ('60000000-0000-0000-0000-000000000001', 'Org U');
insert into partners (id, type, name) values ('60000000-0000-0000-0000-0000000000a1', 'network', 'Partner U');
insert into properties (id, org_id, label, unit_type, access_mode, primary_partner_id, checkout_time, checkin_time) values
  ('60000000-0000-0000-0000-000000000011', '60000000-0000-0000-0000-000000000001', 'Prop U1', 'studio', 'lockbox', '60000000-0000-0000-0000-0000000000a1', '12:00:00', '16:00:00');

-- حجوزات `block_pending`: fn_recompute_task_for_booking تعود فوراً عند حالة
-- غير `confirmed` ولا مهمة قائمة، فلا تُنشأ مهمة تلقائية ولا يُستدعى المُسعِّر.
insert into bookings (id, property_id, checkin_date, checkout_date, status) values
  ('60000000-0000-0000-0000-0000000000b1', '60000000-0000-0000-0000-000000000011', current_date,     current_date + 2,  'block_pending'),
  ('60000000-0000-0000-0000-0000000000b2', '60000000-0000-0000-0000-000000000011', current_date + 4, current_date + 6,  'block_pending'),
  ('60000000-0000-0000-0000-0000000000b3', '60000000-0000-0000-0000-000000000011', current_date + 8, current_date + 10, 'block_pending');

-- المحرّك ضبط app.fn_write='on' أثناء مروره (set_config محلي بالمعاملة، فيبقى
-- إلى نهايتها). يُعاد إلى 'off' حتى لا يُخفي هذا الملف حارس الأعمدة في 010 عن
-- أي تأكيد لاحق.
select set_config('app.fn_write', 'off', true);

-- النوافذ محسوبة بـAsia/Riyadh (لا now() الخام): 12:00 ← 16:00 بتوقيت الرياض،
-- أربع ساعات، فـslack = 240 − 120 = 120 وهو ما تعطيه
-- fn_expected_execution_minutes('turnover').
insert into turnover_tasks (id, booking_id, property_id, kind, window_start, window_end, slack_minutes, status) values
  ('60000000-0000-0000-0000-0000000000c1', '60000000-0000-0000-0000-0000000000b1', '60000000-0000-0000-0000-000000000011', 'turnover',
   ((current_date + 1)::timestamp + time '12:00:00') at time zone 'Asia/Riyadh',
   ((current_date + 1)::timestamp + time '16:00:00') at time zone 'Asia/Riyadh', 120, 'scheduled'),
  ('60000000-0000-0000-0000-0000000000c2', '60000000-0000-0000-0000-0000000000b2', '60000000-0000-0000-0000-000000000011', 'turnover',
   ((current_date + 5)::timestamp + time '12:00:00') at time zone 'Asia/Riyadh',
   ((current_date + 5)::timestamp + time '16:00:00') at time zone 'Asia/Riyadh', 120, 'scheduled'),
  ('60000000-0000-0000-0000-0000000000c3', '60000000-0000-0000-0000-0000000000b3', '60000000-0000-0000-0000-000000000011', 'turnover',
   ((current_date + 9)::timestamp + time '12:00:00') at time zone 'Asia/Riyadh',
   ((current_date + 9)::timestamp + time '16:00:00') at time zone 'Asia/Riyadh', 120, 'scheduled');

-- ── 5. مزامنة ثانية لنفس الحجز ⇒ ترفضها القاعدة ─────────────────────────
-- `id` متروك لـdefaultRandom، فلا تعارض ممكن على المفتاح الأساسي: 23505 هنا
-- لا يمكن أن يأتي إلا من الفهرس الفريد على booking_id.
-- قبل التطبيق: الإدراج **ينجح** فيسقط هذا التأكيد — الفشل المقصود في TDD.
select throws_ok(
  $$ insert into turnover_tasks (booking_id, property_id, kind, window_start, window_end, slack_minutes, status)
     values (
       '60000000-0000-0000-0000-0000000000b1',
       '60000000-0000-0000-0000-000000000011',
       'turnover',
       ((current_date + 1)::timestamp + time '12:00:00') at time zone 'Asia/Riyadh',
       ((current_date + 1)::timestamp + time '16:00:00') at time zone 'Asia/Riyadh',
       120,
       'scheduled'
     ) $$,
  '23505'::char(5),
  null::text,
  'مهمة جذرية ثانية حيّة لنفس الحجز تُرفض بانتهاك فرادة (23505) — المزامنتان المتزامنتان تُنتجان مهمة واحدة'
);

-- ── 6. مسار إعادة التنظيف لا ينكسر ──────────────────────────────────────
-- fn_resolve_dispute (sql/020، فرع 'reclean') تُدرج ابناً يحمل **booking_id
-- الأب نفسه** بينما الأب حيّ (تضعه على `verified` قبلها مباشرةً). وهذا ما
-- تنصّ عليه المواصفة: «مهمة من نوع reclean تُنشأ كابن للمهمة المتنازَع عليها
-- (parent_task_id مضبوط)» — specs/turnover-generation/spec.md.
-- فشرط `where status not in ('cancelled')` وحده (كما في design.md) كان
-- سيرفض هذا الإدراج. الأب يبقى هنا `scheduled` لا `verified` عمداً: الضغط على
-- الفرادة واحد (كلاهما حيّ)، وتجنّبنا إطلاق trg_turnover_tasks_verified_invoice
-- الذي يفتح فاتورة لا شأن لها بهذا الملف.
select lives_ok(
  $$ insert into turnover_tasks (booking_id, property_id, kind, parent_task_id, window_start, window_end, slack_minutes, status)
     values (
       '60000000-0000-0000-0000-0000000000b2',
       '60000000-0000-0000-0000-000000000011',
       'reclean',
       '60000000-0000-0000-0000-0000000000c2',
       ((current_date + 5)::timestamp + time '12:00:00') at time zone 'Asia/Riyadh',
       ((current_date + 5)::timestamp + time '16:00:00') at time zone 'Asia/Riyadh',
       120,
       'scheduled'
     ) $$,
  'إعادة تنظيف (parent_task_id مضبوط) لنفس الحجز تبقى مسموحة رغم بقاء مهمة الأب حيّة — الفرادة على المهام الجذرية لا على كل مهام الحجز'
);

-- ── 7. المسار المشروع: مهمة جديدة بعد الإلغاء ───────────────────────────
update turnover_tasks set status = 'cancelled' where id = '60000000-0000-0000-0000-0000000000c3';

select lives_ok(
  $$ insert into turnover_tasks (booking_id, property_id, kind, window_start, window_end, slack_minutes, status)
     values (
       '60000000-0000-0000-0000-0000000000b3',
       '60000000-0000-0000-0000-000000000011',
       'turnover',
       ((current_date + 9)::timestamp + time '12:00:00') at time zone 'Asia/Riyadh',
       ((current_date + 9)::timestamp + time '16:00:00') at time zone 'Asia/Riyadh',
       120,
       'scheduled'
     ) $$,
  'بعد إلغاء مهمة الحجز، إنشاء مهمة جديدة له ينجح — الشرط الجزئي لا يحبس الحجز إلى الأبد'
);

-- ── 8. وبعدها مهمة جذرية حيّة **واحدة** لا اثنتان ───────────────────────
select is(
  (select count(*)
     from turnover_tasks
    where booking_id = '60000000-0000-0000-0000-0000000000b3'
      and parent_task_id is null
      and status <> 'cancelled')::int,
  1,
  'الحجز الملغى ثم المُعاد يحمل مهمة جذرية حيّة واحدة (والملغاة باقية في السجل)'
);

-- ── 9. المهام اليدوية بلا حجز لا يطويها الشرط ───────────────────────────
-- booking_id فارغ في كل مهمة `manual` (fn_create_manual_task في sql/020 لا
-- تمرّره أصلاً). لو صيغ الشرط على قيمة بديلة عن NULL لانهارت كل المهام
-- اليدوية في مفتاح واحد ولما أمكن إنشاء أكثر من واحدة على الإطلاق.
select lives_ok(
  $$ insert into turnover_tasks (property_id, kind, window_start, window_end, slack_minutes, status)
     values
       ('60000000-0000-0000-0000-000000000011', 'manual',
        ((current_date + 20)::timestamp + time '12:00:00') at time zone 'Asia/Riyadh',
        ((current_date + 20)::timestamp + time '16:00:00') at time zone 'Asia/Riyadh', 120, 'scheduled'),
       ('60000000-0000-0000-0000-000000000011', 'manual',
        ((current_date + 21)::timestamp + time '12:00:00') at time zone 'Asia/Riyadh',
        ((current_date + 21)::timestamp + time '16:00:00') at time zone 'Asia/Riyadh', 120, 'scheduled') $$,
  'مهمتان يدويتان بلا حجز (booking_id فارغ) تتعايشان — الشرط لا يجمع القيم الفارغة في مفتاح واحد'
);

-- ── 10. ابن إعادة التنظيف ليس «مهمة الحجز القائمة» ⟨task-01⟩ ────────────
-- `fn_recompute_task_for_booking` (sql/030) كانت تفحص الوجود بـ
--     where booking_id = $1 and status <> 'cancelled'
-- بلا `parent_task_id is null`. وابن إعادة التنظيف يحمل **booking_id الأب
-- نفسه** (fn_resolve_dispute، فرع 'reclean')، فكان يُقرأ كمهمة الحجز
-- القائمة. أثران، كلاهما صامت:
--   • حجز أُلغيت مهمته الجذرية ثم أُعيدت مزامنته لا تُنشأ له مهمة جديدة —
--     الابن يحجبها، فيخرج الحجز من المزامنة بلا دوران،
--   • ونافذة ابن إعادة التنظيف تُعاد كتابتها بنافذة الحجز، فيُنقل موعد عمل
--     متّفق عليه مع الشريك من تحت يده.
-- الشرط الآن مطابق حرفاً بحرف لشرط الفهرس الفريد أعلاه — وتطابقهما هو ما
-- يجعل `on conflict` في الدالة يلتقط ما تفوته القراءة، ولا شيء غيره.
--
-- صفّ تسعير محليّ: أحدث `valid_from` يفوز في `fn_price_turnover_task`، فلا
-- يتعلّق هذا القسم بما تحمله النسخة من أسعار.
insert into price_book (unit_type, payg_price_halalas, kit_price_halalas, urgent_fee_halalas)
  values ('studio', 7000, 0, 3000);

-- حجز مؤكّد ⇒ المحرّك يُنشئ مهمته الجذرية (المسار الحقيقي، لا إدراج يدوي).
insert into bookings (id, property_id, checkin_date, checkout_date, status) values
  ('60000000-0000-0000-0000-0000000000b4', '60000000-0000-0000-0000-000000000011',
   current_date + 30, current_date + 32, 'confirmed');

-- إلغاء تشغيلي للمهمة الجذرية، ثم ابن إعادة تنظيف **حيّ** على الحجز نفسه
-- بنافذة مميّزة (بعد 40 يوماً) — الرقم غريب عن أي نافذة يحسبها المحرّك، فأي
-- مساس به ينكشف رقمياً.
update turnover_tasks set status = 'cancelled'
 where booking_id = '60000000-0000-0000-0000-0000000000b4'
   and parent_task_id is null;

insert into turnover_tasks (id, booking_id, property_id, kind, parent_task_id,
                            window_start, window_end, slack_minutes, status)
select '60000000-0000-0000-0000-0000000000c4', tt.booking_id, tt.property_id, 'reclean', tt.id,
       ((current_date + 40)::timestamp + time '12:00:00') at time zone 'Asia/Riyadh',
       ((current_date + 40)::timestamp + time '16:00:00') at time zone 'Asia/Riyadh',
       120, 'scheduled'
  from turnover_tasks tt
 where tt.booking_id = '60000000-0000-0000-0000-0000000000b4'
   and tt.parent_task_id is null;

-- إعادة مزامنة الحجز بلا تغيير حقيقي — نفس ما يفعله سحب iCal التالي.
update bookings set status = 'confirmed'
 where id = '60000000-0000-0000-0000-0000000000b4';

select is(
  (select count(*)
     from turnover_tasks
    where booking_id = '60000000-0000-0000-0000-0000000000b4'
      and parent_task_id is null
      and status <> 'cancelled')::int,
  1,
  'بعد إلغاء المهمة الجذرية، إعادة المزامنة تُنشئ مهمة جذرية جديدة — ابن إعادة التنظيف لا يُحسب «مهمة قائمة» فيحجبها ⟨task-01⟩'
);
select is(
  (select window_start from turnover_tasks where id = '60000000-0000-0000-0000-0000000000c4'),
  ((current_date + 40)::timestamp + time '12:00:00') at time zone 'Asia/Riyadh',
  'ونافذة ابن إعادة التنظيف لم تُمَسّ — المحرّك لم يُعِد كتابتها بنافذة الحجز'
);
select is(
  (select count(*) from turnover_tasks
    where booking_id = '60000000-0000-0000-0000-0000000000b4')::int,
  3,
  'ثلاث مهام على الحجز: جذرية ملغاة + ابن إعادة تنظيف حيّ + جذرية جديدة حيّة — لا صفّ ضائع ولا صفّ مكرّر'
);

-- ── 11. الدالة **تتعامل** مع انتهاك الفرادة ولا تنفجر به ⟨task-01⟩ ──────
-- السلوك نفسه يحتاج جلستين متوازيتين (مستحيل داخل هذه المعاملة)، فيُقاس على
-- نصّ الدالة: قراءة بلا قفل + إدراج بلا `on conflict` = المزامنة الثانية
-- تُجهض بـ23505 بدل أن تلتقط الصفّ الفائز. التأكيد 5 أعلاه يثبت أن القاعدة
-- ترفض الثاني؛ هذا يثبت أن الدالة تتوقّع ذلك الرفض.
select ok(
  pg_get_functiondef('fn_recompute_task_for_booking(uuid)'::regprocedure) ~* 'on\s+conflict',
  'fn_recompute_task_for_booking تُدرج بـon conflict — الخاسر في السباق يلتقط الصفّ الفائز بدل أن يُجهض مزامنة التقويم كلّها ⟨task-01⟩'
);

select * from finish();
rollback;
