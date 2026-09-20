-- 051_outbox_retry.sql
-- pgTAP: ⟨`outbox-01`⟩ سقف محاولات الصندوق الصادر — القسم 4 من tasks.md.
--
-- ما يحرسه هذا الملف بالضبط، وما قاده إليه القياس الحيّ (2026-09-20):
--
--   الشرط `status = 'sending' and claimed_at < now() - interval '5 minutes'`
--   في sql/050 كان **بلا سقف**. صفّ وصل المستلم فعلاً لكن تعثّر تعليمه
--   `sent` — انهيار عامل، مهلة HTTP، مهلة pg_net عند 25 ثانية — يعود
--   مؤهَّلاً للالتقاط كل خمس دقائق إلى الأبد: رسالة واتساب مكرّرة على جوال
--   المستخدم بلا توقّف. ولا شيء في القاعدة كان يُظهر ذلك، لأن الصفّ يبقى
--   `sending` ويبدو «قيد العمل» لا «عالقاً».
--
--   والوجه المعكوس من الخلل نفسه: `fn_mark_notification_failed()` كانت
--   تُنهي الصفّ عند `failed` من **أول** إخفاق. فالنظام يعيد المحاولة إلى ما
--   لا نهاية حيث لا ينبغي، ولا يعيدها أبداً حيث ينبغي (503 عابر من البوابة).
--
--   ووجهٌ ثالث كشفته المراجعة، من صنف «النجاح الصامت» نفسه الذي وُجدت هذه
--   الحزمة لمنعه: `fn_mark_notification_sent` كانت `returns void` بلا فحص
--   لعدد الصفوف المتأثّرة، فنداء على معرّف لا صفّ له يعود **بنجاح تام** بلا
--   أن يتغيّر شيء ⟨w4fix-01⟩؛ و`fn_mark_notification_failed` كانت تحرس
--   `sent` ولا تحرس `failed`، فصفّ أُنهي نهائياً يُعاد فتحه ويُرسَل ثانيةً
--   ⟨w4fix-02⟩.
--
-- بنية التأكيدات (40):
--   1. ⟨rev-06⟩ `pg_temp` في search_path لكل دالة SECURITY DEFINER في 050
--   2. تطابق المخطط والواقع على عمود `attempts`
--   3. شكل التأخير المتزايد (صفر · متزايد · مسقوف)
--   4. ثبات مفتاح الإرسال عبر المحاولات
--   5. ما يُلتقط، و`attempts` يتزايد **على الجدول** لا في القيمة الراجعة وحدها
--   6. ما **لا** يُلتقط (طائر · تأخير لم ينقضِ · نهائي · مُرسَل)
--   7. الكنس إلى `failed` عند تجاوز السقف + ثابتة «لا حلقة لا نهائية»
--   8. سلوك الإبلاغ عن الإخفاق (عابر · دائم · مستنفِد)، وأن `failed` النهائية
--      لا تُعاد فتحها ⟨w4fix-02⟩، وأن مسار «غير موجود» يرفع P0002 ⟨w4fix-04⟩
--   9. تأكيد الإرسال: يرفع على معرّف غير موجود ⟨w4fix-01⟩ · يميّز التحوّل من
--      التأكيد المكرّر · لا يُنقَض بتقرير إخفاق متأخر
--  10. دورة تفريغ ثانية بعد تقديم طوابع المحاولة: لا صفّ نهائي يعود للطابور
--
-- ⚠️ ⟨w4fix-03⟩ (كنس المستنفِد صار يقفل بـ`for update skip locked`) بلا تأكيد
--    هنا عن قصد: أثره لا يظهر إلا بمعاملتين متزامنتين، وهذا الملف جلسة واحدة
--    داخل معاملة واحدة — و`skip locked` لا يتخطّى أقفال المعاملة نفسها. سلوك
--    الجلسة الواحدة مطابق للسابق تماماً، وهو ما تحرسه تأكيدات القسم 7.
--
-- ⚠️ عزل البيانات: الجدول يحمل صفوفاً على النسخة (36 وقت كتابة الملف) أقدم
--    من صفوف هذا الملف، فكانت `fn_claim_notifications()` ستلتقطها أوّلاً
--    وتُفسد كل عدّ هنا. الحلّ نفسه الذي اتّبعه 040/042 مع `price_book`:
--    حذفها داخل المعاملة. الملف كله `begin; ... rollback;` فلا أثر يبقى.
--
-- يتطلّب 000_helpers.sql محمّلاً مسبقاً. يُشغَّل بدور `foumn_app`.
begin;
select plan(40);

