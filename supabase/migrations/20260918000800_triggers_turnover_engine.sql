-- مولَّد تلقائياً من packages/db/sql/030_triggers_turnover_engine.sql
-- لا تحرّر هذا الملف — حرّر المصدر ثم: npm run supabase:migrations --workspace=@foumn/db

-- 030_triggers_turnover_engine.sql — "Turnover Engine": one turnover_task
-- per confirmed booking, kept in sync as bookings change.
-- Spec: "لكل حجز مؤكد تحسب النافذة من تاريخ المغادرة + وقت مغادرة الوحدة
-- إلى القدوم التالي + وقته (أو +24 ساعة)، وتحسب slack_minutes = النافذة −
-- مدة التنفيذ المتوقعة، وتنشئ turnover_task بنوع turnover (أو deep بعد
-- إقامة ≥7 ليالٍ)، وتعيد حساب نافذة المهمة السابقة عند إدراج أو إلغاء
-- الحجز التالي."
--
-- All times are computed in Asia/Riyadh (the spec's timezone for every
-- window calculation) then stored as timestamptz.
--
-- ⟨rev-06⟩ جرد `SECURITY DEFINER` في هذا الملف — **دالّتان**، كلتاهما
-- `set search_path = public, pg_temp`:
--   1. fn_recompute_task_for_booking(uuid)
--   2. fn_bookings_turnover_engine()
-- والثلاث الباقيات (fn_expected_execution_minutes · fn_task_kind_for_stay ·
-- fn_price_turnover_task) تعمل بصلاحيات **المُستدعي** عمداً، فلا ينطبق عليها
-- rev-06؛ وحين تُنادى من المسار الحيّ (المُشغّل أعلاه، أو fn_create_manual_task
-- في 020) ترث `search_path` المُحصَّن من الدالة المُستدعية.
-- ⚠️ عند إضافة دالة SECURITY DEFINER جديدة هنا: ارفع العدد أعلاه وأضف
-- `, pg_temp`.
--
-- ⟨fnw-01⟩ ومن الدالّتين، `fn_recompute_task_for_booking` وحدها تكتب عموداً
-- يحرسه 010 (`turnover_tasks.status`)، فهي وحدها تمنح تصريح كتابة —
-- `perform fn_grant_row_write('turnover_tasks', <id>)` في السطر الملاصق
-- لكل UPDATE، لا في رأس الدالة. `fn_bookings_turnover_engine` لا تكتب شيئاً
-- بنفسها (تنادي الأولى مرّتين) فلا تمنح شيئاً: امتياز بلا حاجة هو ما تسرّب
-- أصلاً. ⚠️ ولا `set_config('app.fn_write', ...)` في جسم أيّ دالة بعد اليوم
-- (محليّ بالمعاملة ⇒ يبقى إلى نهاية الطلب). الآلية في رأس `sql/010`.

-- ══════════════════════════════════════════════════════════════════════
-- ⟨price-01⟩ سعر الأساس للدفع-عند-الطلب — العمود وصفوفه المرجعية
-- ══════════════════════════════════════════════════════════════════════
-- المصدر الرسمي لشكل الجدول هو `src/schema/billing.ts` (drizzle)، وهذه
-- الجملة **شبكة أمان** لا مصدر ثانٍ: هذا الملف نفسه يُركّب مُشغّل الدوران،
-- و`fn_price_turnover_task` أدناه صارت **ترفض** التسعير بلا سعر أساس. فلو
-- طُبّق هذا الملف على النسخة الحيّة قبل `drizzle-kit push` لتوقّفت مزامنة
-- التقويم كلّها بخطأ «عمود غير موجود» — إسقاط تشغيلي بسبب ترتيب خطوتين.
-- الجملتان أدناه تجعلان الملف مكتفياً بذاته، وتصيران بلا أثر بعد أول تطبيق
-- (`if not exists` ⇒ لا خطأ في التشغيل الثاني، والقيود تأتي من drizzle).
--
-- ⚠️ العمود يقبل NULL عمداً: الجدول يحمل بيانات على النسخة الحيّة، وعمود
-- NOT NULL بلا default يفشل فوراً؛ و`default` هنا يعني «سعر واحد لكل
-- الأنواع» — وهو بعينه الخلل المُراد إنهاؤه. وصفّ نوع وحدة بلا سعر أساس
-- (NULL) يبقى ممكناً في المخطط، و`fn_price_turnover_task` ترفض عليه صراحةً
-- وتسمّي نوع الوحدة — لا تسقط إلى صفر.
-- ⟨price-02⟩ الصفّ العام (`unit_type is null`) لم يعد له وجود بعد هذا الملف:
-- رسومه تُرحَّل إلى صفوف الأنواع ثم يُحذف (انظر الجمل الثلاث بعد الإدراج).
alter table price_book add column if not exists payg_price_halalas integer;

