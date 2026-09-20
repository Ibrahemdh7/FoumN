-- pgTAP: ثغرات السياسات — القسم 2 من openspec/changes/0003-runtime-integrity.
--
-- كل نتيجة هنا لها **تأكيدان**: سلبي (المحاولة الممنوعة تفشل أو لا تُغيّر شيئاً)
-- وموجب (المسار المشروع ما زال يعمل). التأكيد السلبي وحده لا يكفي: سياسة تمنع
-- كل شيء تمرّ كل تأكيدات المنع وتُعمي النظام — وهو عطل لا إصلاح.
--
--   ⟨ptn-07⟩ الشريك لا يرفع درجة موثوقيته ولا يعيد كتابة سجله التجاري
--   ⟨wrk-08⟩ العامل لا ينتقل إلى شركة أخرى بتعديل صفّه
--   ⟨rat-09⟩ المضيف لا ينسب تقييماً لشريك غير شريك المهمة
--   ⟨pht-06⟩ صور المهمة دليل: لا تعديل ولا حذف بعد `completed`
--   ⟨evt-05⟩ العامل لا يزوّر نوع الحدث ولا زمنه (وإلا فتح كود الباب بنفسه)
--   ⟨vw-10⟩ عرض مهام الشريك بصلاحيات المستدعي وبنافذة «اليوم/الغد» نفسها
--   ⟨rgr-11⟩ لا منح عامّ ولا امتيازات افتراضية تُعيد فتح ما ضيّقه 011
--
-- يتطلّب تحميل 000_helpers.sql مسبقاً بدور المالك. يُشغَّل بدور `foumn_app`
-- (المالك معفى من RLS ⇒ كل تأكيد هنا يمرّ فراغياً لو شُغّل به).
--
-- ⚠️ كل عدّ في هذا الملف **مقيَّد بصفوف التجهيز** (`where property_id in (...)`
-- أو بنطاق دور جديد) لا عدّ مطلق: الحزمة تُشغَّل على نسخة تحمل بيانات بذر
-- حقيقية، وأي `count(*)` مطلق يصير رهينة لعدد صفوف البذر.
begin;
select plan(41);

-- ── التجهيز (بدور العمليات) ──────────────────────────────────────────────
select test_as_ops();

insert into organizations (id, name) values
  ('70000000-0000-0000-0000-000000000001', 'Org S1'),
  ('70000000-0000-0000-0000-000000000002', 'Org S2');

-- الشريك P1 بدرجة 62.00 عمداً: سيناريو المواصفة «يرفع درجته من 62 إلى 100».
insert into partners (id, type, name, cr_number, score, phone) values
  ('70000000-0000-0000-0000-0000000000a1', 'network', 'شريك س1', 'CR-1010101010', 62.00, '+966500000701'),
  ('70000000-0000-0000-0000-0000000000a2', 'network', 'شريك س2', 'CR-2020202020', 88.00, '+966500000702');

insert into workers (id, partner_id, user_id, phone, lang, display_name) values
  ('70000000-0000-0000-0000-0000000000b1', '70000000-0000-0000-0000-0000000000a1', 'u-w1', '+966500000711', 'ar', 'عامل س1'),
  ('70000000-0000-0000-0000-0000000000b2', '70000000-0000-0000-0000-0000000000a2', 'u-w2', '+966500000712', 'ar', 'عامل س2');

insert into properties (id, org_id, label, unit_type, access_mode, primary_partner_id, access_secret_encrypted) values
  ('70000000-0000-0000-0000-000000000011', '70000000-0000-0000-0000-000000000001', 'شقة س1', 'studio', 'lockbox', '70000000-0000-0000-0000-0000000000a1', 'enc:secret-s1'),
  ('70000000-0000-0000-0000-000000000012', '70000000-0000-0000-0000-000000000002', 'شقة س2', '1br', 'lockbox', '70000000-0000-0000-0000-0000000000a2', 'enc:secret-s2');

-- T1: قيد التنفيذ اليوم  · T2: مكتملة اليوم بلا رفع معلّق · T3: بعد 9 أيام
insert into turnover_tasks
  (id, property_id, kind, window_start, window_end, slack_minutes, status,
   partner_id, assigned_worker_id, price_base_halalas, price_total_halalas, partner_share_pct, pending_upload)
