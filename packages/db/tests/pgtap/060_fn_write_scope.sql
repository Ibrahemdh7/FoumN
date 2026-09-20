-- pgTAP: ⟨fnw-01⟩ نطاق `app.fn_write` — التأكيد الغائب الذي جعل الثقب يمرّ
-- خضراءَ كلُّ ملفات الحزمة.
--
-- الثقب: كل دالة انتقال كانت تبدأ بـ
--   perform set_config('app.fn_write', 'on', true);
-- و`set_config(..., true)` محليّ **بالمعاملة** لا بالجملة، ولم يكن في
-- المستودع موضع واحد يعيده إلى 'off'. و`withRole()` في `src/client.ts` يفتح
-- **معاملة واحدة لكل طلب**، فأوّل نداء RPC كان يرفع العلم ويتركه مرفوعاً
-- لبقيّة الطلب ⇒ حارسا «الأعمدة المُدارة ذاتياً» في `sql/010_rls_policies.sql`
-- (`partners.score/type/org_id/cr_number` و`workers.partner_id/user_id/active`)
-- يصيران بلا أثر:
--
--   select fn_accept_offer(...);            -- يرفع العلم
--   update partners set score = 100 ...;    -- الحارس يرى 'on' ⇒ يمرّ
--
-- ⇒ ⟨ptn-07⟩ و⟨wrk-08⟩ — اللتان أغلقتهما W2 وتحرسهما
-- `030_rls_self_update_and_views.sql` — كانتا مفتوحتين من هذا الباب.
--
-- ولماذا لم يكشفه ملف W2؟ لأنه **لا ينادي أيّ RPC قبل تأكيداته**، فالعلم
-- عنده لم يُرفع قطّ. الفرق الوحيد بين الأخضر الكاذب والأحمر الصادق هو نداء
-- واحد قبل المحاولة — وهذا بالضبط ما يفعله هذا الملف: **كل تأكيد سلبي هنا
-- يسبقه نداء RPC حقيقي في المعاملة نفسها**.
--
-- (الدليل أن السلوك كان معروفاً ولم يُصلَح في الإنتاج: التفافة صريحة في
-- `042_booking_uniqueness.sql:112-115` تعيد العلم إلى 'off' يدوياً «حتى لا
-- يُخفي هذا الملف حارس الأعمدة في 010». الاختبار التفّ على الثقب، والإنتاج
-- لم يلتفّ.)
--
-- ── الآلية المُختبَرة هنا: تصريح كتابة لصفّ واحد، يُصرف مرّة واحدة ───────
-- `app.fn_write` لم يعد علماً منطقياً ('on'/'off') بل **تصريحاً** قيمته
-- `'<الجدول>:<معرّف الصفّ>'`:
--   · `fn_grant_row_write(<جدول>, <معرّف>)` تمنحه في السطر **الملاصق**
--     لـUPDATE داخل دالة SECURITY DEFINER (sql/020 · sql/030)، و EXECUTE
--     عليها مسحوب من PUBLIC فليست من سطح ما يناديه كود المسارات،
--   · `fn_claim_row_write` في حارس 010 **تستهلكه** لحظة قبوله.
-- فلا «إعادة إلى off» تُنسى — لا شيء يُعاد أصلاً؛ وتصريحٌ متروك لا يطابق
-- إلا صفّه هو. والخاصّتان مستقلّتان: إغلاق ⟨ptn-07⟩ صحيح بأيٍّ منهما وحده.
--
-- ⚠️ ولماذا ليست الآلية `set app.fn_write='on'` على **تعريف** الدالة (وهو
-- الأنظف: يموت العلم بخروجها)؟ لأن المنصّة ترفضه — قيس على النسخة الحيّة
-- عند كرانل: الدور ليس superuser، و`create function … set app.fn_write=…`
-- يفشل بـ`permission denied to set parameter`، وكذلك `alter database …`
-- و`grant set on parameter`. الآلية الوحيدة المتاحة هي `set_config(…, true)`
-- (LESSONS.md · ⟨fnw-01⟩) — ولذلك يفحص القسم 0 أدناه أنها لم تُعَد.
--
-- ⚠️ التغطية موجبة وسالبة معاً: منعٌ شامل يمرّ كل تأكيدات المنع وهو عطل لا
-- إصلاح، فلكل قسم هنا تأكيد يثبت أن **المسار المشروع ما زال يعمل** (الـRPC
-- تكتب العمود المحروس فعلاً، والتحرير الذاتي المسموح ما زال يمرّ).
--
-- يتطلّب تحميل 000_helpers.sql مسبقاً بدور المالك. يُشغَّل بدور `foumn_app`.
begin;
select plan(32);

