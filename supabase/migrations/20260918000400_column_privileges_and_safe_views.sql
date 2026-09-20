-- مولَّد تلقائياً من packages/db/sql/011_column_privileges_and_safe_views.sql
-- لا تحرّر هذا الملف — حرّر المصدر ثم: npm run supabase:migrations --workspace=@foumn/db

-- 011_column_privileges_and_safe_views.sql
--
-- هذا الملف هو **كل** ما يملكه دور التطبيق: الدور نفسه، وكل منحة، وكل عرض آمن.
-- ملف السياسات (010) صار سياسات بحتة بلا منحة واحدة ⟨rgr-11⟩ — والسبب في آخر
-- هذا الرأس.
--
-- يسدّ ثغرتين حقيقيتين اكتُشفتا بالاختبار الفعلي على Postgres 16، لا بالقراءة:
--
--   1. 🔴 تسريب بين المستأجرين. العرضان partner_visible_tasks و
--      partner_safe_properties كانا بلا فلترة داخلية، وكانا يُنشآن بصلاحيات
--      المالك (السلوك الافتراضي في Postgres) فيتجاوزان RLS تماماً. اختبار
--      حقيقي بدور foumn_app متقمّصاً «نقاء شبكة» أعاد **11 مهمة تخصّ شريكين
--      مختلفين**. هذا أخطر صنف خلل في نظام متعدد المستأجرين.
--
--   2. 🔴 سعر المضيف الكامل مكشوف للشريك. RLS يفلتر الصفوف لا الأعمدة، و
--      010 كان يمنح `select` على كل الجداول لدور التطبيق. فالشريك الذي يستعلم
--      من turnover_tasks مباشرة كان يقرأ price_total_halalas — اختبار حقيقي
--      أعاد 6 مهام بأعلى سعر 8500 هللة. الوثيقة (القسم 07، جدول الصلاحيات)
--      تنصّ صراحةً أن الشريك **لا يرى أبداً** «سعر المضيف الكامل (يرى نصيبه)».
--
-- لماذا لم نُسقط سياسات الشريك/العامل على الجداول الأساسية بدل ذلك: سياسات
-- task_events و task_photos و checklist_results تستعلم من turnover_tasks و
-- properties بصلاحيات المُستعلِم، فإسقاطها يقطع وصول الشريك والعامل إلى
-- الصور وقائمة التحقق. الحل هنا يترك تلك السياسات كما هي.
--
-- لماذا لم نستخدم منح على مستوى الأعمدة لكل دور: الأدوار الأربعة (مضيف،
-- شريك، عامل، عمليات) تتشارك **دور قاعدة بيانات واحداً** (foumn_app)،
-- والتمييز بينها عبر app.role داخل المعاملة. فامتيازات الأعمدة لا تستطيع
-- التمييز بينها. لذلك: نسحب الأعمدة الحساسة من الدور كلياً، ونكشفها عبر
-- مسار واحد مُصرّح به يحمل فحص الصلاحية بداخله.
--
-- ── ما تغيّر في 0003 (إحكام الأساس التشغيلي) ────────────────────────────
--
-- ⟨vw-10⟩ `partner_visible_tasks` صار `security_invoker = true`: يُقيَّم
--   بصلاحيات **المستدعي** لا المنشئ، فسياسات RLS على turnover_tasks تسري
--   عليه — بما فيها نافذة «اليوم/الغد» للعامل، التي كان العرض يتخطّاها
--   فيُري العامل مهمة بعد تسعة أيام لا يراها في القراءة المباشرة. والنافذة
--   مكتوبة في العرض أيضاً: طبقتان لا واحدة.
--
-- ⟨vw-10⟩ وسقط العمود `partner_share_pct` من العرض. كشفُ النسبة **مع**
--   النصيب المحسوب يجعل سعر المضيف الكامل عملية قسمة واحدة
--   (`share × 100 / pct`) — أي أنّ الحاجز الذي بُني في البند 2 أعلاه كان
--   مفتوحاً من الخلف. النصيب يصل الآن عبر fn_task_partner_share_halalas()
--   وحدها، وهي المسار الوحيد الذي يلمس أعمدة السعر لصالح شريك أو عامل.
--
-- ⟨vw-10⟩ و`host_ops_tasks` تبعه: كان قد بقي بصلاحيات منشئه بحجّة أنه
--   «المسار المصرّح به إلى أعمدة السعر»، فبقي نصف العيب قائماً — عرضٌ
--   بصلاحيات المنشئ يتجاوز RLS على turnover_tasks تجاوزاً كاملاً، ويصير
--   شرط الصفوف المكتوب داخله الحاجزَ **الوحيد** بدل أن يكون طبقة فوق
--   السياسات. صار الآن `security_invoker = true` هو أيضاً، وأعمدة السعر
--   تصل عبر fn_task_host_prices() — نفس العلاج، لا استثناء.
--
-- ⟨vw-10⟩ والقسم 8 يفرض القاعدة كتابةً: الملف يفحص كل عروض `public` عند كل
--   تطبيق، ويفشل مغلقاً إن وُجد عرض واحد بلا `security_invoker`. فالعيب لا
--   يعود بسطر منسيّ في عرض رابع.
--
-- ⟨rgr-11⟩ الدور والمنح انتقلت كلها إلى هنا. كان 010 يُنشئ الدور ثم يمنحه
--   `select, insert, update, delete on ALL TABLES IN SCHEMA public` مع
--   `alter default privileges` تغطّي كل جدول يُضاف لاحقاً، ثم يأتي 011
--   ليضيّق. النتيجة: إعادة تشغيل 010 **وحده** على نسخة حيّة تُعيد فتح كل ما
--   أغلقه 011 — المنح العام يعود، والعرضان يعودان بلا فلترة. خطوة نشر يجب
--   ألّا توسّع الوصول كخطوة نحو تضييقه.
--   والمنح نفسه صار **صريحاً لكل جدول تسري عليه سياسة فعلاً**، لا شاملاً:
--   جدول جديد يُضاف بلا سياسة لا يُمنح شيئاً تلقائياً، بل يبقى غير قابل
--   للقراءة حتى تُكتب له قاعدته — وهو ما تطلبه المواصفة صراحةً.