comment on column price_book.payg_price_halalas is
  'سعر أساس دوران واحد لهذا النوع من الوحدات، بالهللة وشاملاً ضريبة 15٪ — للوحدات بلا باقة شهرية. بُعده نوع الوحدة **وحده**: لا بُعد لنوع المهمة (deep/manual تُسعَّر بنفس الرقم) — بند مفتوح في tasks.md. NULL لا يعني صفراً: fn_price_turnover_task ترفض وتسمّي نوع الوحدة ⟨price-01⟩.';

-- صفوف مرجعية للأنواع الأربعة. **بيانات تشغيل لا بذر تطوير**: بدونها يرفض
-- المُسعِّر كل مهمة على النسخة الحيّة (11 مهمة ومُشغّل حيّ عليها اليوم)، و
-- `src/seed.ts` لا يُعاد تشغيله على نسخة مأهولة — فهو يُدرج بلا شروط.
-- الشروط هنا تجعل الجملة:
--   • لا تُكرّر صفّاً موجوداً (`not exists` على نوع الوحدة بسعر أساس)،
--   • لا تدهس سعراً عدّلته العمليات — الجدول مُصمَّم ليُحدَّث من لوحة
--     العمليات بلا إصدار جديد (docs/product/02-pricing.md).
--
-- ⟨price-02⟩ الرسوم (استعجال/موسم/سلّم) تُنقل من الصفّ العام **ترحيلاً لمرة
-- واحدة**، لا لقطةً صامتة: الصفّ العام يُحذف في الجملة التي تلي مباشرةً،
-- فلا يبقى مصدر ثانٍ يمكن أن ينحرف عنه. (قبل هذا التغيير كانت الجملة تنسخ
-- الرسوم وتُبقي الصفّ العام قائماً بينما `fn_price_turnover_task` تقرأ
-- **صفّاً واحداً** يحجبه — فكان كل تعديل لاحق من لوحة العمليات على الصفّ
-- العام لا يُطبَّق على أيّ عقار، بصمت وبلا خطأ.)
--
-- الأرقام (شاملة الضريبة، بالهللة): مرساتها `plans.payg_price_halalas`
-- للاستوديو (7000 = 70.00 ر.س) وهو ما يثبّته عقد
-- `openspec/changes/0003-runtime-integrity/specs/billing-and-vat/spec.md`
-- نصّاً، وسلّم متصاعد بحجم الوحدة فوقه. ⚠️ `docs/product/02-pricing.md`
-- يذكر سلّماً أدنى (49/59/75 ر.س) وهو مُعلَّم فيه صراحةً كتقدير ما-قبل-
-- الأسبوع-صفر؛ العقد أعلى منه مرتبةً، والأرقام تُراجَع بعد W0.
insert into price_book (
  unit_type, payg_price_halalas, kit_price_halalas, urgent_fee_halalas,
  season_pct, cancellation_ladder
)
select
  t.unit_type,
  t.payg,
  coalesce(g.kit_price_halalas, 2500),
  coalesce(g.urgent_fee_halalas, 3000),
  coalesce(g.season_pct, 0),
  coalesce(
    g.cancellation_ladder,
    '[{"hoursBefore":24,"feePct":0},{"hoursBefore":6,"feePct":50},{"hoursBefore":0,"feePct":100}]'::jsonb
  )
from (values
  ('studio'::unit_type,  7000),
  ('1br'::unit_type,     8000),
  ('2br'::unit_type,     9000),
  ('3br'::unit_type,    11000)
) as t(unit_type, payg)
left join lateral (
  select pb.kit_price_halalas, pb.urgent_fee_halalas, pb.season_pct, pb.cancellation_ladder
  from price_book pb
  where pb.unit_type is null
  order by pb.valid_from desc
  limit 1
) g on true
where not exists (
  select 1 from price_book pb2
  where pb2.unit_type = t.unit_type
    and pb2.payg_price_halalas is not null
);