-- ══ 0. الكتالوج: الآلية مفروضة على التعريفات لا على انضباط الكاتب ════════
-- سبعة تأكيدات لا تسأل «هل سلك الطلب مساراً صحيحاً» بل «هل يمكن أصلاً كتابة
-- دالّة تُسرّب الإذن».

-- ① لم يعد أحد يضبط العلم بيده. الدالّتان الوحيدتان اللتان تذكرانه هما
--    المانحة والصارفة في `sql/010` — ولو عاد `set_config('app.fn_write',…)`
--    إلى جسم أيّ دالّة لظهر اسمها هنا فاحمرّ التأكيد.
select is(
  (select array_agg(p.proname::text order by p.proname)
     from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.prosrc like '%app.fn_write%'),
  array['fn_claim_row_write', 'fn_grant_row_write'],
  '⟨fnw-01⟩ لا جسم دالّة يمسّ app.fn_write إلا المانحة والصارفة: لا set_config يدوي في أي دالّة انتقال'
);

-- ② والآلية التي رفضتها المنصّة لا تعود من الباب الخلفي: لا تعريف دالّة
--    يحمل العلم في `proconfig`. (لو عاد، لفشل تطبيق الملف على كرانل أصلاً
--    بـpermission denied to set parameter — فالتأكيد هنا يحمي من نشرٍ
--    يمرّ محلياً ويسقط على النسخة الحيّة.)
select is(
  (select count(*)::int
     from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and exists (
        select 1 from unnest(coalesce(p.proconfig, '{}'::text[])) c
        where c like 'app.fn_write=%'
      )),
  0,
  '⟨fnw-01⟩ ولا تعريف دالّة يحمل app.fn_write في شرط SET — الآلية التي رفضتها المنصّة لم تعد'
);

-- ③ المنح خارج سطح التطبيق: هذا الملف يعمل بدور `foumn_app` نفسه الذي
--    يعمل به كل طلب. فشل النداء هنا هو الدليل السلوكي على أن فتح الباب
--    ليس شيئاً يناديه مسارٌ سهواً.
select throws_like(
  $$ select fn_grant_row_write('partners', '80000000-0000-0000-0000-0000000000a1'::uuid) $$,
  '%permission denied%',
  '⟨fnw-01⟩ دور التطبيق لا يملك تنفيذ fn_grant_row_write — المنح من داخل دوالّ المالك وحدها'
);

-- ④ ولا دالّة واحدة في المستودع تمنح تصريحاً على partners أو workers.
--    فبابهما في الحارس ليس «مغلقاً بانضباط» بل **بلا مفتاح موجود**.
select is(
  (select count(*)::int
     from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and (p.prosrc like '%fn_grant_row_write(''partners''%'
        or p.prosrc like '%fn_grant_row_write(''workers''%')),
  0,
  '⟨ptn-07⟩⟨wrk-08⟩ لا دالّة تمنح تصريح كتابة على partners أو workers — فرع التجاوز في حارسيهما بلا مفتاح'
);