-- ── 0. دور التطبيق ────────────────────────────────────────────────────────
-- منقول من 010 ⟨rgr-11⟩: الدور والمنح في ملف واحد، فمن يقرأ صلاحيات التطبيق
-- يقرأها كلها في مكان واحد، ومن يعيد تطبيق 010 وحده لا يمنح شيئاً.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'foumn_app') then
    create role foumn_app login nosuperuser nocreatedb nocreaterole nobypassrls;
  end if;
end
$$;

comment on role foumn_app is
  'Least-privileged login used by the Next.js server for every request. Set its password out of band (never in SQL/git) and point DATABASE_URL at it, never at the migration/owner role — see the header of sql/010_rls_policies.sql.';

grant usage on schema public to foumn_app;

-- ── 1. إبطال كل منح شامل سابق ⟨rgr-11⟩ ────────────────────────────────────
-- خطوتان لا واحدة:
--   أ. سحب ما مُنح فعلاً على نسخة طُبّق عليها 010 القديم (المنح الشامل يبقى
--      في ACL كل جدول بعد تعديل الملف — تعديل ملف لا يُلغي منحة قائمة).
--   ب. سحب **الامتيازات الافتراضية**: وهي الأخطر، لأنها تعمل في المستقبل —
--      كل جدول يُنشئه دور الهجرة بعدها يُمنح تلقائياً لدور التطبيق، ولو لم
--      تُكتب له سياسة واحدة. جدول بلا RLS + منح تلقائي = مقروء للجميع.
-- الحلقة تتخطّى كائنات الامتدادات (pgtap مثلاً) — ليست ملكنا ولا نغيّر منحها.
do $$
declare
  r record;
  v_count integer := 0;
begin
  if not exists (select 1 from pg_roles where rolname = 'foumn_app') then
    raise notice '[011] الدور foumn_app غير موجود — تخطّي المنح (متوقّع في بيئة اختبار).';
    return;
  end if;

  for r in
    select n.nspname, c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p', 'v', 'm', 'f')
      and not exists (
        select 1 from pg_depend d
        where d.classid = 'pg_class'::regclass and d.objid = c.oid and d.deptype = 'e'
      )
    order by c.relname
  loop
    execute format('revoke all on %I.%I from foumn_app', r.nspname, r.relname);
    v_count := v_count + 1;
  end loop;

  raise notice '[011] سُحبت المنح السابقة عن % علاقة.', v_count;
