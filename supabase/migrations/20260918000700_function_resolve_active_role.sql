-- مولَّد تلقائياً من packages/db/sql/022_function_resolve_active_role.sql
-- لا تحرّر هذا الملف — حرّر المصدر ثم: npm run supabase:migrations --workspace=@foumn/db

-- 022_function_resolve_active_role.sql
-- fn_resolve_active_role(): المسار الوحيد الذي يعرف به التطبيق **دور** مستخدم
-- داخلٍ قبل أن يملك سياقاً يقرأ به أي شيء آخر.
--
-- ── المشكلة: حلقة مفرغة خلّفها تصحيح W1 ────────────────────────────────
-- حين صار `DATABASE_URL` يشير إلى دور التطبيق الأقل صلاحية بدل المالك (وهو
-- الصواب: المالك معفى من RLS فيُبطل الـ81 سياسة كلها بصمت)، انكشف أن
-- `apps/web/src/lib/session.ts` يقرأ `memberships`/`workers` عبر `db()`
-- **مباشرةً بلا `withRole()`**. فلا `app.role` مضبوط ⇒ `current_app_role()`
-- تعيد NULL ⇒ كل سياسة تُقيَّم false ⇒ **صفر صفوف** ⇒ الدور `null` ⇒ كل
-- مستخدم يُرفَض دخوله.
--
-- والمعضلة أن ضبط الدور يحتاج معرفته، ومعرفته تحتاج قراءة. الحلّ **ليس**
-- إضعاف سياسة ولا منح المزيد لدور التطبيق ولا العودة إلى اتصال المالك، بل
-- بابٌ واحد ضيّق: دالّة `SECURITY DEFINER` تقرأ جدولَي الربط بصلاحيات مالكها
-- وتعيد **الدور والنطاق فقط** — لا صفّاً، ولا هاتفاً، ولا اسماً، ولا أي حقل
-- آخر من `memberships` أو `workers`.
--
-- ── حدّ الثقة، صريحاً ──────────────────────────────────────────────────
-- `EXECUTE` مسحوبة من `public` وممنوحة لدور التطبيق وحده، والدالّة ترفض أن
-- يسأل صاحب هوية ثابتة عن دور غيره. يبقى مسار واحد يمرّ بلا هوية سابقة:
-- نداء خادم التطبيق نفسه أثناء تسجيل الدخول، قبل وجود أي `app.*`. ذلك
-- النداء مسبوق بتحقّق Supabase Auth من الـJWT في
-- `apps/web/src/lib/auth.ts` (`getServerUser`) و`supabase/middleware.ts`
-- (`getMiddlewareUserId`) — أي أن معرّف المستخدم المُمرَّر **مُتحقَّق منه قبل
-- وصوله هنا**. وما تعيده الدالّة في أسوأ تقدير هو زوج (دور، نطاق) لا يكفي
-- وحده لقراءة صفّ واحد: من يملك الزوج ما زال يحتاج جلسة مُصادَقاً عليها
-- ليضبطه عبر `withRole()`، والسياسات هي ما يحكم بعدها.
--
-- ── لماذا لا تُعيد `partner_admin` ─────────────────────────────────────
-- قيد `memberships_role_org_shape` (packages/db/src/schema/org.ts) يسمح
-- بشكلين فقط: `host_owner` بـ`org_id`، و`ops` بلا `org_id`. و`workers.user_id`
-- يربط دور `worker`. فلا جدول يربط مستخدم Supabase Auth بصفّ `partners`
-- يديره. حتى يُضاف (مثلاً `partner_admins(user_id, partner_id)`) تعيد الدالّة
-- **صفر صفوف** — لا تخمين، ولا دور افتراضي. نفس سلوك `TODO(M1)` الموثّق في
-- `session.ts`، ومنقولاً كما هو لا مُعدَّلاً.
--
-- ⚠️ `search_path = public, pg_temp` ⟨rev-06⟩: دالّة SECURITY DEFINER لا
-- تذكر `pg_temp` صراحةً يبحثه Postgres **أوّلاً**، ودور التطبيق يُنشئ جداول
-- مؤقتة (مُقاس حيّاً على النسخة). أي أن `pg_temp.memberships` مزروعاً كان
-- يختطف قرار الدور نفسه — أخطر ما يمكن اختطافه في هذا الملف.
--
-- ⚠️ نطاق كل دور هو ما تقارنه السياسات، لا ما يبدو «طبيعياً»:
--   host_owner    -> organizations.id
--   partner_admin -> partners.id        (غير مُستخدَم بعد، أعلاه)
--   worker        -> **workers.id**     ← لا partner_id
--   ops           -> NULL
-- كل سياسة دور `worker` في 010 تقارن `current_app_org()` بـ`workers.id` أو
-- بـ`turnover_tasks.assigned_worker_id` (سطور 205، 223، 442، 516، 559، 656،
-- 724 …)، وكذلك `fn_reveal_access_code` في 021. عاملٌ بنطاق شركته يرى صفر
-- مهام ولا يُكشف له كود باب أبداً.

create or replace function fn_resolve_active_role(p_user_id text default null)
returns table (role app_role, scope_id uuid)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_session_role text := current_app_role();
  v_caller       text := current_app_user();
  v_target       text := nullif(btrim(coalesce(p_user_id, '')), '');
  v_is_ops       boolean;
  v_org          uuid;
  v_worker       uuid;