values
  ('70000000-0000-0000-0000-000000000021', '70000000-0000-0000-0000-000000000011', 'turnover',
   now(), now() + interval '4 hours', 120, 'in_progress',
   '70000000-0000-0000-0000-0000000000a1', '70000000-0000-0000-0000-0000000000b1', 8500, 8500, 70, false),
  ('70000000-0000-0000-0000-000000000022', '70000000-0000-0000-0000-000000000011', 'turnover',
   now(), now() + interval '3 hours', 120, 'completed',
   '70000000-0000-0000-0000-0000000000a1', '70000000-0000-0000-0000-0000000000b1', 8500, 8500, 70, false),
  ('70000000-0000-0000-0000-000000000023', '70000000-0000-0000-0000-000000000011', 'turnover',
   now() + interval '9 days', now() + interval '9 days 4 hours', 120, 'accepted',
   '70000000-0000-0000-0000-0000000000a1', '70000000-0000-0000-0000-0000000000b1', 8500, 8500, 70, false),
  -- T4: في الطريق اليوم — المسار المشروع لحدث «وصلت» عبر fn_mark_arrived
  ('70000000-0000-0000-0000-000000000024', '70000000-0000-0000-0000-000000000011', 'turnover',
   now(), now() + interval '5 hours', 120, 'en_route',
   '70000000-0000-0000-0000-0000000000a1', '70000000-0000-0000-0000-0000000000b1', 8500, 8500, 70, false);

insert into task_photos (id, task_id, phase, room, storage_path) values
  ('70000000-0000-0000-0000-0000000000c1', '70000000-0000-0000-0000-000000000021', 'before', 'المطبخ', 'seed/t1-before.jpg'),
  ('70000000-0000-0000-0000-0000000000c2', '70000000-0000-0000-0000-000000000022', 'after', 'الصالة', 'seed/t2-after.jpg');

-- ══ ⟨ptn-07⟩ الشريك لا يعدّل درجته ولا نوعه ولا مؤسسته ولا سجله ══════════
select test_as('partner_admin', 'u-p1', '70000000-0000-0000-0000-0000000000a1');

-- سلبي: رفع الدرجة 62 ← 100 (ترتيب عروض التوزيع يستند إليها)
select throws_like(
  $$ update partners set score = 100 where id = '70000000-0000-0000-0000-0000000000a1' $$,
  '%score%',
  '⟨ptn-07⟩ الشريك لا يستطيع رفع درجة موثوقيته بنفسه'
);
select is(
  (select score from partners where id = '70000000-0000-0000-0000-0000000000a1')::text,
  '62.00',
  '⟨ptn-07⟩ الدرجة بقيت 62.00 بعد المحاولة المرفوضة'
);

-- سلبي: إعادة كتابة السجل التجاري (هوية الشركة في العقد)
select throws_like(
  $$ update partners set cr_number = 'CR-9999999999' where id = '70000000-0000-0000-0000-0000000000a1' $$,
  '%cr_number%',
  '⟨ptn-07⟩ الشريك لا يستطيع إعادة كتابة سجله التجاري'
);

-- موجب: تفاصيل التواصل والعرض تبقى قابلة للتحرير
select lives_ok(
  $$ update partners set name = 'شريك س1 المحدّث', phone = '+966500000799' where id = '70000000-0000-0000-0000-0000000000a1' $$,
  '⟨ptn-07⟩ الشريك ما زال يحدّث اسمه المعروض ورقم تواصله'
);
select is(
  (select phone from partners where id = '70000000-0000-0000-0000-0000000000a1'),
  '+966500000799',
  '⟨ptn-07⟩ التعديل المشروع نفذ فعلاً'
);
select is(
  (select score from partners where id = '70000000-0000-0000-0000-0000000000a1')::text,
  '62.00',
  '⟨ptn-07⟩ ولم تتغيّر معه أي قيمة يسندها النظام'
);