select test_as_ops();

-- ═══════════════════════════════════════════════════════════════════════
-- 1. ⟨rev-06⟩ search_path على دوال SECURITY DEFINER في 050
-- ═══════════════════════════════════════════════════════════════════════
-- حين لا يُذكر `pg_temp` صراحةً يبحثه Postgres **أوّلاً** عند حلّ أسماء
-- الجداول والأنواع. ودور التطبيق `foumn_app` يملك إنشاء جداول مؤقتة (مُقاس
-- حيّاً)، فمن يُنفّذ SQL حرّاً يزرع `pg_temp.notifications` فتلتقطه دالة
-- تعمل بصلاحيات المالك — وهي هنا الدالة التي تقرأ الطابور وتكتب فيه.
--
-- الجرد يدويّ مرة واحدة، والفحص بعده آليّ. التأكيد الأول يمنع الأخضر
-- الفارغ: مجموعة فارغة تمرّ في is_empty دائماً.
-- ⚠️ عند إضافة دالة SECURITY DEFINER جديدة إلى 050: أضف اسمها هنا وارفع 3.
create temporary table t51_sd_functions (proname text primary key);
insert into t51_sd_functions (proname) values
  ('fn_claim_notifications'),
  ('fn_mark_notification_sent'),
  ('fn_mark_notification_failed');

select is(
  (select count(*)::int
     from t51_sd_functions f
     join pg_proc p on p.proname = f.proname
    where p.pronamespace = 'public'::regnamespace
      and p.prosecdef),
  3,
  'دوال 050 الثلاث موجودة وبصفة SECURITY DEFINER — وإلا مرّ التأكيدان التاليان فراغياً'
);