end
$$;

-- خارج كتلة plpgsql عمداً: `alter default privileges` أمر إداري، والقسم 0
-- أعلاه يضمن وجود الدور. سحبُ امتياز افتراضي غير ممنوح لا يُخطئ.
alter default privileges in schema public
  revoke select, insert, update, delete on tables from foumn_app;
alter default privileges in schema public
  revoke usage, select on sequences from foumn_app;

-- ── 2. منح صريح لكل جدول تسري عليه سياسة ⟨rgr-11⟩ ─────────────────────────
-- الشرط مزدوج: RLS مُفعَّل **و** له سياسة واحدة على الأقل. جدول بـRLS بلا
-- سياسة يرفض كل شيء (فالمنح عليه بلا معنى)، وجدول بلا RLS إطلاقاً يعني
-- قاعدة ناقصة — فلا يُمنح حتى تُكتب. هذا يجعل «جدول جديد بلا قاعدة» يفشل
-- **مغلقاً** بدل أن يُفتح بصمت.
do $$
declare
  r record;
  v_granted integer := 0;
  v_skipped text[] := '{}';
begin
  if not exists (select 1 from pg_roles where rolname = 'foumn_app') then
    return;
  end if;

  for r in
    select n.nspname, c.relname, c.relrowsecurity,
           exists (select 1 from pg_policy p where p.polrelid = c.oid) as has_policy
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')
      and not exists (
        select 1 from pg_depend d
        where d.classid = 'pg_class'::regclass and d.objid = c.oid and d.deptype = 'e'
      )
    order by c.relname
  loop
    if r.relrowsecurity and r.has_policy then
      execute format('grant select, insert, update, delete on %I.%I to foumn_app', r.nspname, r.relname);
      v_granted := v_granted + 1;
    else
      v_skipped := v_skipped || r.relname;
    end if;
  end loop;

  raise notice '[011] مُنح دور التطبيق على % جدولاً ذا سياسة.', v_granted;
  if array_length(v_skipped, 1) is not null then
    raise warning '[011] جداول بلا RLS أو بلا سياسة — لم تُمنح لدور التطبيق ⟨rgr-11⟩: %',
      array_to_string(v_skipped, ', ');
  end if;
end
$$;

-- تسلسلات قائمة فقط (لا امتيازات افتراضية): المخطط كله uuid اليوم، وأي
-- تسلسل يُضاف لاحقاً يحتاج إعادة تطبيق هذا الملف — وهو المطلوب.
grant usage, select on all sequences in schema public to foumn_app;

-- ── 3. المسار الوحيد إلى نصيب الشريك ⟨vw-10⟩ ──────────────────────────────
-- بعد أن صار العرض `security_invoker`، لم يعد بإمكانه قراءة أعمدة السعر:
-- المستدعي (دور التطبيق) مسحوبة منه. فحساب النصيب انتقل إلى دالة
-- SECURITY DEFINER تحمل فحص الصلاحية بداخلها — وهي المكان الوحيد في المخطط
-- الذي يلمس price_total_halalas لصالح شريك أو عامل.
--
-- تُعيد NULL — لا تُصدر خطأً — لمستدعٍ غير مصرّح له، لأنها تُستدعى لكل صف في
-- عرض؛ والفشل هنا مغلق: هوية غائبة ⇒ `current_app_org()` تساوي NULL ⇒
-- المقارنة NULL ⇒ لا صفّ ⇒ NULL.
--
-- `search_path = public, pg_temp` ⟨rev-06⟩: دالة SECURITY DEFINER بلا
-- `pg_temp` قد تُحلّ كائناً زرعه المستدعي في مخططه المؤقّت باسم مطابق.
create or replace function fn_task_partner_share_halalas(p_task_id uuid)
returns integer
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select (t.price_total_halalas * t.partner_share_pct / 100)::integer
  from turnover_tasks t
  where t.id = p_task_id
    and (
      current_app_role() = 'ops'
      or (current_app_role() = 'partner_admin' and t.partner_id = current_app_org())
      or (current_app_role() = 'worker' and t.assigned_worker_id = current_app_org())
    );