-- ⑤ الجرد موجود كاملاً قبل الحكم عليه: ثلاث عشرة دالّة تكتب عموداً محروساً
--    (12 في sql/020 + مُشغّل الدوران في sql/030)، وخمس لا تكتبه. لولا هذا
--    التأكيد لمرّ التأكيدان التاليان على مجموعة فارغة عند أول إعادة تسمية.
select is(
  (select count(distinct p.proname)::int
     from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname = any (array[
        'fn_offer_task', 'fn_accept_offer', 'fn_assign_worker', 'fn_mark_en_route',
        'fn_mark_arrived', 'fn_start_task', 'fn_complete_task', 'fn_verify_task',
        'fn_dispute_task', 'fn_resolve_dispute', 'fn_cancel_task', 'fn_escalate_task',
        'fn_recompute_task_for_booking',
        'fn_create_manual_task', 'fn_bill_invoice',
        'fn_claim_notifications', 'fn_mark_notification_sent', 'fn_mark_notification_failed'
      ])),
  18,
  '⟨fnw-01⟩ الدوال الثماني عشرة المعنيّة موجودة كلّها — وإلا مرّ التأكيدان التاليان فراغياً'
);

select is(
  (select count(*)::int
     from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname = any (array[
        'fn_offer_task', 'fn_accept_offer', 'fn_assign_worker', 'fn_mark_en_route',
        'fn_mark_arrived', 'fn_start_task', 'fn_complete_task', 'fn_verify_task',
        'fn_dispute_task', 'fn_resolve_dispute', 'fn_cancel_task', 'fn_escalate_task',
        'fn_recompute_task_for_booking'
      ])
      and p.prosrc like '%fn_grant_row_write(''turnover_tasks''%'),
  13,
  '⟨fnw-01⟩ كل دالّة تكتب عموداً محروساً تمنح تصريحاً لصفّها — لا شرط على التعريف ولا علم عام'
);

-- والوجه الآخر من القاعدة: من لا يكتب عموداً محروساً لا يمنح شيئاً.
-- `fn_create_manual_task` تُدرج ولا تُحدّث (الحرّاس `before update`)،
-- و`fn_bill_invoice` تُحدّث عدّة صفوف بجملة واحدة وهي ops حصراً فيُعفيها
-- الحارس، ودوالّ الطابور الثلاث لا تمسّ جدولاً محروساً أصلاً.
select is(
  (select count(*)::int
     from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname = any (array[
        'fn_create_manual_task', 'fn_bill_invoice',
        'fn_claim_notifications', 'fn_mark_notification_sent', 'fn_mark_notification_failed'
      ])
      -- نمط **النداء** لا مجرّد الذِكر: `fn_create_manual_task` تحمل تعليقاً
      -- يشرح لماذا لا تمنح، والنمط الفضفاض كان يعدّ ذلك التعليق منحاً —
      -- فيحمرّ التأكيد على شيفرة سليمة. يطابق الآن ما يطابقه التأكيد الموجب.
      and p.prosrc like '%fn_grant_row_write(''%'),
  0,
  '⟨fnw-01⟩ ومن لا يكتب عموداً محروساً لا يمنح شيئاً: الإدراج ومسار ops والطابور بلا تصريح'
);

-- ══ التجهيز (بدور العمليات) ══════════════════════════════════════════════
select test_as_ops();

insert into organizations (id, name) values
  ('80000000-0000-0000-0000-000000000001', 'Org F1');

-- الشريك ف1 بدرجة 62.00: نفس سيناريو المواصفة «يرفع درجته من 62 إلى 100».
insert into partners (id, type, name, cr_number, score, phone) values
  ('80000000-0000-0000-0000-0000000000a1', 'network', 'شريك ف1', 'CR-8080808080', 62.00, '+966500000801'),
  ('80000000-0000-0000-0000-0000000000a2', 'network', 'شريك ف2', 'CR-8181818181', 88.00, '+966500000802');

insert into workers (id, partner_id, user_id, phone, lang, display_name) values
  ('80000000-0000-0000-0000-0000000000b1', '80000000-0000-0000-0000-0000000000a1', 'u-fnw-w1', '+966500000811', 'ar', 'عامل ف1');

insert into properties (id, org_id, label, unit_type, access_mode, primary_partner_id, checkout_time, checkin_time) values
  ('80000000-0000-0000-0000-000000000011', '80000000-0000-0000-0000-000000000001', 'شقة ف1', 'studio', 'lockbox',
   '80000000-0000-0000-0000-0000000000a1', '12:00:00', '16:00:00');