select is_empty(
  $$
  with sd as (
    select f.proname as name, p.proconfig
      from t51_sd_functions f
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
  'كل دالة SECURITY DEFINER في 050 تذكر pg_temp صراحةً في search_path ⟨rev-06⟩'
);

select is_empty(
  $$
  with sd as (
    select f.proname as name, p.proconfig
      from t51_sd_functions f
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
  'pg_temp ليس أوّل عنصر في search_path لأي دالة في 050 — ذكره أوّلاً يعيد الثغرة نفسها'
);

-- ═══════════════════════════════════════════════════════════════════════
-- 2. تطابق المخطط والواقع على `attempts`
-- ═══════════════════════════════════════════════════════════════════════
-- العمود مُعلَن في مخطط Drizzle (`src/schema/comms.ts`) وفي SQL
-- (`sql/050`). درس W3: قيد عاش في جهة واحدة وكاد `drizzle-kit` يُسقطه.
-- التأكيدات الثلاثة تسأل **الكتالوج** لا أيّ ملف مصدر.
select has_column(
  'public', 'notifications', 'attempts',
  'عمود attempts موجود على الجدول — عليه يقوم السقف كلّه'
);

select col_not_null(
  'public', 'notifications', 'attempts',
  'attempts لا يقبل NULL — مقارنة السقف مع NULL تعيد NULL لا true، فيصير الصفّ غير قابل للكنس ولا للالتقاط: عالق بصمت'
);

select is(
  (select pg_get_expr(d.adbin, d.adrelid)
     from pg_attrdef d
     join pg_attribute a on a.attrelid = d.adrelid and a.attnum = d.adnum
    where d.adrelid = 'public.notifications'::regclass
      and a.attname = 'attempts'),
  '0',
  'افتراض attempts هو صفر — المُشغِّلات تُدرج بلا ذكره، والجدول يحمل صفوفاً سابقة له'
);

-- ═══════════════════════════════════════════════════════════════════════
-- 3. شكل التأخير المتزايد
-- ═══════════════════════════════════════════════════════════════════════
select is(
  fn_outbox_retry_delay(0),
  interval '0 seconds',
  'صفّ لم يُحاوَل بعد لا ينتظر شيئاً — التأخير صفر لا دقيقة'
);

select ok(
  fn_outbox_retry_delay(1) < fn_outbox_retry_delay(2)
  and fn_outbox_retry_delay(2) < fn_outbox_retry_delay(3)
  and fn_outbox_retry_delay(3) < fn_outbox_retry_delay(4),
  'التأخير يتزايد مع كل محاولة — لا خمس دقائق ثابتة تطرق مزوّداً معطّلاً بوتيرة لا تخفّ'
);

select is(
  fn_outbox_retry_delay(99),
  interval '30 minutes',
  'التأخير مسقوف عند نصف ساعة — بلا سقف يصير الأُس ساعاتٍ ثم أياماً'
);

-- ═══════════════════════════════════════════════════════════════════════
-- بذرة الاختبار
-- ═══════════════════════════════════════════════════════════════════════
-- ⚠️ داخل معاملة واحدة، `now()` ثابتة (طابع بدء المعاملة). هذا مقصود هنا:
--    كل الأزمنة أدناه نسبية إليها، فالنتيجة حتميّة ولا تتأرجح مع مدة التشغيل.
delete from notifications;

insert into notifications (id, channel, "to", template, lang, payload, status, attempts, claimed_at, created_at) values
  -- ① جديد تماماً: لم يُحاوَل قط ⇒ يُلتقط فوراً.
  ('51000000-0000-0000-0000-000000000001', 'whatsapp', 'partner:51', 'task_offered', 'ar', '{}'::jsonb,
   'pending', 0, null,                          now() - interval '10 minutes'),
  -- ② عالق في sending منذ 10 دقائق، محاولة واحدة ⇒ عامله مات ⇒ يُعاد التقاطه.
  ('51000000-0000-0000-0000-000000000002', 'whatsapp', 'partner:51', 'task_offered', 'ar', '{}'::jsonb,
   'sending', 1, now() - interval '10 minutes', now() - interval '9 minutes'),
  -- ③ sending منذ 30 ثانية ⇒ **ما زال طائراً** (أرضية العامل الميت 5 دقائق)
  --    ⇒ لا يُلتقط. هذا هو الحارس المباشر ضد النسخة الثانية للمستلم.
  ('51000000-0000-0000-0000-000000000003', 'whatsapp', 'partner:51', 'task_offered', 'ar', '{}'::jsonb,
   'sending', 1, now() - interval '30 seconds', now() - interval '8 minutes'),
  -- ④ pending بعد إخفاق عابر، مضى 30 ثانية والتأخير دقيقة ⇒ لا يُلتقط بعد.
  ('51000000-0000-0000-0000-000000000004', 'whatsapp', 'partner:51', 'task_offered', 'ar', '{}'::jsonb,
   'pending', 1, now() - interval '30 seconds', now() - interval '7 minutes'),
  -- ⑤ pending بعد إخفاق عابر، مضت دقيقتان ⇒ انقضى التأخير ⇒ يُلتقط.
  ('51000000-0000-0000-0000-000000000005', 'whatsapp', 'partner:51', 'task_offered', 'ar', '{}'::jsonb,
   'pending', 1, now() - interval '2 minutes',  now() - interval '6 minutes'),
  -- ⑥ استنفد السقف وهو sending منذ 10 دقائق ⇒ يُكنس إلى failed ولا يُلتقط.
  ('51000000-0000-0000-0000-000000000006', 'whatsapp', 'partner:51', 'task_offered', 'ar', '{}'::jsonb,
   'sending', 5, now() - interval '10 minutes', now() - interval '5 minutes'),
  -- ⑦ استنفد السقف وهو pending ⇒ يُكنس إلى failed ولا يُلتقط.
  ('51000000-0000-0000-0000-000000000007', 'whatsapp', 'partner:51', 'task_offered', 'ar', '{}'::jsonb,
   'pending', 5, now() - interval '10 minutes', now() - interval '4 minutes'),
  -- ⑧ failed نهائياً بمحاولتين ⇒ لا يُبعث ولا يتزايد عدّاده.
  ('51000000-0000-0000-0000-000000000008', 'whatsapp', 'partner:51', 'task_offered', 'ar', '{}'::jsonb,
   'failed',  2, now() - interval '10 minutes', now() - interval '3 minutes'),
  -- ⑨ sent ⇒ لا يُلتقط أبداً.
  ('51000000-0000-0000-0000-000000000009', 'whatsapp', 'partner:51', 'task_offered', 'ar', '{}'::jsonb,
   'sent',    1, now() - interval '10 minutes', now() - interval '2 minutes');

-- مفتاح الإرسال **قبل** أي محاولة، ليُقارن به بعدها.
create temporary table t51_key_before as
  select id, fn_notification_send_key(id) as k
    from notifications
   where id in ('51000000-0000-0000-0000-000000000001',
                '51000000-0000-0000-0000-000000000002');

-- عدّادات المحاولات **قبل** الالتقاط. بدون هذه اللقطة لا يمكن إثبات أن
-- العدّاد تزايد فعلاً على الجدول: مقارنة القيمة النهائية برقم مكتوب يدوياً
-- تمرّ أيضاً لو كانت البذرة هي التي وضعتها والزيادة لم تحدث أصلاً.
create temporary table t51_attempts_before as
  select id, attempts from notifications;

-- دورة تفريغ واحدة: الحدّ 100 يتجاوز عدد الصفوف، فما لم يُلتقط لم يُلتقط
-- لسبب في الشرط لا لضيق الدفعة.
create temporary table t51_claimed as
  select * from fn_claim_notifications(100);

-- ═══════════════════════════════════════════════════════════════════════
-- 4. ثبات مفتاح الإرسال عبر المحاولات
-- ═══════════════════════════════════════════════════════════════════════
-- المفتاح دالّة نقيّة من المفتاح الأساسي وحده. الصفّ ① صار `attempts = 1`
-- و`claimed_at = now()` بعد الالتقاط، فلو تسلّل أيٌّ منهما إلى المفتاح
-- لاختلفت القيمة هنا — ولوصل المستلم نسخة ثانية رغم أن المزوّد يدعم
-- عدم-التكرار.
select is(
  fn_notification_send_key('51000000-0000-0000-0000-000000000001'::uuid),
  (select k from t51_key_before where id = '51000000-0000-0000-0000-000000000001'),
  'مفتاح الإرسال لا يتغيّر بتغيّر attempts/claimed_at — هوية واحدة عبر كل المحاولات'
);

select isnt(
  (select k from t51_key_before where id = '51000000-0000-0000-0000-000000000001'),
  (select k from t51_key_before where id = '51000000-0000-0000-0000-000000000002'),
  'إشعاران مختلفان يحملان مفتاحين مختلفين — وإلا أسقط المزوّد رسالة مشروعة'
);

-- ═══════════════════════════════════════════════════════════════════════
-- 5. ما يُلتقط، و`attempts` يتزايد
-- ═══════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int from t51_claimed),
  3,
  'ثلاثة صفوف فقط تُلتقط من التسعة'
);