$$;

comment on function fn_task_partner_share_halalas(uuid) is
  'نصيب الشريك بالهللات لمهمة واحدة — المسار الوحيد الذي يقرأ price_total_halalas لصالح شريك أو عامل. يفحص الصلاحية بنفسه ويعيد NULL لغير المصرّح له.';

-- PostgreSQL يمنح EXECUTE للعموم افتراضياً على كل دالة جديدة. دالة تقرأ
-- المال بصلاحيات المالك لا تُترك مفتوحة للعموم.
revoke execute on function fn_task_partner_share_halalas(uuid) from public;
grant execute on function fn_task_partner_share_halalas(uuid) to foumn_app;

-- ── 4. العروض الآمنة للشريك والعامل ───────────────────────────────────────
-- `security_invoker = true` (متاح في PG 15+، والنسخة 17.6): العرض يُقيَّم
-- بصلاحيات المستدعي، فسياسات RLS تسري عليه كما تسري على القراءة المباشرة.
-- والفلترة مكتوبة في العرض أيضاً — لا اعتماد على طبقة واحدة.
--
-- `drop view` لا `create or replace`: قائمة الأعمدة تغيّرت (سقط
-- partner_share_pct)، و`create or replace view` لا تستطيع حذف عمود. بلا
-- `cascade` عمداً: لو تعلّق بالعرض شيء لم نعلم به، فليفشل التطبيق بصوت بدل
-- أن يُسقط ذلك الشيء بصمت.
drop view if exists partner_visible_tasks;
create view partner_visible_tasks with (security_invoker = true) as
  select
    t.id, t.booking_id, t.property_id, t.kind, t.parent_task_id,
    t.window_start, t.window_end, t.slack_minutes, t.status,
    t.partner_id, t.assigned_worker_id, t.kit_id, t.linen_sets_used,
    fn_task_partner_share_halalas(t.id) as partner_share_halalas,
    t.pending_upload, t.created_at, t.updated_at
  from turnover_tasks t
  where
    current_app_role() = 'ops'
    or (current_app_role() = 'partner_admin' and t.partner_id = current_app_org())
    or (
      current_app_role() = 'worker'
      and t.assigned_worker_id = current_app_org()
      -- نافذة «اليوم/الغد» بساعة الرياض — نسخة طبق الأصل من
      -- turnover_tasks_worker_select في 010. أي تعديل هناك يُنقل هنا.
      and (t.window_start at time zone 'Asia/Riyadh')::date
        between (now() at time zone 'Asia/Riyadh')::date
            and (now() at time zone 'Asia/Riyadh')::date + 1
    );

comment on view partner_visible_tasks is
  'شكل turnover_tasks الآمن للشريك والعامل: بلا أعمدة السعر وبلا نسبة الشريك، والنصيب عبر fn_task_partner_share_halalas(). security_invoker ⇒ RLS تسري بصلاحيات المستدعي، والفلترة مكرّرة داخل العرض (نافذة اليوم/الغد للعامل). المضيف والعمليات يستخدمان host_ops_tasks.';

drop view if exists partner_safe_properties;
create view partner_safe_properties with (security_invoker = true) as
  select
    p.id, p.org_id, p.label, p.district, p.unit_type,
    p.checkout_time, p.checkin_time, p.access_mode,
    p.linen_mode, p.linen_sets_on_site, p.default_kit_id,
    p.primary_partner_id, p.backup_partner_id, p.checklist_overrides,
    p.created_at, p.updated_at
  from properties p
  where
    current_app_role() = 'ops'
    or (current_app_role() = 'partner_admin'
        and (p.primary_partner_id = current_app_org() or p.backup_partner_id = current_app_org()))
    or (current_app_role() = 'worker'
        and fn_worker_has_task_on_property(p.id, current_app_org()));

comment on view partner_safe_properties is
  'أعمدة properties الآمنة للشريك والعامل — بلا access_secret_encrypted، بصلاحيات المستدعي (RLS سارية) ومفلترة داخل العرض أيضاً. كشف كود الدخول عبر fn_reveal_access_code() وحدها.';