-- T1 معروضة (لـfn_accept_offer) · T2 مقبولة ومسندة (لـfn_mark_en_route).
-- النافذة اليوم: سياسة العامل في 010 تحصر رؤيته في «اليوم/الغد» بتوقيت الرياض.
insert into turnover_tasks
  (id, property_id, kind, window_start, window_end, slack_minutes, status,
   partner_id, assigned_worker_id, price_base_halalas, price_total_halalas, partner_share_pct)
values
  ('80000000-0000-0000-0000-000000000021', '80000000-0000-0000-0000-000000000011', 'turnover',
   now(), now() + interval '4 hours', 120, 'offered',
   '80000000-0000-0000-0000-0000000000a1', null, 7000, 7000, 70),
  ('80000000-0000-0000-0000-000000000022', '80000000-0000-0000-0000-000000000011', 'turnover',
   now(), now() + interval '5 hours', 120, 'accepted',
   '80000000-0000-0000-0000-0000000000a1', '80000000-0000-0000-0000-0000000000b1', 7000, 7000, 70);

insert into task_offers (id, task_id, partner_id, mode, expires_at, response) values
  ('80000000-0000-0000-0000-0000000000c1', '80000000-0000-0000-0000-000000000021',
   '80000000-0000-0000-0000-0000000000a1', 'sequential', now() + interval '1 hour', 'pending');

-- خطّ الأساس الصريح: هكذا تبدأ كل معاملة طلب في `withRole()` — لا تصريح
-- قائماً. (في الإنتاج المُعامل غير مضبوط أصلاً، و`coalesce(...,'')` يجعل
-- الحالتين قيمةً واحدة عند الحارس.)
select set_config('app.fn_write', '', true);

-- ══ 1. الشريك: RPC ثم تحديث ذاتي في المعاملة نفسها ═══════════════════════
select test_as('partner_admin', 'u-fnw-p1', '80000000-0000-0000-0000-0000000000a1');

-- موجب: الـRPC تكتب `turnover_tasks.status` وهو عمود يحرسه 010 على غير ops.
-- نجاحها هو الدليل المباشر على أن المنح الملاصق للكتابة يمرّ فعلاً — لولاه
-- لرفع الحارس 42501 وانهار المسار المشروع.
select lives_ok(
  $$ select fn_accept_offer('80000000-0000-0000-0000-0000000000c1') $$,
  '⟨fnw-01⟩ المسار المشروع يعمل: fn_accept_offer تكتب status ويمرّرها حارس 010 بتصريح صفّ المهمة'
);
select is(
  (select status from turnover_tasks where id = '80000000-0000-0000-0000-000000000021')::text,
  'accepted',
  '⟨fnw-01⟩ والكتابة نفذت فعلاً: المهمة صارت accepted — لا نجاح صامت'
);

-- والتصريح استُهلك بتلك الكتابة نفسها، لا في نهاية المعاملة.
select is(
  coalesce(current_setting('app.fn_write', true), '<unset>'),
  '',
  '⟨fnw-01⟩ التصريح استُهلك لحظة قبوله — لا يبقى معلّقاً لبقيّة المعاملة'
);

-- سالب: **التأكيد الغائب**. نفس المعاملة، بعد الـRPC مباشرةً.
select throws_like(
  $$ update partners set score = 100 where id = '80000000-0000-0000-0000-0000000000a1' $$,
  '%score%',
  '⟨ptn-07⟩⟨fnw-01⟩ بعد نداء RPC في المعاملة نفسها: الشريك ما زال عاجزاً عن رفع درجة موثوقيته'
);
select is(
  (select score from partners where id = '80000000-0000-0000-0000-0000000000a1')::text,
  '62.00',
  '⟨ptn-07⟩⟨fnw-01⟩ الدرجة بقيت 62.00 — لم يتصدّر ترتيب العروض'
);