-- ══ ⟨wrk-08⟩ العامل لا ينتقل إلى مستأجر آخر ══════════════════════════════
select test_as('worker', 'u-w1', '70000000-0000-0000-0000-0000000000b1');

select throws_like(
  $$ update workers set partner_id = '70000000-0000-0000-0000-0000000000a2' where id = '70000000-0000-0000-0000-0000000000b1' $$,
  '%partner_id%',
  '⟨wrk-08⟩ العامل لا يستطيع نسب نفسه إلى شركة أخرى'
);
select is(
  (select partner_id from workers where id = '70000000-0000-0000-0000-0000000000b1')::text,
  '70000000-0000-0000-0000-0000000000a1',
  '⟨wrk-08⟩ العامل ما زال تابعاً لشركته الأصلية'
);
select throws_like(
  $$ update workers set active = 1, user_id = 'u-someone-else' where id = '70000000-0000-0000-0000-0000000000b1' $$,
  '%user_id%',
  '⟨wrk-08⟩ العامل لا يستطيع إعادة ربط صفّه بهوية مستخدم أخرى'
);

select lives_ok(
  $$ update workers set display_name = 'عامل س1 المحدّث', lang = 'ur' where id = '70000000-0000-0000-0000-0000000000b1' $$,
  '⟨wrk-08⟩ العامل ما زال يحدّث اسمه المعروض ولغته'
);
select is(
  (select display_name from workers where id = '70000000-0000-0000-0000-0000000000b1'),
  'عامل س1 المحدّث',
  '⟨wrk-08⟩ التعديل المشروع نفذ فعلاً'
);

-- ══ ⟨rat-09⟩ التقييم يلتصق بشريك المهمة ═══════════════════════════════════
select test_as('host_owner', 'u-h1', '70000000-0000-0000-0000-000000000001');

select throws_like(
  $$ insert into ratings (task_id, partner_id, score, actor_id)
     values ('70000000-0000-0000-0000-000000000021', '70000000-0000-0000-0000-0000000000a2', 1, 'u-h1') $$,
  '%row-level security%',
  '⟨rat-09⟩ المضيف لا ينسب تقييماً منخفضاً لشريك لا علاقة له بالمهمة'
);
select lives_ok(
  $$ insert into ratings (task_id, partner_id, score, actor_id)
     values ('70000000-0000-0000-0000-000000000021', '70000000-0000-0000-0000-0000000000a1', 5, 'u-h1') $$,
  '⟨rat-09⟩ المضيف ما زال يقيّم شريك مهمته هو'
);
select is(
  (select count(*) from ratings where task_id = '70000000-0000-0000-0000-000000000021')::int,
  1,
  '⟨rat-09⟩ تقييم واحد فقط سُجّل: المرفوض لم يمرّ'
);

-- ══ ⟨pht-06⟩ الصور دليل: لا تعديل ولا حذف بعد الاكتمال ════════════════════
select test_as('worker', 'u-w1', '70000000-0000-0000-0000-0000000000b1');

-- سلبي: التعديل على صورة مهمة مكتملة لا يطابق أي سياسة ⇒ صفر صفوف، بلا خطأ
update task_photos set room = 'غرفة مزوّرة' where id = '70000000-0000-0000-0000-0000000000c2';
select is(
  (select room from task_photos where id = '70000000-0000-0000-0000-0000000000c2'),
  'الصالة',
  '⟨pht-06⟩ العامل لا يعدّل صورة مهمة بلغت completed'
);

delete from task_photos where id = '70000000-0000-0000-0000-0000000000c2';
select is(
  (select count(*) from task_photos where id = '70000000-0000-0000-0000-0000000000c2')::int,
  1,
  '⟨pht-06⟩ العامل لا يحذف صورة مهمة بلغت completed — الدليل باقٍ'
);

select throws_like(
  $$ insert into task_photos (task_id, phase, room, storage_path)
     values ('70000000-0000-0000-0000-000000000022', 'after', 'الصالة', 'late/t2-after.jpg') $$,
  '%row-level security%',
  '⟨pht-06⟩ العامل لا يضيف صورة إلى مهمة مكتملة بلا رفع معلّق'
);