-- ── 5. عرض المضيف والعمليات — يحمل الأسعار ────────────────────────────────
-- ⟨vw-10⟩ كان هذا العرض وحده باقياً بصلاحيات منشئه، والحجّة المكتوبة هنا
-- كانت: «هو المسار المصرّح به إلى أعمدة السعر المسحوبة في القسم 6، فلو صار
-- security_invoker لفشل بـpermission denied for column». نصف الجملة صحيح
-- ونصفها خلط بين مشكلتين:
--
--   • الأعمدة — صحيح: القسم 6 يسحب price_* و partner_share_pct من دور
--     التطبيق، فـ`select t.*` بصلاحيات المستدعي يفشل فعلاً.
--   • الصفوف — خطأ: بقاؤه بصلاحيات المنشئ يعني أن RLS على turnover_tasks
--     **متجاوَز فعلاً** عبره، فشرط الـWHERE أدناه كان الحاجز الوحيد. أي خطأ
--     في ذلك الشرط = تسريب بين المستأجرين بلا شبكة أمان تحته. وهو بالضبط
--     العيب الذي أُصلح في partner_visible_tasks.
--
-- العلاج هو نفسه، لا استثناء: الصفوف تمرّ عبر RLS بصلاحيات المستدعي (وشرط
-- الـWHERE يبقى طبقة ثانية فوقها، لا بديلاً عنها)، والأعمدة المسحوبة تصل عبر
-- دالة SECURITY DEFINER واحدة تحمل فحص الصلاحية بداخلها — تماماً كما تصل
-- حصّة الشريك عبر fn_task_partner_share_halalas().
--
-- ولا يكسر هذا مسار العمليات المشروع: 010 يعرّف turnover_tasks_ops_all
-- (‏`for all using (current_app_role() = 'ops')`) و turnover_tasks_host_select،
-- فالسياسات على الجدول الأساسي تغطّي الدورين أصلاً — الشرط أدناه نسخة طبق
-- الأصل منهما.

-- الحذف أولاً — قبل الدالة: العرض (إن وُجد من تطبيق سابق) يعتمد عليها، و
-- `create or replace function` ترفض تغيير نوع الإرجاع ما دام هناك معتمِد.
-- الحذف بلا `cascade` عمداً: لو تعلّق بالعرض شيء لم نعلم به فليفشل التطبيق
-- بصوت بدل أن يُسقطه بصمت.
drop view if exists host_ops_tasks;

