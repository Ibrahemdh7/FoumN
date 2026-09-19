-- مولَّد تلقائياً من packages/db/sql/011_column_privileges_and_safe_views.sql
-- لا تحرّر هذا الملف — حرّر المصدر ثم: npm run supabase:migrations --workspace=@foumn/db

-- 011_column_privileges_and_safe_views.sql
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
--      010 يمنح `select` على كل الجداول لدور التطبيق. فالشريك الذي يستعلم من
--      turnover_tasks مباشرة كان يقرأ price_total_halalas — اختبار حقيقي أعاد
--      6 مهام بأعلى سعر 8500 هللة. الوثيقة (القسم 07، جدول الصلاحيات) تنصّ
--      صراحةً أن الشريك **لا يرى أبداً** «سعر المضيف الكامل (يرى نصيبه)».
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
-- عروض SECURITY DEFINER تحمل الفلترة بداخلها.

-- ── 1. العروض الآمنة للشريك والعامل ───────────────────────────────────────
-- تبقى SECURITY DEFINER (الافتراضي) عن قصد، لكن الفلترة صارت **داخل العرض**
-- بدل الاعتماد على RLS. أي أن العرض نفسه هو حدود الأمان.

create or replace view partner_visible_tasks as
  select
    t.id, t.booking_id, t.property_id, t.kind, t.parent_task_id,
    t.window_start, t.window_end, t.slack_minutes, t.status,
    t.partner_id, t.assigned_worker_id, t.kit_id, t.linen_sets_used,
    t.partner_share_pct,
    (t.price_total_halalas * t.partner_share_pct / 100) as partner_share_halalas,
    t.pending_upload, t.created_at, t.updated_at
  from turnover_tasks t
  where
    current_app_role() = 'ops'
    or (current_app_role() = 'partner_admin' and t.partner_id = current_app_org())
    or (current_app_role() = 'worker' and t.assigned_worker_id = current_app_org());

comment on view partner_visible_tasks is
  'شكل turnover_tasks الآمن للشريك والعامل: يستبدل أعمدة price_* بنصيب الشريك المحسوب، ويفلتر بالمستأجر داخل العرض نفسه (لا يعتمد على RLS). المضيف والعمليات يستخدمان host_ops_tasks.';

create or replace view partner_safe_properties as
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
  'أعمدة properties الآمنة للشريك والعامل — بلا access_secret_encrypted، ومفلترة بالمستأجر داخل العرض. كشف كود الدخول عبر fn_reveal_access_code() وحدها.';

-- ── 2. عرض المضيف والعمليات — يحمل الأسعار ────────────────────────────────
create or replace view host_ops_tasks as
  select t.*
  from turnover_tasks t
  where
    current_app_role() = 'ops'
    or (current_app_role() = 'host_owner'
        and exists (
          select 1 from properties p
          where p.id = t.property_id and p.org_id = current_app_org()
        ));

comment on view host_ops_tasks is
  'turnover_tasks كاملاً بأعمدة السعر، للمضيف (وحداته فقط) وللعمليات. الشريك والعامل يستخدمان partner_visible_tasks.';

-- ── 3. سحب الأعمدة الحساسة من دور التطبيق ─────────────────────────────────
-- بعد هذا لا يستطيع **أي** دور تطبيقي قراءة هذه الأعمدة من الجدول الأساسي،
-- والمسار الوحيد هو العروض أعلاه. هذا ما يجعل الإصلاح إلزامياً لا اتفاقياً.
-- ⚠️ ترتيب حاسم: في PostgreSQL امتياز SELECT على الجدول كاملاً **يتجاوز** أي
-- سحب على مستوى العمود. المحاولة الأولى هنا كانت `revoke select (cols)` وحدها
-- فلم تُغيّر شيئاً — الاختبار الفعلي أعاد 8500 هللة كما هي. الصحيح: نسحب
-- SELECT على الجدول أولاً، ثم نمنح الأعمدة المسموحة صراحةً.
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

  -- العروض هي المسار الوحيد إلى الأعمدة المسحوبة (SECURITY DEFINER)
  grant select on partner_visible_tasks  to foumn_app;
  grant select on partner_safe_properties to foumn_app;
  grant select on host_ops_tasks          to foumn_app;
end
$$;

-- تحصين fn_append_task_event يعيش في 020، مباشرةً بعد تعريف الدالة —
-- وضعه هنا يفشل لأن 011 يسبق 020.