select is(
  (select string_agg(id::text, ',' order by id) from t51_claimed),
  '51000000-0000-0000-0000-000000000001,'
  || '51000000-0000-0000-0000-000000000002,'
  || '51000000-0000-0000-0000-000000000005',
  'المُلتقَط هو بالضبط: الجديد ① والعالق منذ 10 دقائق ② والذي انقضى تأخيره ⑤'
);

select is(
  (select string_agg(attempts::text, ',' order by id) from t51_claimed),
  '1,2,2',
  'الدالة تعيد العدّاد **بعد** الزيادة: 0⇒1 و1⇒2 و1⇒2 — عدّاد لا يتزايد يعني سقفاً لا يُبلغ أبداً'
);

select is(
  (select count(*)::int
     from notifications
    where id in ('51000000-0000-0000-0000-000000000001',
                 '51000000-0000-0000-0000-000000000002',
                 '51000000-0000-0000-0000-000000000005')
      and status = 'sending'
      and claimed_at = now()),
  3,
  'المُلتقَط صار sending بطابع محاولة جديد — عليه يُقاس التأخير القادم'
);

-- التأكيدان التاليان يقارنان باللقطة السابقة للالتقاط لا برقم مكتوب: عدّاد
-- **لا يتزايد** يعني سقفاً لا يُبلَغ أبداً، أي عودة كاملة إلى الحلقة اللانهائية
-- التي وُجد هذا الملف لإغلاقها — وهو فشل يمرّ بصمت لأن كل شيء آخر يبدو سليماً.
select is(
  (select count(*)::int
     from notifications n
     join t51_attempts_before b on b.id = n.id
     join t51_claimed c on c.id = n.id
    where n.attempts = b.attempts + 1),
  3,
  'عدّاد كل صفّ مُلتقَط زاد بواحد فعلاً **على الجدول** مقارنةً بقيمته قبل الالتقاط'
);