-- أعمدة السعر لمهمة واحدة: المسار المصرّح به الوحيد إليها لصالح المضيف
-- والعمليات، كما أن fn_task_partner_share_halalas() هو المسار الوحيد لصالح
-- الشريك والعامل. تُعيد **صفر صفوف** لمستدعٍ غير مصرّح له، فيعطي الـ
-- `left join` أعمدة NULL بدل خطأ — الفشل مغلق، والعرض لا ينهار لأن صفاً
-- واحداً خرج عن الصلاحية.
--
-- `search_path = public, pg_temp` ⟨rev-06⟩: دالة SECURITY DEFINER بلا
-- `pg_temp` قد تُحلّ كائناً زرعه المستدعي في مخططه المؤقّت باسم مطابق.
--
-- أسماء أعمدة الإرجاع **لا تطابق** أسماء أعمدة الجدول عمداً — نفس عُرف
-- fn_task_worker_card() في 010. أعمدة `returns table` معاملات OUT داخل جسم
-- الدالة، وتسميتها باسم عمود مقروء تجعل أي إشارة غير مؤهَّلة تُرفض بـ
-- «column reference ... is ambiguous». العرض يعيد تسميتها إلى أسماء الجدول.
create or replace function fn_task_host_prices(p_task_id uuid)
returns table (
  base_halalas       integer,
  kit_halalas        integer,
  urgent_fee_halalas integer,
  total_halalas      integer,
  share_pct          integer
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select t.price_base_halalas, t.price_kit_halalas, t.price_urgent_fee_halalas,
         t.price_total_halalas, t.partner_share_pct
  from turnover_tasks t
  where t.id = p_task_id
    and (
      current_app_role() = 'ops'
      or (current_app_role() = 'host_owner'
          and exists (
            select 1 from properties p
            where p.id = t.property_id and p.org_id = current_app_org()
          ))
    );
$$;

comment on function fn_task_host_prices(uuid) is
  'أعمدة السعر ونسبة الشريك لمهمة واحدة — المسار الوحيد الذي يقرأ price_* لصالح المضيف أو العمليات بعد سحبها من دور التطبيق في 011/6. يفحص الصلاحية بنفسه ويعيد صفر صفوف لغير المصرّح له.';

-- PostgreSQL يمنح EXECUTE للعموم افتراضياً على كل دالة جديدة. دالة تقرأ
-- المال بصلاحيات المالك لا تُترك مفتوحة للعموم.
revoke execute on function fn_task_host_prices(uuid) from public;
grant execute on function fn_task_host_prices(uuid) to foumn_app;

-- العرض نفسه (حُذف أعلاه قبل الدالة). `create view` لا
-- `create or replace view`: الأخيرة ترفض تغيير مصدر عمود قائم، وأعمدة السعر
-- انتقلت من `t.*` إلى الـ lateral. وقائمة الأعمدة أدناه نسخة طبق الأصل من
-- ترتيب turnover_tasks الذي كان `t.*` يعطيه (اسماً ونوعاً وترتيباً)، فلا
-- مستهلك ينكسر — والثمن أن عموداً جديداً في الجدول يحتاج إعادة تطبيق هذا
-- الملف ليظهر هنا، وهو ما نريده: عمود جديد يدخل العرض بقرار لا بالصدفة.
create view host_ops_tasks with (security_invoker = true) as
  select
    t.id, t.booking_id, t.property_id, t.kind, t.parent_task_id,
    t.window_start, t.window_end, t.slack_minutes, t.status,
    t.partner_id, t.assigned_worker_id, t.kit_id, t.linen_sets_used,
    pr.base_halalas       as price_base_halalas,
    pr.kit_halalas        as price_kit_halalas,
    pr.urgent_fee_halalas as price_urgent_fee_halalas,
    pr.total_halalas      as price_total_halalas,
    pr.share_pct          as partner_share_pct,
    t.pending_upload, t.created_at, t.updated_at
  from turnover_tasks t
  left join lateral fn_task_host_prices(t.id) pr on true
  where
    current_app_role() = 'ops'
    or (current_app_role() = 'host_owner'
        and exists (
          select 1 from properties p
          where p.id = t.property_id and p.org_id = current_app_org()
        ));

comment on view host_ops_tasks is
  'turnover_tasks بأعمدة السعر، للمضيف (وحداته فقط) وللعمليات. security_invoker ⇒ RLS على turnover_tasks تسري بصلاحيات المستدعي، وشرط الـWHERE طبقة ثانية فوقها. أعمدة السعر تأتي من fn_task_host_prices() لأنها مسحوبة من دور التطبيق. الشريك والعامل يستخدمان partner_visible_tasks.';

-- ── 6. سحب الأعمدة الحساسة من دور التطبيق ─────────────────────────────────
-- بعد هذا لا يستطيع **أي** دور تطبيقي قراءة هذه الأعمدة من الجدول الأساسي،
-- والمسار الوحيد هو العروض والدوال أعلاه. هذا ما يجعل الإصلاح إلزامياً لا
-- اتفاقياً.
-- ⚠️ ترتيب حاسم: في PostgreSQL امتياز SELECT على الجدول كاملاً **يتجاوز** أي
-- سحب على مستوى العمود. المحاولة الأولى هنا كانت `revoke select (cols)` وحدها
-- فلم تُغيّر شيئاً — الاختبار الفعلي أعاد 8500 هللة كما هي. الصحيح: نسحب
-- SELECT على الجدول أولاً، ثم نمنح الأعمدة المسموحة صراحةً.
-- ⚠️ وهذا القسم **يجب** أن يأتي بعد القسم 2: ذاك يمنح الجدول كاملاً، وهذا
-- يضيّقه. عكس الترتيب يمحو التضييق.
--
-- قائمة الأعمدة تُبنى ديناميكياً من information_schema لا يدوياً، حتى لا
-- ينكسر الحاجز بصمت عند إضافة عمود جديد إلى المخطط.
do $$
declare
  v_cols text;
begin
  if not exists (select 1 from pg_roles where rolname = 'foumn_app') then
    raise notice '[011] الدور foumn_app غير موجود — تخطّي المنح (متوقّع في بيئة اختبار).';
    return;
  end if;

  -- turnover_tasks: كل شيء عدا أعمدة السعر ونسبة الشريك
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
    into v_cols
  from information_schema.columns
  where table_schema = 'public' and table_name = 'turnover_tasks'
    and column_name not in (
      'price_base_halalas', 'price_kit_halalas', 'price_urgent_fee_halalas',
      'price_total_halalas', 'partner_share_pct'
    );
  revoke select on turnover_tasks from foumn_app;
  execute format('grant select (%s) on turnover_tasks to foumn_app', v_cols);

  -- properties: كل شيء عدا كود الدخول المشفّر
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
    into v_cols
  from information_schema.columns
  where table_schema = 'public' and table_name = 'properties'
    and column_name <> 'access_secret_encrypted';
  revoke select on properties from foumn_app;
  execute format('grant select (%s) on properties to foumn_app', v_cols);

  -- العروض هي المسار الوحيد إلى الأعمدة المسحوبة
  grant select on partner_visible_tasks  to foumn_app;
  grant select on partner_safe_properties to foumn_app;
  grant select on host_ops_tasks          to foumn_app;
end
$$;

-- ── 7. منح التنفيذ على دوال 010 ⟨rgr-11⟩ ──────────────────────────────────
-- منقولة من 010 مع بقية المنح. الدالتان معرّفتان هناك، وهذا الملف يليه
-- مباشرةً فالترتيب سليم.
grant execute on function fn_worker_has_task_on_property(uuid, uuid) to foumn_app;
grant execute on function fn_task_worker_card(uuid) to foumn_app;

-- تحصين fn_append_task_event يعيش في 020، مباشرةً بعد تعريف الدالة —
-- وضعه هنا يفشل لأن 011 يسبق 020.

-- ── 8. حارس: لا عرض بصلاحيات المنشئ في public ⟨vw-10⟩ ─────────────────────
-- نفس العيب أُصلح في هذا الملف مرتين (partner_visible_tasks ثم
-- host_ops_tasks)، ويكفي لعودته سطرُ `create view` واحد منسيّ بلا
-- `with (security_invoker = true)`: عرض كهذا يُقيَّم بصلاحيات منشئه فيتجاوز
-- RLS بصمت، ولا يظهر في أي اختبار وظيفي لأنه يُرجع **أكثر** مما يجب لا أقل.
-- فبدل الاعتماد على انتباه المراجع، الملف يفحص نفسه عند كل تطبيق ويفشل
-- **مغلقاً**.
--
-- الاستثناء الوحيد: عروض الامتدادات (pgtap يُنشئ tap_funky و
-- pg_all_foreign_keys) — ليست ملكنا ولا نغيّر خياراتها، ونفس فحص pg_depend
-- المستعمل في القسمين 1 و2.
--
-- الصيغة `security_invoker=true` حرفياً: هي ما يكتبه Postgres في reloptions
-- وما يفحصه اختبار pgTAP في tests/pgtap/030_rls_self_update_and_views.sql.
do $$
declare
  v_bad   text[];
  v_total integer;
begin
  select
    coalesce(array_agg(c.relname order by c.relname)
             filter (where not coalesce(c.reloptions, '{}'::text[]) @> array['security_invoker=true']),
             '{}'::text[]),
    count(*)::integer
    into v_bad, v_total
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind = 'v'
    and not exists (
      select 1 from pg_depend d
      where d.classid = 'pg_class'::regclass and d.objid = c.oid and d.deptype = 'e'
    );

  if array_length(v_bad, 1) is not null then
    raise exception
      '[011] ⟨vw-10⟩ عرض بصلاحيات المنشئ يتجاوز RLS: %. أضف with (security_invoker = true). وإن منعتك امتيازات الأعمدة، فالأعمدة المسحوبة تُكشف عبر دالة SECURITY DEFINER تفحص الصلاحية بنفسها (انظر fn_task_host_prices) — لا بترك العرض متجاوِزاً.',
      array_to_string(v_bad, ', ');
  end if;

  raise notice '[011] ⟨vw-10⟩ كل عروض public بصلاحيات المستدعي: % عرضاً.', v_total;
end
$$;