-- موجب: التحرير الذاتي المسموح لم يُغلق بالإصلاح.
select lives_ok(
  $$ update partners set phone = '+966500000899' where id = '80000000-0000-0000-0000-0000000000a1' $$,
  '⟨ptn-07⟩ الشريك ما زال يحدّث رقم تواصله بعد الـRPC'
);
select is(
  (select phone from partners where id = '80000000-0000-0000-0000-0000000000a1'),
  '+966500000899',
  '⟨ptn-07⟩ والتعديل المشروع نفذ فعلاً'
);

-- ══ 2. العامل: RPC ثم محاولة انتقال بين المستأجرين ═══════════════════════
select test_as('worker', 'u-fnw-w1', '80000000-0000-0000-0000-0000000000b1');

select lives_ok(
  $$ select fn_mark_en_route('80000000-0000-0000-0000-000000000022') $$,
  '⟨fnw-01⟩ المسار المشروع يعمل: fn_mark_en_route تكتب status للعامل المسنَدة إليه المهمة'
);
select is(
  (select status from turnover_tasks where id = '80000000-0000-0000-0000-000000000022')::text,
  'en_route',
  '⟨fnw-01⟩ والكتابة نفذت فعلاً: المهمة صارت en_route'
);
select is(
  coalesce(current_setting('app.fn_write', true), '<unset>'),
  '',
  '⟨fnw-01⟩ ولا أثر لتصريح بعد خروج دالّة العامل'
);

select throws_like(
  $$ update workers set partner_id = '80000000-0000-0000-0000-0000000000a2'
      where id = '80000000-0000-0000-0000-0000000000b1' $$,
  '%partner_id%',
  '⟨wrk-08⟩⟨fnw-01⟩ بعد نداء RPC في المعاملة نفسها: العامل ما زال عاجزاً عن نسب نفسه إلى شركة أخرى'
);
select is(
  (select partner_id from workers where id = '80000000-0000-0000-0000-0000000000b1')::text,
  '80000000-0000-0000-0000-0000000000a1',
  '⟨wrk-08⟩⟨fnw-01⟩ العامل ما زال تابعاً لشركته — لا انتقال بين المستأجرين'
);
select lives_ok(
  $$ update workers set display_name = 'عامل ف1 المحدّث'
      where id = '80000000-0000-0000-0000-0000000000b1' $$,
  '⟨wrk-08⟩ والعامل ما زال يحدّث اسمه المعروض بعد الـRPC'
);

-- ══ 3. نطاق التصريح: لا يعبر إلى جدول آخر ولو بقي معلّقاً ════════════════
-- هنا نزرع تصريحاً **يدوياً** لمحاكاة «تصريح متروك» (لا ادّعاءً بأن المهاجم
-- يصنعه: `app.fn_write` مُعامل مخصّص يضبطه أيّ دور، تماماً كـ`app.role`
-- الذي يقوم عليه نموذج RLS كلّه — الحدّ هنا تسرّبُ الإذن بين جملتين
-- مشروعتين، لا حقن SQL). والسؤال: لو بقي تصريحُ مهمّةٍ معلّقاً، هل يفتح
-- بابَ `partners`؟
select test_as('partner_admin', 'u-fnw-p1', '80000000-0000-0000-0000-0000000000a1');
select set_config('app.fn_write', 'turnover_tasks:80000000-0000-0000-0000-000000000022', true);

select throws_like(
  $$ update partners set score = 100 where id = '80000000-0000-0000-0000-0000000000a1' $$,
  '%score%',
  '⟨ptn-07⟩⟨fnw-01⟩ تصريحُ صفٍّ في turnover_tasks لا يمرّر كتابةً على partners — التصريح يحمل هويّة ما يُسمح به'
);
select is(
  coalesce(current_setting('app.fn_write', true), '<unset>'),
  'turnover_tasks:80000000-0000-0000-0000-000000000022',
  '⟨fnw-01⟩ ولم يُستهلك بكتابةٍ لا تخصّه: الصرف لصاحب التصريح وحده'
);