-- موجب: المهمة قيد التنفيذ ما زالت تقبل الإضافة والتصحيح
select lives_ok(
  $$ insert into task_photos (task_id, phase, room, storage_path)
     values ('70000000-0000-0000-0000-000000000021', 'after', 'المطبخ', 'live/t1-after.jpg') $$,
  '⟨pht-06⟩ العامل ما زال يرفع صور مهمته قيد التنفيذ'
);
select is(
  (select count(*) from task_photos where task_id = '70000000-0000-0000-0000-000000000021')::int,
  2,
  '⟨pht-06⟩ الصورة الجديدة سُجّلت فعلاً'
);
update task_photos set room = 'المطبخ الرئيسي' where id = '70000000-0000-0000-0000-0000000000c1';
select is(
  (select room from task_photos where id = '70000000-0000-0000-0000-0000000000c1'),
  'المطبخ الرئيسي',
  '⟨pht-06⟩ تصحيح صورة قبل الاكتمال ما زال ممكناً'
);

-- ══ ⟨evt-05⟩ نوع الحدث وزمنه ليسا بيد العامل ═════════════════════════════
-- حدث `arrived` هو الشرط الذي يفتح كشف كود باب العقار
-- (sql/021_function_reveal_access_code.sql) — فتزويره تزوير للمفتاح نفسه.
select throws_like(
  $$ insert into task_events (task_id, type, actor_id)
     values ('70000000-0000-0000-0000-000000000021', 'arrived', 'u-w1') $$,
  '%row-level security%',
  '⟨evt-05⟩ العامل لا يُدرج حدث arrived بنفسه — الدوال وحدها تُنتجه'
);
select throws_like(
  $$ insert into task_events (task_id, type, actor_id)
     values ('70000000-0000-0000-0000-000000000021', 'verified', 'u-w1') $$,
  '%row-level security%',
  '⟨evt-05⟩ العامل لا يُدرج حدثاً من أنواع دور آخر (verified)'
);
select throws_like(
  $$ insert into task_events (task_id, type, actor_id, at)
     values ('70000000-0000-0000-0000-000000000021', 'location_ping', 'u-w1', now() - interval '3 hours') $$,
  '%row-level security%',
  '⟨evt-05⟩ زمن الحدث من الخادم لا من العميل — قيمة مؤرّخة للخلف تُرفض'
);
select throws_like(
  $$ insert into task_events (task_id, type, actor_id)
     values ('70000000-0000-0000-0000-000000000021', 'location_ping', 'u-someone-else') $$,
  '%row-level security%',
  '⟨evt-05⟩ العامل لا ينسب حدثه إلى فاعل آخر'
);
select lives_ok(
  $$ insert into task_events (task_id, type, actor_id, meta)
     values ('70000000-0000-0000-0000-000000000021', 'location_ping', 'u-w1', '{"lat":24.47,"lng":39.61}'::jsonb) $$,
  '⟨evt-05⟩ العامل ما زال يسجّل نبضة موقعه على مهمته النشطة'
);

-- موجب: نفس العامل يحصل على حدث «وصلت» عبر المسار المُصرّح به — دالة الانتقال
-- التي تفحص الإسناد والحالة قبل أن تكتب. المنع أعلاه ليس تعطيلاً للميزة، بل
-- نقلٌ لها من يد العميل إلى آلة الحالة.
select lives_ok(
  $$ select fn_mark_arrived('70000000-0000-0000-0000-000000000024') $$,
  '⟨evt-05⟩ العامل ما زال يسجّل وصوله عبر fn_mark_arrived على مهمة en_route'
);
select is(
  (select count(*) from task_events
    where task_id = '70000000-0000-0000-0000-000000000024' and type = 'arrived')::int,
  1,
  '⟨evt-05⟩ وحدث arrived سُجّل فعلاً عبر ذلك المسار'
);

-- ══ ⟨vw-10⟩ العرض بصلاحيات المستدعي وبنافذة «اليوم/الغد» ═════════════════
select ok(
  (select coalesce(c.reloptions, '{}'::text[]) @> array['security_invoker=true']
   from pg_class c where c.oid = 'public.partner_visible_tasks'::regclass),
  '⟨vw-10⟩ partner_visible_tasks يُقيَّم بصلاحيات المستدعي لا المنشئ'
);

