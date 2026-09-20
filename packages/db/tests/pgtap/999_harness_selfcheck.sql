-- pgTAP: تحقّق من **المرفاع نفسه** — لا من أي سياسة.
--
-- المشكلة التي يحرسها هذا الملف: Postgres يعفي مالك الجدول من Row-Level
-- Security افتراضياً. حزمة pgTAP تُشغَّل بدور المالك (أو بـ`postgres`) تمرّ
-- **خضراء بالكامل** وهي لم تلمس سياسة واحدة — كل تأكيدات العزل فيها تمرّ
-- فراغياً (vacuously). اختبار أخضر في هذه الحالة أسوأ من لا اختبار: يعطي ثقة
-- كاذبة في عزل غير موجود. فالتأكيدات 1–4 تسأل القاعدة نفسها: هل الدور الجاري
-- خاضع لـRLS أصلاً؟ إن فشلت واحدة منها فكل نتيجة في هذه الحزمة بلا قيمة.
--
-- والتأكيد 5 يسأل سؤالاً مختلفاً: هل يكتشف المرفاع الفشل ويخرج بكود غير صفري؟
-- فهو **مقصود الفشل**، ومحجوب خلف مفتاح لئلا يكسر التشغيل العادي. المفتاح
-- يأتي من البيئة (`FOUMN_PGTAP_SELFCHECK=1`) وينقله `scripts/pgtap.mjs` إلى
-- إعداد جلسة (`foumn.pgtap_selfcheck`) لأن SQL لا يقرأ متغيّرات البيئة.
--
--   $env:FOUMN_PGTAP_SELFCHECK = "1"
--   npm run test:rls --workspace=@foumn/db -- --file 999
--
-- النتيجة المتوقّعة: **فشل** وكود خروج غير صفري. لو مرّ التشغيل أخضر والمفتاح
-- مضبوط، فالمرفاع مكسور — لا تصدّق أي ملف آخر في هذه الحزمة حتى يُصلَح.
--
-- يُشغَّل بدور `foumn_app` مثل بقية الحزمة، ولا يحتاج 000_helpers.sql.
begin;
select plan(5);

-- 1. جدول المرجع موجود أصلاً.
--    بدون هذا التأكيد يمرّ التأكيد 2 **فراغياً**: `bool_or` على صفر صفوف يعيد
--    NULL، و`coalesce(..., false)` يحوّله إلى false، و`not false` = true ⇒ أخضر
--    بلا أن يفحص ملكية أيّ شيء. أي أنّ حذف الجدول أو إعادة تسميته كان يُسكِت
--    الحارس بدل أن يُطلقه — وهو بعينه «الأخضر الكاذب» الذي وُجد هذا الملف
--    ليمنعه. فالوجود يُؤكَّد صراحةً قبل أن يُبنى عليه أيّ استنتاج.
select has_table(
  'public',
  'organizations',
  'جدول organizations موجود — تأكيد الملكية التالي يمرّ فراغياً بدونه'
);

-- 2. لا ملكية ولا عضوية في دور المالك. الفحص بـpg_has_role لا بمقارنة الاسم:
--    دور عضو في دور المالك يرث إعفاءه من RLS رغم اختلاف الاسم.
select ok(
  not (
    select coalesce(bool_or(pg_has_role(current_user, t.tableowner, 'USAGE')), false)
    from pg_tables t
    where t.schemaname = 'public' and t.tablename = 'organizations'
  ),
  'الدور الجاري ليس مالك جدول organizations ولا عضواً فيه — وإلا مرّت كل تأكيدات RLS فراغياً'
);

-- 3. superuser يتجاوز كل شيء بما فيه RLS.
select ok(
  not (select rolsuper from pg_roles where rolname = current_user),
  'الدور الجاري ليس superuser'
);

-- 4. BYPASSRLS صريح — أقل وضوحاً من superuser وأسهل في الانزلاق عبر alter role.
select ok(
  not (select rolbypassrls from pg_roles where rolname = current_user),
  'الدور الجاري لا يحمل صفة BYPASSRLS'
);

-- 5. فشل مقصود خلف المفتاح: يثبت أن المرفاع يقرأ `not ok` ويخرج بكود غير صفري.
select case
  when coalesce(current_setting('foumn.pgtap_selfcheck', true), '0') <> '1'
    then skip('مفتاح التحقّق من المرفاع غير مضبوط (FOUMN_PGTAP_SELFCHECK=1)', 1)
  else ok(
    false,
    'فشل مقصود: لو لم يُبلَّغ عنه ولم يُخرج كوداً غير صفري فالمرفاع مكسور'
  )
end;

select * from finish();
rollback;