select is(
  (select count(*)::int
     from notifications n
     join t51_attempts_before b on b.id = n.id
    where n.id not in (select id from t51_claimed)
      and n.attempts = b.attempts),
  6,
  'الصفوف الستة غير المُلتقَطة لم يتغيّر عدّادها — الزيادة على الالتقاط وحده لا على المرور'
);

-- ═══════════════════════════════════════════════════════════════════════
-- 6. ما لا يُلتقط
-- ═══════════════════════════════════════════════════════════════════════
select is(
  (select status::text || '|' || attempts::text
     from notifications where id = '51000000-0000-0000-0000-000000000003'),
  'sending|1',
  'صفّ التقط قبل 30 ثانية ما زال طائراً — لا يُعاد التقاطه قبل أرضية العامل الميت (5 دقائق)'
);

select is(
  (select status::text || '|' || attempts::text
     from notifications where id = '51000000-0000-0000-0000-000000000004'),
  'pending|1',
  'صفّ أخفق قبل 30 ثانية وتأخيره دقيقة — لا يُلتقط قبل انقضائه'
);

select is(
  (select status::text || '|' || attempts::text
     from notifications where id = '51000000-0000-0000-0000-000000000008'),
  'failed|2',
  'الحالة النهائية failed لا تُبعث: لا التقاط ولا زيادة عدّاد مهما طال الزمن'
);

select is(
  (select status::text || '|' || attempts::text
     from notifications where id = '51000000-0000-0000-0000-000000000009'),
  'sent|1',
  'صفّ مؤكَّد الإرسال لا يُلتقط ثانيةً'
);

-- ═══════════════════════════════════════════════════════════════════════
-- 7. الكنس عند تجاوز السقف
-- ═══════════════════════════════════════════════════════════════════════
-- لا يكفي **استثناء** المستنفِد من الالتقاط: صفّ يبقى pending إلى الأبد
-- يتراكم في الطابور، ولوحة تعدّ pending تراه عملاً معلّقاً لا عملاً انتهى.
select is(
  (select status::text || '|' || (last_error like '%استُنفد سقف المحاولات%')::text
     from notifications where id = '51000000-0000-0000-0000-000000000006'),
  'failed|true',
  'صفّ عالق في sending تجاوز السقف ⇒ failed نهائية مع سبب مقروء ⟨outbox-01⟩'
);