begin
  -- ── 1. الهوية أوّلاً، وكل فحص يفشل **مغلقاً** ⟨rev-05⟩ ────────────────
  -- جلسة تحمل دوراً بلا مستخدم شكلٌ مُشوَّه لا يُنتجه withRole() أبداً (يضبط
  -- الثلاثة معاً). الاستنتاج منه يعني الثقة بنصف سياق.
  if v_session_role is not null and v_caller is null then
    raise exception
      'fn_resolve_active_role refused: a role is established for this transaction but no user identity is — withRole() sets app.role and app.user_id together, so this session is malformed'
      using errcode = '42501';
  end if;

  -- بلا وسيط: الهوية من app.user_id (withRole) أو auth.uid() (PostgREST).
  if v_target is null then
    v_target := v_caller;
  end if;

  -- الرفض صريح لا «صفر صفوف»: وإلا التبس «لا دور لهذا المستخدم» بـ«لم
  -- يُسأل عن أحد»، وهما حالتان يعالجهما المستدعي بطريقتين مختلفتين.
  if v_target is null then
    raise exception
      'fn_resolve_active_role refused: no user id given and no caller identity established (neither app.user_id nor auth.uid())'
      using errcode = '42501';
  end if;

  -- ── 2. من ثبتت هويته لا يسأل إلا عن نفسه ─────────────────────────────
  -- `is distinct from` لا `<>`: المقارنة مع NULL تعطي NULL، و`if NULL` =
  -- false ⇒ الفحص كان سيسقط مفتوحاً (الدرس نفسه من 021 ⟨rev-05⟩).
  if v_caller is not null and v_target is distinct from v_caller then
    raise exception
      'fn_resolve_active_role refused: a caller may only resolve their own role (asked for another user id)'
      using errcode = '42501';
  end if;

  -- ── 3. الأولوية: ops > host_owner > worker ───────────────────────────
  -- نفس ترتيب session.ts حرفياً. الشخص قد يحمل أكثر من عضوية (المواصفة:
  -- «الأدوار في memberships لتقبل الشخص الذي هو مضيف وشريك معاً»)، ولا
  -- محوّل أدوار في الـMVP — فالترتيب ثابت هنا ومُختبَر في
  -- tests/pgtap/033_role_resolution.sql بدل أن يُعاد تطبيقه في كل مستدعٍ.
  v_is_ops := exists (
    select 1 from memberships m
     where m.user_id = v_target and m.role = 'ops'
  );
  if v_is_ops then
    -- ops بلا نطاق: سياساته تفحص الدور وحده (`current_app_role() = 'ops'`).
    return query select 'ops'::app_role, null::uuid;
    return;
  end if;

  -- `order by` صريح لا اعتباطي: بلا ترتيب يختار Postgres صفّاً غير محدَّد،
  -- فيتبدّل نطاق مضيفٍ يملك مؤسستين بين طلب وآخر — وهو عطل يظهر متقطّعاً
  -- ويُطارَد في المكان الخطأ. (الشكل الحالي للقيد يجعل org_id غير NULL
  -- لكل صفّ host_owner؛ الشرط مذكور صراحةً لئلا يعتمد الحلّ على القيد.)
  select m.org_id into v_org
    from memberships m
   where m.user_id = v_target
     and m.role = 'host_owner'
     and m.org_id is not null
   order by m.created_at, m.id
   limit 1;
  if v_org is not null then
    return query select 'host_owner'::app_role, v_org;
    return;
  end if;

  -- ⚠️ `w.id` لا `w.partner_id` — انظر تحذير النطاق في رأس الملف.
  select w.id into v_worker
    from workers w
   where w.user_id = v_target
   order by w.created_at, w.id
   limit 1;
  if v_worker is not null then
    return query select 'worker'::app_role, v_worker;
    return;
  end if;

  -- ── 4. لا شيء: صفر صفوف ──────────────────────────────────────────────
  -- partner_admin (بلا جدول ربط بعد) ومن لا عضوية له إطلاقاً يتساويان هنا،
  -- ويعالجهما التطبيق بشاشة «الدور غير مُهيّأ بعد» — لا بتخمين دور.
  return;
end;
$$;

comment on function fn_resolve_active_role(text) is
  'يحلّ دور ونطاق مستخدم Supabase Auth قبل وجود أي سياق RLS (ops > host_owner > worker؛ worker بنطاق workers.id). يعيد الدور والنطاق فقط، ويرفض أن يسأل صاحب هوية ثابتة عن دور غيره.';

-- المنح: سحب عامّ صريح ثم منح لدور التطبيق وحده.
-- `create or replace function` يحافظ على ACL الدالّة القائمة، لكن الإنشاء
-- الأول يمنح EXECUTE لـPUBLIC افتراضياً — فالسحب أدناه ليس تزيّداً، وهو
-- قابل لإعادة التطبيق بلا أثر.
revoke all on function fn_resolve_active_role(text) from public;

-- مشروط بوجود الدور حتى يبقى الملف قابلاً للتطبيق على قاعدة اختبار بلا
-- `foumn_app` (نفس نمط 011 و021)، ويبقى تطبيقه مراراً بلا أثر.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'foumn_app') then
    raise notice '[022] الدور foumn_app غير موجود — تخطّي المنح (متوقّع في بيئة اختبار).';
    return;
  end if;
  grant execute on function fn_resolve_active_role(text) to foumn_app;
end
$$;