select test_as('worker', 'u-w1', '70000000-0000-0000-0000-0000000000b1');
select is(
  (select count(*) from partner_visible_tasks where id = '70000000-0000-0000-0000-000000000023')::int,
  0,
  '⟨vw-10⟩ مهمة بعد 9 أيام لا تظهر في العرض — نافذة اليوم/الغد سارية عليه'
);
select is(
  (select count(*) from partner_visible_tasks)::int,
  3,
  '⟨vw-10⟩ العامل يرى مهامه الثلاث داخل النافذة عبر العرض (تأكيد موجب)'
);
select is(
  (select count(*) from turnover_tasks)::int,
  3,
  '⟨vw-10⟩ والقراءة المباشرة تعيد العدد نفسه — العرض لا يزيد ولا ينقص'
);
select throws_like(
  $$ select partner_share_pct from partner_visible_tasks limit 1 $$,
  '%does not exist%',
  '⟨vw-10⟩ العرض لا يكشف نسبة الشريك — وإلا اشتُقّ سعر المضيف من النصيب والنسبة'
);
select is(
  (select partner_share_halalas from partner_visible_tasks where id = '70000000-0000-0000-0000-000000000021')::int,
  5950,
  '⟨vw-10⟩ نصيب الشريك المحسوب ما زال يصل (8500 × 70٪)'
);

select test_as('partner_admin', 'u-p2', '70000000-0000-0000-0000-0000000000a2');
select is(
  (select count(*) from partner_visible_tasks
    where property_id in ('70000000-0000-0000-0000-000000000011', '70000000-0000-0000-0000-000000000012'))::int,
  0,
  '⟨vw-10⟩ شريك آخر لا يرى أي صف من صفوف هذا التجهيز عبر العرض'
);

-- ══ ⟨rgr-11⟩ لا منح عامّ يُعيد فتح ما ضيّقه 011 ═══════════════════════════
select ok(
  not has_table_privilege('foumn_app', 'turnover_tasks', 'select'),
  '⟨rgr-11⟩ لا SELECT على مستوى الجدول لدور التطبيق على turnover_tasks'
);
select ok(
  has_column_privilege('foumn_app', 'turnover_tasks', 'status', 'select'),
  '⟨rgr-11⟩ الأعمدة غير الحساسة ما زالت ممنوحة صراحةً (تأكيد موجب)'
);
select ok(
  not has_column_privilege('foumn_app', 'turnover_tasks', 'price_total_halalas', 'select'),
  '⟨rgr-11⟩ عمود سعر المضيف مسحوب من دور التطبيق'
);
select ok(
  not has_column_privilege('foumn_app', 'properties', 'access_secret_encrypted', 'select'),
  '⟨rgr-11⟩ كود الدخول المشفّر مسحوب من دور التطبيق'
);
select is(
  (select count(*)::int
   from pg_default_acl d
   join pg_namespace n on n.oid = d.defaclnamespace
   where n.nspname = 'public'
     and d.defaclobjtype = 'r'
     and exists (select 1 from unnest(d.defaclacl) a where a::text like 'foumn_app=%')),
  0,
  '⟨rgr-11⟩ لا امتيازات افتراضية عامة: جدول جديد بلا سياسة لا يُمنح تلقائياً'
);

-- موجب: مسار العمليات (البذر والتشغيل) ما زال يقرأ ويكتب كما كان
select test_as_ops();
select is(
  (select count(*) from turnover_tasks
    where property_id in ('70000000-0000-0000-0000-000000000011', '70000000-0000-0000-0000-000000000012'))::int,
  4,
  '⟨rgr-11⟩ دور العمليات ما زال يقرأ كل مهام التجهيز عبر المنح الصريحة'
);
select lives_ok(
  $$ insert into task_events (task_id, type, actor_id, at)
     values ('70000000-0000-0000-0000-000000000022', 'note', 'u-ops', now() - interval '1 hour') $$,
  '⟨rgr-11⟩ ودور العمليات ما زال يكتب بحرية (قيود evt-05 على العامل وحده)'
);

select * from finish();
rollback;