select is(
  (select status::text
     from notifications where id = '51000000-0000-0000-0000-000000000007'),
  'failed',
  'صفّ pending تجاوز السقف ⇒ failed — لا يبقى في الطابور يتظاهر بأنه عمل قادم'
);

-- الثابتة التي كانت مكسورة: بعد دورة تفريغ كاملة لا يبقى صفّ مستنفِد للسقف
-- في حالة قابلة لإعادة الالتقاط. هذا هو نفي «الحلقة اللانهائية» مباشرةً.
select is_empty(
  $$
  select id from notifications
   where attempts >= fn_outbox_max_attempts()
     and status in ('pending', 'sending')
     and (status = 'pending' or claimed_at <= now() - fn_outbox_stuck_after())
  $$,
  'لا صفّ مستنفِد للسقف يبقى قابلاً لإعادة الالتقاط بعد دورة تفريغ — لا حلقة لا نهائية'
);

-- ═══════════════════════════════════════════════════════════════════════
-- 8. الإبلاغ عن الإخفاق
-- ═══════════════════════════════════════════════════════════════════════
-- الصفّ ① الآن attempts = 1 (تحت السقف) وحالته sending.
select is(
  fn_mark_notification_failed(
    '51000000-0000-0000-0000-000000000001', 'HTTP 503 من بوابة الرسائل'
  )::text,
  'pending',
  'إخفاق عابر تحت السقف يعيد الصفّ إلى pending — السلوك السابق كان يقتله من أول 503'
);

select is(
  (select status::text || '|' || coalesce(last_error, '')
     from notifications where id = '51000000-0000-0000-0000-000000000001'),
  'pending|HTTP 503 من بوابة الرسائل',
  'سبب الإخفاق مُسجَّل على الصفّ لا مبتلَعاً — بدونه لا يُعرف لماذا يُعاد'
);

-- إخفاق **دائم** يعرفه المُستدعي من ردّ المزوّد: قالب غير معتمد، رقم غير
-- صالح، 4xx. إعادة المحاولة عليه هدرٌ محض وأربع فرص إضافية للتكرار.
select is(
  fn_mark_notification_failed(
    '51000000-0000-0000-0000-000000000002', 'قالب غير معتمد لدى ميتا', true
  )::text,
  'failed',
  'إخفاق معلَن كدائم ينتهي فوراً — لا يستهلك السقف ولا يعيد الطرق على خطأ لن يتغيّر'
);

update notifications
   set attempts = fn_outbox_max_attempts()
 where id = '51000000-0000-0000-0000-000000000005';

select is(
  fn_mark_notification_failed(
    '51000000-0000-0000-0000-000000000005', 'مهلة HTTP'
  )::text,
  'failed',
  'إخفاق عند السقف ينتهي نهائياً بدل أن يعود pending فيُلتقط مرة سادسة'
);

-- ⟨w4fix-02⟩ الحالة النهائية `failed` لا تُعاد فتحها.
--
-- الصفّ ② أُنهي قبل سطور بـ`p_permanent => true` وعدّاده 2 — **تحت** السقف.
-- النسخة السابقة كانت تحرس `sent` وحدها، فتقرير إخفاق ثانٍ عليه (إعادة تسليم
-- webhook، أو مُستهلك أعاد محاولته على دفتره) يحسب `attempts < max` فيعيده
-- `pending` بطابع محاولة جديد ⇒ يلتقطه التفريغ التالي ⇒ تُطرق بوابة الرسائل
-- بقالب يُعرف أنه غير معتمد، ويُطمس السبب الأصلي بالسبب العابر.
select is(
  fn_mark_notification_failed(
    '51000000-0000-0000-0000-000000000002', 'HTTP 503 متأخر بعد الإنهاء النهائي'
  )::text,
  'failed',
  'تقرير إخفاق ثانٍ على صفّ failed نهائي يعيد failed — لا إعادة فتح ⟨w4fix-02⟩'
);