-- ⟨price-02⟩ الرسوم التي لم تنقلها الجملة أعلاه: صفّ نوع وحدة أُنشئ من قبل
-- (يدوياً أو من بذر أقدم) وما زال على **قيم الإنشاء** — رسوم صفر وسلّم إلغاء
-- فارغ — كان سيفقد رسوم الصفّ العام عند حذفه بعد قليل. الشرط «القيم الثلاث
-- كلّها على قيمة الإنشاء» شرط **ترحيل لمرة واحدة**، لا قاعدة قراءة: مسار
-- التسعير أدناه لا يعرف إرثاً ولا يُفسّر الصفر بأنه «غير مضبوط».
-- idempotent: بعد أول تطبيق تصير القيم غير-افتراضية فلا تُطابق الشرط، وبعد
-- حذف الصفّ العام لا تجد الجملة مصدراً فتُحدِّث صفر صفوف.
update price_book pb
set kit_price_halalas   = g.kit_price_halalas,
    urgent_fee_halalas  = g.urgent_fee_halalas,
    season_pct          = g.season_pct,
    cancellation_ladder = g.cancellation_ladder
from (
  select kit_price_halalas, urgent_fee_halalas, season_pct, cancellation_ladder
  from price_book
  where unit_type is null
  order by valid_from desc
  limit 1
) g
where pb.unit_type is not null
  and pb.urgent_fee_halalas = 0
  and pb.kit_price_halalas = 0
  and pb.cancellation_ladder = '[]'::jsonb;

-- ⟨price-02⟩ وهنا تُحسم الدلالة صراحةً: **صفوف الأنواع هي المصدر الوحيد**،
-- والصفّ العام (`unit_type is null`) يُحذف.
-- لماذا الحذف لا الإرث: الإرث الحقيقي (`coalesce` من صفّ النوع ثم العام) غير
-- قابل للتعبير على هذا الجدول — أعمدة الرسوم `NOT NULL DEFAULT 0` (انظر
-- `src/schema/billing.ts`)، فـ«صفر» و«غير مضبوط» قيمة واحدة، وأي إرث يُبنى
-- على «الصفر يعني ورّث» هو عين الانحراف الصامت الذي نُنهيه هنا. بعد هذه
-- الجملة: صفّ واحد لكل نوع وحدة، كل عمود فيه حيّ يُقرأ فعلاً، وكل تعديل من
-- لوحة العمليات يُطبَّق على النوع الذي عُدّل — وهذا ما يثبّته
-- `tests/pgtap/040_pricing.sql` (القسم 5: «الصفّ العام لا يُسعِّر شيئاً»).
-- الثمن المقبول والمعلَن: تعديل رسم الاستعجال لكل الأنواع صار أربعة تعديلات
-- لا واحداً — أربعة تعديلات **تُطبَّق** خير من واحد لا يُطبَّق.
-- ⚠️ صفّ عام يُدرَج بعد اليوم يبقى بلا أثر: لا يُقرأ ولا يُسعِّر. لم يُوضَع
-- مُشغّل يرفض إدراجه لأن `tests/pgtap/031_function_hardening.sql` يبني عليه
-- حالة «لا مصدر سعر إطلاقاً» — بند مفتوح: قيد جدول يمنع إعادة إنشائه.
do $$
declare
  v_deleted integer := 0;
begin
  delete from price_book where unit_type is null;
  get diagnostics v_deleted = row_count;
  if v_deleted > 0 then
    raise notice
      '[030] ⟨price-02⟩ حُذف % صفّ تسعير عام (unit_type is null) بعد ترحيل رسومه إلى صفوف الأنواع — صفوف الأنواع هي المصدر الوحيد للسعر والرسوم.',
      v_deleted;
  end if;
end $$;

-- ⟨price-02⟩ عمود ميّت مُعلَّم بوضوح: سعر الحقيبة لم يعد يُقرأ من هنا
-- إطلاقاً. مصدره الوحيد `kits.price_halalas` عبر `properties.default_kit_id`
-- — وهو الصفّ نفسه الذي يُثبَّت في `turnover_tasks.kit_id` وتُخصم منه
-- المستهلكات في 040، فلا يمكن أن يُفوتَر سعر حقيبة غير الحقيبة المُسلَّمة.
comment on column price_book.kit_price_halalas is
  '⚠️ لا يُقرأ في التسعير بعد ⟨price-02⟩: سعر الحقيبة مصدره الوحيد kits.price_halalas عبر properties.default_kit_id (نفس الحقيبة التي تُثبَّت في turnover_tasks.kit_id وتُخصم في 040). باقٍ هنا للتوافق التاريخي فقط — بند مفتوح: إسقاط العمود من src/schema/billing.ts.';