-- ══ 4. مُشغّل الدوران (sql/030): المزامنة لا تُطفئ الحارس ═════════════════
-- المسار الأخطر عملياً: الإذن كان يُرفع من داخل مُشغّل على `bookings` لا من
-- نداء RPC صريح — فكل مزامنة تقويم داخل الطلب كانت تفتح الباب صامتةً.
select test_as('host_owner', 'u-fnw-h1', '80000000-0000-0000-0000-000000000001');
select set_config('app.fn_write', '', true);

select lives_ok(
  $$ insert into bookings (id, property_id, checkin_date, checkout_date, status)
     values ('80000000-0000-0000-0000-0000000000d1', '80000000-0000-0000-0000-000000000011',
             current_date, current_date + 2, 'confirmed') $$,
  '⟨fnw-01⟩ مزامنة حجز مؤكّد تمرّ: مُشغّل الدوران يُدرج المهمة بصلاحياته'
);
select is(
  (select count(*)::int from turnover_tasks where booking_id = '80000000-0000-0000-0000-0000000000d1'),
  1,
  '⟨fnw-01⟩ والمُشغّل أنشأ المهمة فعلاً'
);
select is(
  coalesce(current_setting('app.fn_write', true), '<unset>'),
  '',
  '⟨fnw-01⟩ ومسار الإدراج لم يمنح شيئاً أصلاً: حرّاس 010 `before update` ولا يرون الإدراج'
);

-- والآن مسار **التحديث** داخل المُشغّل: إلغاء الحجز يكتب
-- `turnover_tasks.status` وهو عمود محروس، بدور host_owner لا ops — فهذه هي
-- الكتابة التي تثبت أن تصريح 030 يعمل، لا مجرّد أنه غير ضارّ.
select lives_ok(
  $$ update bookings set status = 'cancelled'
      where id = '80000000-0000-0000-0000-0000000000d1' $$,
  '⟨fnw-01⟩ إلغاء الحجز يمرّ: مُشغّل الدوران يكتب status بتصريح صفّ المهمة'
);
select is(
  (select status from turnover_tasks where booking_id = '80000000-0000-0000-0000-0000000000d1')::text,
  'cancelled',
  '⟨fnw-01⟩ والمهمة أُلغيت فعلاً — الكتابة المحروسة وقعت'
);
select is(
  coalesce(current_setting('app.fn_write', true), '<unset>'),
  '',
  '⟨fnw-01⟩ ولم يترك المُشغّل تصريحاً بعد انتهاء المزامنة'
);

select test_as('partner_admin', 'u-fnw-p1', '80000000-0000-0000-0000-0000000000a1');
select throws_like(
  $$ update partners set score = 99 where id = '80000000-0000-0000-0000-0000000000a1' $$,
  '%score%',
  '⟨ptn-07⟩⟨fnw-01⟩ ومزامنة التقويم في المعاملة نفسها لم تفتح باب درجة الموثوقية'
);

-- ══ 5. طابور الإشعارات (sql/050): أبعد الملفات عن partners كان باباً له ══
select test_as_ops();

select lives_ok(
  $$ select count(*) from fn_claim_notifications(50) $$,
  '⟨fnw-01⟩ تفريغ الطابور يعمل كما كان (الصفوف تُلتقط وتُعلَّم sending)'
);
select is(
  coalesce(current_setting('app.fn_write', true), '<unset>'),
  '',
  '⟨fnw-01⟩ ولا يمنح تصريحاً أصلاً: لا يكتب عموداً محروساً فلا يحتاجه'
);

select test_as('worker', 'u-fnw-w1', '80000000-0000-0000-0000-0000000000b1');
select throws_like(
  $$ update workers set partner_id = '80000000-0000-0000-0000-0000000000a2'
      where id = '80000000-0000-0000-0000-0000000000b1' $$,
  '%partner_id%',
  '⟨wrk-08⟩⟨fnw-01⟩ وبعد تفريغ الطابور في المعاملة نفسها: حارس العامل ما زال قائماً'
);

select * from finish();
rollback;