select is(
  (select status::text || '|' || coalesce(last_error, '')
     from notifications where id = '51000000-0000-0000-0000-000000000002'),
  'failed|قالب غير معتمد لدى ميتا',
  'السبب الدائم يبقى مكتوباً كما هو — التقرير المتأخر لا يطمسه ولا يعيد الصفّ إلى الطابور'
);

-- ⟨w4fix-04⟩ مسار «الصفّ غير موجود» نفسه كان مكسوراً: `raise exception
-- 'notification % not found'` بلا وسيط يقابل `%` يفشل وقت التنفيذ بـ42601
-- («too few parameters specified for RAISE») بدل P0002. الفرق عملي لا
-- تجميلي: المُستدعي يتلقّى خطأً داخلياً لا يسمّي السبب ولا المعرّف، فلا يعرف
-- أن دفتره يحمل معرّفاً لا صفّ له.
select throws_ok(
  $$ select fn_mark_notification_failed('51000000-0000-0000-0000-0000000000fe'::uuid, 'مهلة') $$,
  'P0002'::char(5),
  'notification 51000000-0000-0000-0000-0000000000fe not found',
  'الإبلاغ عن إخفاق على معرّف غير موجود يرفع P0002 يسمّي المعرّف ⟨w4fix-04⟩'
);

-- ═══════════════════════════════════════════════════════════════════════
-- 9. تأكيد الإرسال
-- ═══════════════════════════════════════════════════════════════════════
-- ⟨w4fix-01⟩ معرّف لا يقابله صفّ **لا يمرّ بصمت**.
--
-- `update … where` لا يطابق شيئاً ليس خطأً في Postgres، و`returns void` بلا
-- فحص لعدد الصفوف كان يحوّل ذلك إلى نجاح تامّ يعلنه المُستدعي: يشطب الرسالة
-- من دفتره ظانّاً أنها صارت `sent`، بينما الصفّ (إن وُجد) ما زال `sending` ⇒
-- تُعاد مطالبته ⇒ نسخة ثانية على جوال المستخدم. الاستثناء هو الإلزام الوحيد
-- الذي لا يُهمَل: قيمة راجعة وحدها تُترك بلا فحص في `select fn_…(id);`.
select throws_ok(
  $$ select fn_mark_notification_sent('51000000-0000-0000-0000-0000000000ff'::uuid) $$,
  'P0002'::char(5),
  'notification 51000000-0000-0000-0000-0000000000ff not found',
  'تعليم «مُرسَل» على معرّف غير موجود يرفع استثناءً يسمّيه — لا نجاح صامت ⟨w4fix-01⟩'
);

select is(
  fn_mark_notification_sent('51000000-0000-0000-0000-000000000001'),
  true,
  'التأكيد الأول يعيد true — «أنا من نقل الصفّ إلى sent»، لا مجرّد «لم أفشل»'
);

select is(
  (select status::text || '|' || (sent_at is not null)::text
     from notifications where id = '51000000-0000-0000-0000-000000000001'),
  'sent|true',
  'تأكيد الإرسال يُنهي الصفّ ويثبّت طابع الوصول'
);

-- السيناريو الذي وُلد منه الخلل: العامل تجاوزته مهلته فأبلغ عن إخفاق،
-- بينما الرسالة كانت قد وصلت وتأكيدها سبقه. لو نقض التقرير المتأخر التأكيد
-- لعاد الصفّ إلى الطابور ولوصلت نسخة ثانية.
select is(
  fn_mark_notification_failed(
    '51000000-0000-0000-0000-000000000001', 'تقرير إخفاق متأخر بعد التأكيد'
  )::text,
  'sent',
  'تقرير إخفاق متأخر على صفّ مؤكَّد لا يُغيّر شيئاً — الوصول حقيقة حدثت'
);