-- Expected two-worker execution time — pinned here as the spec's own
-- baseline (90-120 min); tune post-pilot. TODO(M2): make this a
-- price_book/plan input instead of a hardcoded constant once execution
-- data exists.
create or replace function fn_expected_execution_minutes(p_kind task_kind)
returns integer language sql immutable as $$
  select case p_kind when 'deep' then 180 else 120 end;
$$;

-- Deep-clean threshold: a stay of >= 7 nights auto-generates a `deep` task.
create or replace function fn_task_kind_for_stay(p_checkin date, p_checkout date)
returns task_kind language sql immutable as $$
  select case when (p_checkout - p_checkin) >= 7 then 'deep'::task_kind else 'turnover'::task_kind end;
$$;

-- Pins price_* and partner_share_pct from price_book/plans at creation
-- time — never recomputed retroactively (spec: "price_* (مثبتة)").
-- TODO(M2): season_pct compounding, subscription-included-turnover
-- decrementing, and per-district price_book rows are intentionally not
-- modeled yet; this picks the closest-matching single price_book/plan row.
--
-- ⟨price-01⟩ ما تغيّر ولماذا — مُقاس على النسخة الحيّة (2026-09-20):
--   كان السطر `v_base := v_price.urgent_fee_halalas` هو كل مصدر سعر الأساس
--   خارج الاشتراكات. و`subscriptions` صفر صفوف، فكل وحدة تسقط هنا. النتيجة:
--   المهام الإحدى عشرة كلّها أساسها 30.00 ر.س رغم اختلاف الأنواع الأربعة،
--   ومهمة قصيرة المهلة بحقيبة تُفوتَر 30.00 + 30.00 + 25.00 = 85.00 ر.س —
--   رسوم الاستعجال **مرتين**: مرة متنكّرة كأساس ومرة كرسم.
--   صارت الآن: الأساس من `price_book.payg_price_halalas` لصفّ نوع الوحدة،
--   ورسوم الاستعجال تُضاف **مرة واحدة** في موضعها وحده، والغياب **يرفع
--   خطأً يسمّي نوع الوحدة** بدل السقوط الصامت إلى صفر أو إلى رسم الاستعجال
--   (عقد `specs/billing-and-vat/spec.md`: "Pricing fails loudly when no
--   published rate matches, and never falls back to zero").
--
-- ⟨price-02⟩ مصدر سعر الحقيبة: `kits.price_halalas` عبر
--   `properties.default_kit_id` — **لا** `price_book.kit_price_halalas`.
--   السبب مالي مباشر: البذر يعرّف «حقيبة عائلية» لنوع 3br بـ4500 هللة بينما
--   صفوف `price_book` كلها تحمل 2500، وقراءة السعر من الجدول الخاطئ كانت
--   تُفوتر 25.00 ر.س عن حقيبة سعرها 45.00 — نقص 20.00 ر.س في كل دوران على
--   تلك الوحدة. والحقيبة المقروء سعرها هي بعينها الحقيبة التي تُثبَّت في
--   `turnover_tasks.kit_id` وتُخصم من مخزون الشريك في 040، فالمُفوتَر
--   والمُسلَّم صفّ واحد لا صفّان يمكن أن ينحرفا.
--
-- ⚠️ حدّ معلوم ومعلَن — **لا بُعد لنوع المهمة**: سعر الأساس هنا بُعده نوع
--   الوحدة وحده. مهمة `deep` بلا باقة تُسعَّر بنفس رقم الدوران العادي رغم أن
--   `fn_expected_execution_minutes` تقدّر لها 180 دقيقة مقابل 120، ورغم أن
--   المشترك يدفع `plans.deep_price_halalas`. وعقد `specs/billing-and-vat`
--   ينصّ على "the published rate for that unit type **and task type**" —
--   فالتغطية ناقصة هنا عمداً، بند مفتوح في `tasks.md`. لا رسالة رفض ولا
--   تعليق في هذا الملف يزعم غير ذلك: كل رسالة تسمّي **نوع الوحدة** وتطلب
--   صفّاً لنوع الوحدة، ولا تدّعي مطابقةً على نوع المهمة.
--
-- ملاحظة على الضريبة: كل مبلغ هنا integer بالهللة و**شامل** ضريبة 15٪ كما
-- دخل `price_book`/`plans`/`kits`. هذه الدالة تجمع مبالغ شاملة ولا تضرب في
-- نسبة ضريبة إطلاقاً — استخراج الضريبة من داخل الإجمالي يحدث عند الفوترة (040).
create or replace function fn_price_turnover_task(
  p_property properties, p_kind task_kind, p_slack_minutes integer
)
returns table (base_halalas integer, kit_halalas integer, urgent_fee_halalas integer, total_halalas integer, partner_share_pct integer)
language plpgsql as $$
declare
  v_price price_book;
  v_plan plans;
  v_base integer := 0;
  v_kit integer := 0;
  v_kit_price integer;
  v_urgent integer := 0;
  v_share integer := 70; -- TODO(M2): source the platform-wide fallback share from config, not a literal.
begin
  -- ⟨price-02⟩ صفّ **نوع الوحدة وحده**. لا `unit_type is null` في الشرط: لا
  -- يوجد صفّ عام بعد اليوم (تُحذفه جملة الترحيل أعلاه)، وأي صفّ عام يُدرَج
  -- لاحقاً لا يُسعِّر شيئاً — وهذا مكتوب هنا صراحةً بدل أن يُستنتَج من ترتيب
  -- `order by` يحجب صفّاً بصمت.
  -- ⚠️ التوافق مع `fn_price_book_base_halalas` (sql/020) — حارس ما-قبل-
  -- الإنشاء في `fn_create_manual_task`: ترتيبه هناك
  -- (`unit_type is null or unit_type = $1` ثم `order by (unit_type is not
  -- null) desc`) يُقدّم صفّ نوع الوحدة، فهو يختار **الصفّ نفسه** الذي تختاره
  -- هذه الدالة كلما وُجد صفّ للنوع — وبعد حذف الصفّ العام لا يبقى فرق
  -- إطلاقاً. أيّ تعديل هنا ⇒ راجع هناك قبل الدمج.
  select * into v_price from price_book
  where unit_type = p_property.unit_type
  order by valid_from desc
  limit 1;

  select pl.* into v_plan
  from subscriptions s join plans pl on pl.id = s.plan_id
  where s.property_id = p_property.id
    and s.period = date_trunc('month', now() at time zone 'Asia/Riyadh')::date
  order by s.period desc
  limit 1;

  if v_plan.id is not null then
    -- باقة شهرية فعّالة: الأساس من `plans`، وأعمدته NOT NULL فالمصدر مضمون.
    -- أساس صفر هنا مشروع: الدوران داخل حصّة الباقة والمضيف دفع شهرياً.
    v_share := v_plan.partner_share_pct;
    v_base := case
      when p_kind = 'deep' then v_plan.deep_price_halalas
      when v_plan.included_turnovers > coalesce((select turnovers_used from subscriptions s2 where s2.property_id = p_property.id and s2.period = date_trunc('month', now() at time zone 'Asia/Riyadh')::date), 0)
        then 0
      else v_plan.overage_price_halalas
    end;
  else
    -- ── مسار الدفع-عند-الطلب ──────────────────────────────────────────
    -- ثلاث حالات غياب، ولكلٍّ رسالتها: الرسالة الغامضة تُقرأ كخلل في
    -- المزامنة لا كنقص في جدول الأسعار، فتضيع ساعات قبل بلوغ السبب.
    -- ⚠️ الرسائل الثلاث تسمّي **نوع الوحدة** وتطلب صفّاً لنوع الوحدة، ولا
    -- تزعم أن `price_book` يُطابق على نوع المهمة: لا بُعد لنوع المهمة في
    -- سعر الأساس اليوم (بند مفتوح في tasks.md). `%` الخاصة بـ`p_kind` سياق
    -- للمشغّل — «أيّ مهمة تعطّلت» — لا ادّعاء تغطية.
    if v_price.id is null then
      raise exception
        'no price_book row covers unit_type % — cannot price a % task for property %: insert a price_book row for unit_type % with payg_price_halalas set (VAT-inclusive halalas); refusing to price at 0 or at the urgency surcharge',
        p_property.unit_type, p_kind, p_property.id, p_property.unit_type
        using errcode = '22023';
    end if;

    if v_price.payg_price_halalas is null then
      raise exception
        'the price_book row pricing selects for unit_type % leaves payg_price_halalas null — cannot price a % task for property %: that row carries fees only (urgency/season/cancellation), not a base price; set payg_price_halalas on the price_book row for unit_type %; refusing to price at 0 or at the urgency surcharge',
        p_property.unit_type, p_kind, p_property.id, p_property.unit_type
        using errcode = '22023';
    end if;

    if v_price.payg_price_halalas <= 0 then
      raise exception
        'the price_book row pricing selects for unit_type % has payg_price_halalas = % — cannot price a % task for property % for free; set a positive VAT-inclusive halala amount',
        p_property.unit_type, v_price.payg_price_halalas, p_kind, p_property.id
        using errcode = '22023';
    end if;

    v_base := v_price.payg_price_halalas;
  end if;

  -- ⟨price-02⟩ الحقيبة تُضاف **حين تكون مطلوبة فقط**، وسعرها من صفّ الحقيبة
  -- نفسه (`kits.price_halalas`) لا من `price_book`: مصدر واحد للسعر، هو
  -- الصفّ الذي يُثبَّت في `turnover_tasks.kit_id` ويُخصم من المخزون عند
  -- الإتمام. وكان سعر `price_book` يُفوتر 2500 عن «حقيبة عائلية» سعرها 4500.
  -- لا يشترط وجود صفّ تسعير للوحدة: مسار الاشتراك يمرّ من هنا أيضاً، وحقيبة
  -- مُسلَّمة تُحاسَب سواء أكان للوحدة صفّ `price_book` أم باقة.
  if p_property.default_kit_id is not null then
    select k.price_halalas into v_kit_price from kits k where k.id = p_property.default_kit_id;

    -- `properties.default_kit_id` مفتاح أجنبي بـ`on delete set null`، فغياب
    -- الصفّ هنا يعني أن التسعير **لا يرى** الحقيبة (RLS مثلاً) لا أنها بلا
    -- سعر. الصفر الصامت هنا = حقيبة تُسلَّم مجاناً في كل دوران.
    if not found then
      raise exception
        'property % has default_kit_id % but pricing cannot read that kits row — refusing to price a delivered consumables kit at 0: restore the kit row or clear properties.default_kit_id',
        p_property.id, p_property.default_kit_id
        using errcode = '22023';
    end if;

    v_kit := v_kit_price;
  end if;

  -- ⟨price-01⟩ الموضع **الوحيد** الذي تدخل فيه رسوم الاستعجال السعر. لا
  -- تكون أساساً ولا تُطوى داخله، فلا يمكن أن تُحتسب مرتين مهما كان المسار.
  if v_price.id is not null and p_slack_minutes < 180 then
    v_urgent := v_price.urgent_fee_halalas;
  end if;

  return query select v_base, v_kit, v_urgent, (v_base + v_kit + v_urgent), v_share;
end;
$$;

-- Creates or updates the turnover_task for one booking. Idempotent: a live
-- ROOT (non-cancelled, parent_task_id is null) task for booking_id is
-- updated in place, never duplicated — enforced by the partial unique index
-- `turnover_tasks_booking_live_uq` (src/schema/task.ts) and handled, not
-- merely tripped over, by the `on conflict do nothing` below ⟨task-01⟩.
-- ⟨rev-06⟩ `search_path = public, pg_temp` لا `public` وحدها: حين لا يُذكر
-- `pg_temp` صراحةً يبحثه Postgres **أوّلاً** (قبل pg_catalog) عند حلّ أسماء
-- الجداول والأنواع، ودور التطبيق `foumn_app` يملك إنشاء جداول مؤقّتة — فمن
-- يُنفّذ SQL حرّاً يزرع `pg_temp.turnover_tasks` فتلتقطه هذه الدالة وهي تعمل
-- بصلاحيات المالك. ذكره **آخراً** يجعله يُبحث أخيراً بدل أوّلاً.
--
-- ⟨fnw-01⟩ كان في جسم هذه الدالة `perform set_config('app.fn_write','on',true)`
-- مرّة واحدة قرب رأسها، وهو محليّ **بالمعاملة** لا بالجملة: فمزامنة تقويم
-- واحدة تمرّ من هنا كانت تترك حارسَي الأعمدة في 010 معطَّلين إلى نهاية معاملة
-- الطلب. وهذه الدالة أسوأ من غيرها في ذلك الباب — لها **أربعة مخارج** بعد
-- ذلك السطر (حجز غير مؤكّد، عقار مفقود، مهمة قائمة، النهاية)، فإعادة العلم
-- يدوياً قبل كل `return` كانت أربعة مواضع أيٌّ منها يُبقي الثقب إن نُسي.
--
-- صار المنح **ملاصقاً للكتابة** ويسمّي صفّها: فالمخارج الأربعة لا تعني
-- شيئاً — ما لم تقع كتابة محروسة لا يُمنح شيء، وما مُنح يستهلكه الحارس
-- لحظة قبوله. وفرع الإدراج أدناه لا يمنح شيئاً أصلاً (الحرّاس
-- `before update` ولا يرون الإدراج). التفصيل الكامل: رأس `sql/010`.
create or replace function fn_recompute_task_for_booking(p_booking_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_booking bookings;
  v_property properties;
  v_next_checkin date;
  v_window_start timestamptz;
  v_window_end timestamptz;
  v_slack integer;
  v_kind task_kind;
  v_existing turnover_tasks;
  v_price record;
begin
  select * into v_booking from bookings where id = p_booking_id;
  if not found then
    return;
  end if;

  -- ⟨task-01⟩ `parent_task_id is null` شرط أساسي لا تجميل: مهمة إعادة
  -- التنظيف (`reclean`) التي تُنشئها `fn_resolve_dispute` تحمل **booking_id
  -- الأب نفسه**، فبدون هذا الشرط تُقرأ كـ«مهمة قائمة» للحجز. الأثر: حجز
  -- أُلغيت مهمته الجذرية ثم أُعيد تأكيده لا تُنشأ له مهمة جديدة (الابن
  -- يحجبها)، وإلغاء الحجز يُلغي **ابن إعادة التنظيف** بدل الجذر.
  -- والشرط هنا مطابق حرفاً بحرف لشرط الفهرس الفريد
  -- `turnover_tasks_booking_live_uq` (src/schema/task.ts):
  --   booking_id is not null and parent_task_id is null and status <> 'cancelled'
  -- تطابقهما هو ما يجعل `on conflict` أدناه يلتقط ما تفوته هذه القراءة، ولا
  -- شيء غيره. أي انحراف بينهما يعيد فتح الثقب نفسه من الطرف الآخر.
  select * into v_existing from turnover_tasks
  where booking_id = p_booking_id
    and parent_task_id is null
    and status <> 'cancelled'
  limit 1;

  if v_booking.status <> 'confirmed' then
    -- block_pending never had a task; a cancelled booking cancels its task.
    if v_existing.id is not null and v_booking.status = 'cancelled' then
      perform fn_grant_row_write('turnover_tasks', v_existing.id);
      update turnover_tasks set status = 'cancelled', updated_at = now() where id = v_existing.id;
      perform fn_append_task_event(v_existing.id, 'cancelled', current_app_user(), jsonb_build_object('reason', 'booking_cancelled'));
    end if;
    return;
  end if;

  select * into v_property from properties where id = v_booking.property_id;
  if not found then
    return;
  end if;

  v_window_start := (v_booking.checkout_date::timestamp + v_property.checkout_time) at time zone 'Asia/Riyadh';

  select min(b.checkin_date) into v_next_checkin
  from bookings b
  where b.property_id = v_booking.property_id
    and b.status = 'confirmed'
    and b.checkin_date >= v_booking.checkout_date
    and b.id <> v_booking.id;

  if v_next_checkin is not null then
    v_window_end := (v_next_checkin::timestamp + v_property.checkin_time) at time zone 'Asia/Riyadh';
  else
    v_window_end := v_window_start + interval '24 hours';
  end if;

  v_kind := fn_task_kind_for_stay(v_booking.checkin_date, v_booking.checkout_date);
  v_slack := greatest(0, extract(epoch from (v_window_end - v_window_start))::integer / 60 - fn_expected_execution_minutes(v_kind));

  if v_existing.id is not null then
    -- "العرض المقبول يبقى مع الشريك مع إشعار بالموعد": once a partner has
    -- accepted (or moved further), don't silently rewrite the window —
    -- just record the change for ops/partner visibility.
    if v_existing.status in ('scheduled', 'offered') then
      -- النافذة ليست عموداً محروساً، لكن الحارس مشغّل على **الجدول** فيفحص
      -- كل UPDATE عليه. والمنح هنا يُستهلك بهذه الكتابة نفسها، فلا يبقى.
      perform fn_grant_row_write('turnover_tasks', v_existing.id);
      update turnover_tasks
      set window_start = v_window_start, window_end = v_window_end, slack_minutes = v_slack, kind = v_kind, updated_at = now()
      where id = v_existing.id;
      perform fn_append_task_event(v_existing.id, 'window_recomputed', current_app_user(), jsonb_build_object('window_start', v_window_start, 'window_end', v_window_end));
    else
      perform fn_append_task_event(v_existing.id, 'booking_window_changed', current_app_user(), jsonb_build_object('suggested_window_start', v_window_start, 'suggested_window_end', v_window_end));
    end if;
    return;
  end if;

  select * into v_price from fn_price_turnover_task(v_property, v_kind, v_slack);

  -- ⟨task-01⟩ القراءة أعلاه بلا قفل، وهي كذلك عمداً: مزامنتا تقويم متزامنتان
  -- لنفس الحجز تريان كلتاهما «لا مهمة بعد». الفهرس الفريد
  -- `turnover_tasks_booking_live_uq` يمنع الصفّ المكرّر، لكن منعه وحده كان
  -- يعني أن **المزامنة الثانية تنفجر بـ23505** بدل أن تتعامل مع السباق:
  -- مُشغّل `bookings` يُجهض، فتفشل مزامنة التقويم كلّها بسبب حجز واحد سبقها
  -- إليه غيرها بأجزاء من الثانية. `on conflict do nothing` يُكمل الآلية:
  -- الخاسر في السباق لا يُدرج ولا يُخطئ.
  -- ⚠️ `on conflict do nothing` بلا تحديد الفهرس (بلا arbiter) عمداً: تحديده
  -- يتطلّب وجود الفهرس وقت التنفيذ، ولو طُبّق هذا الملف قبل `drizzle-kit
  -- push` لتوقّفت مزامنة التقويم كلّها بخطأ «no unique or exclusion
  -- constraint matching the ON CONFLICT specification» — نفس الإسقاط
  -- التشغيلي الذي يحرسه رأس هذا الملف. بلا arbiter: يعمل قبل الفهرس وبعده،
  -- والقيد الوحيد الآخر على الجدول مفتاحه الأساسي (uuid عشوائي).
  insert into turnover_tasks (
    booking_id, property_id, kind, window_start, window_end, slack_minutes, status,
    partner_id, kit_id, price_base_halalas, price_kit_halalas, price_urgent_fee_halalas,
    price_total_halalas, partner_share_pct
  ) values (
    p_booking_id, v_property.id, v_kind, v_window_start, v_window_end, v_slack, 'scheduled',
    v_property.primary_partner_id, v_property.default_kit_id,
    v_price.base_halalas, v_price.kit_halalas, v_price.urgent_fee_halalas, v_price.total_halalas, v_price.partner_share_pct
  )
  on conflict do nothing
  returning * into v_existing;

  if v_existing.id is null then
    -- خسرنا السباق: جلسة أخرى أدرجت المهمة الجذرية الحيّة لهذا الحجز بين
    -- قراءتنا وإدراجنا. نلتقط الفائزة ونخرج بهدوء — المهمة موجودة وحدثها
    -- `created` سُجّل مرة واحدة من الجلسة التي أدرجتها فعلاً.
    select * into v_existing from turnover_tasks
    where booking_id = p_booking_id
      and parent_task_id is null
      and status <> 'cancelled'
    limit 1;

    if v_existing.id is null then
      -- لا إدراج ولا صفّ مرئي: لا يحدث في READ COMMITTED (كل جملة بلقطة
      -- جديدة ترى المُلتزَم). يبقى ممكناً تحت REPEATABLE READ حيث تُعمي
      -- اللقطة الثابتة الجلسة عن صفّ الفائز. خطأ قابل لإعادة المحاولة
      -- (40001) أفضل من حجز يخرج من المزامنة بلا مهمة بصمت.
      raise exception
        'turnover task for booking % was absorbed by the live-task uniqueness constraint yet no live task is visible from this snapshot — refusing to leave the booking without a task; retry the sync (READ COMMITTED)',
        p_booking_id
        using errcode = '40001';
    end if;

    return;
  end if;

  perform fn_append_task_event(v_existing.id, 'created', current_app_user(), jsonb_build_object('booking_id', p_booking_id, 'kind', v_kind));
end;
$$;

-- ⟨rev-06⟩ نفس سبب `pg_temp` أعلاه — ودالة المُشغّل أخطر: تعمل بصلاحيات
-- المالك على **كل** إدراج أو تحديث في `bookings`.
create or replace function fn_bookings_turnover_engine() returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_prev_booking_id uuid;
begin
  perform fn_recompute_task_for_booking(new.id);

  -- The booking immediately before this one (by checkout date) may need
  -- its task's window_end recomputed now that this booking exists/changed.
  select b.id into v_prev_booking_id
  from bookings b
  where b.property_id = new.property_id
    and b.status = 'confirmed'
    and b.checkout_date <= new.checkin_date
    and b.id <> new.id
  order by b.checkout_date desc
  limit 1;

  if v_prev_booking_id is not null then
    perform fn_recompute_task_for_booking(v_prev_booking_id);
  end if;

  return new;
end;
$$;

drop trigger if exists trg_bookings_turnover_engine on bookings;
create trigger trg_bookings_turnover_engine
  after insert or update on bookings
  for each row execute function fn_bookings_turnover_engine();