select is(
  (select status::text from notifications where id = '51000000-0000-0000-0000-000000000001'),
  'sent',
  'الصفّ يبقى sent بعد التقرير المتأخر — لا عودة إلى الطابور ولا نسخة ثانية'
);

-- تأكيد مكرّر على صفّ مؤكَّد: ليس خطأً — إنه بالضبط ما تُنتجه هوية الإرسال
-- الثابتة (إعادة تسليم webhook، محاولتان وصلتا). فلا استثناء، لكن القيمة
-- الراجعة تميّزه: `false` = لم يتغيّر شيء. هذا هو الفرق بين «لم أفعل شيئاً
-- لأنه كان مفعولاً» و«لم أفعل شيئاً ولا أدري لماذا».
select is(
  fn_mark_notification_sent('51000000-0000-0000-0000-000000000001'),
  false,
  'تأكيد ثانٍ على صفّ sent يعيد false ولا يرفع — لا عمل، ولا كذب بالنجاح ⟨w4fix-01⟩'
);

-- لا-تماثل مقصود مع ⟨w4fix-02⟩: `failed` نهائية أمام **تقرير إخفاق**، لكن
-- الوصول حقيقة حدثت — فصفّ كنسه السقف ثم أكّد المزوّد وصول إحدى محاولاته
-- يُسجَّل `sent`. لا خطر إرسال إضافي: الحالتان معاً غير قابلتين للالتقاط.
-- (صفّ جديد عمداً، بعد كل تأكيدات العدّ أعلاه، فلا يزحزح أيّاً منها.)
insert into notifications (id, channel, "to", template, lang, payload, status, attempts, claimed_at, sent_at, created_at) values
  ('51000000-0000-0000-0000-000000000010', 'whatsapp', 'partner:51', 'task_offered', 'ar', '{}'::jsonb,
   'failed', 5, now() - interval '20 minutes', null, now() - interval '20 minutes');

select is(
  fn_mark_notification_sent('51000000-0000-0000-0000-000000000010'),
  true,
  'تأكيد وصول متأخر على صفّ كنسه السقف إلى failed يُسجَّل — الدفتر يتبع الواقع'
);

select is(
  (select status::text || '|' || (sent_at is not null)::text
     from notifications where id = '51000000-0000-0000-0000-000000000010'),
  'sent|true',
  'الصفّ المكنوس صار sent بطابع وصول — لا يبقى failed بينما الرسالة وصلت'
);

-- ═══════════════════════════════════════════════════════════════════════
-- 10. دورة تفريغ ثانية: لا حالة نهائية تعود إلى الطابور
-- ═══════════════════════════════════════════════════════════════════════
-- `now()` ثابتة داخل المعاملة، فلا يمكن «انتظار» انقضاء التأخير — نقدّم
-- طوابع المحاولة بدله. الصفّان ① (sent) و② (failed نهائي) صارا بعد التقديم
-- **مؤهَّلَين قطعاً من حيث الزمن**، فخلوّ الدفعة يعني أن حالتهما وحدها هي ما
-- منعهما. ولو كانت أيّ من الثغرتين قائمة لالتُقط أحدهما هنا وأُرسل ثانيةً:
-- ② كان سيصير pending بالتقرير المتأخر ⟨w4fix-02⟩، و① كان سيبقى pending لأن
-- تأكيد الإرسال «نجح» بلا أن يفعل شيئاً ⟨w4fix-01⟩.
update notifications
   set claimed_at = now() - interval '2 hours'
 where id in ('51000000-0000-0000-0000-000000000001',
              '51000000-0000-0000-0000-000000000002');

create temporary table t51_claimed2 as
  select * from fn_claim_notifications(100);

select is(
  (select count(*)::int from t51_claimed2),
  0,
  'دورة تفريغ ثانية لا تلتقط شيئاً — لا صفّ sent أو failed يعود إلى الطابور مهما تقادم طابعه'
);

select * from finish();
rollback;
