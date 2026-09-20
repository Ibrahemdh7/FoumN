-- pgTAP: حلّ دور الداخل تحت RLS — fn_resolve_active_role() في sql/022.
--
-- ⟨w2-login-01⟩ العطل الذي يحرسه هذا الملف، وهو عطل **اليوم** لا احتمال:
--   منذ أن صار `DATABASE_URL` يشير إلى دور التطبيق الأقل صلاحية بدل المالك
--   (وهو الصواب — المالك معفى من RLS فيُبطلها كلها بصمت)، صار
--   `apps/web/src/lib/session.ts` ينادي `db()` **مباشرةً بلا withRole()`**:
--
--     db().select().from(memberships).where(eq(memberships.userId, userId))
--     db().select().from(workers).where(eq(workers.userId, userId))
--
--   فلا `app.role` مضبوط ولا `app.user_id` ⇒ `current_app_role()` = NULL ⇒
--   كل سياسة على `memberships` و`workers` تُقيَّم false ⇒ **صفر صفوف** ⇒
--   `resolveActiveRole()` تعيد `null` ⇒ **كل مستخدم يُرفَض دخوله**.
--
--   والمعضلة أن ضبط `app.role` يحتاج معرفة الدور، ومعرفة الدور تحتاج قراءة:
--   حلقة مفرغة لا تُكسر بإضعاف السياسة بل بدالّة `SECURITY DEFINER` ضيّقة
--   تعيد **الدور والنطاق فقط** — لا صفّاً ولا هاتفاً ولا اسماً.
--
--   التأكيدان 8 و9 يثبتان الحلقة نفسها (القراءة المباشرة بلا هوية = صفر)،
--   والتأكيدات 10–13 تثبت أن الدالّة تكسرها. أحدهما بلا الآخر بلا معنى:
--   التأكيد الموجب وحده لا يُظهر أن هناك ما يُكسَر، والسلبي وحده لا يُظهر
--   أن الكسر ممكن بلا فتح ثغرة.
--
-- ⟨w2-login-02⟩ نطاق العامل: كل سياسة دور `worker` في 010 تقارن
--   `current_app_org()` بـ`workers.id` أو بـ`turnover_tasks.assigned_worker_id`
--   (سطور 205، 223، 442، 516، 559، 656، 724 …)، وكذلك `fn_reveal_access_code`
--   في 021. بينما `session.ts` يعيد اليوم `workerRow.partnerId` — أي **معرّف
--   الشركة** — مخالفاً تعليقه الموثّق على `ActiveRole` («worker -> workers.id»)
--   بسطرين. عاملٌ بنطاق شركته يرى صفر مهام. التأكيدان 12 و21.
--
-- ⟨w2-login-03⟩ الدالّة ليست مَعبراً لقراءة أدوار الناس: من ثبتت هويته
--   (`app.user_id` أو `auth.uid()`) لا يسأل إلا عن نفسه. التأكيدات 16–20.
--
-- يُشغَّل بدور `foumn_app` (المالك معفى من RLS ⇒ التأكيدان 8 و9 يمرّان
-- فراغياً لو شُغّل به). لا يعتمد على 000_helpers.sql: `test_as_ops()` تحتاج
-- CREATE على مخطط public ولا يملكها دور التطبيق، فيُضبط السياق بـ`set_config`
-- مباشرةً — دالّة مدمجة متاحة للجميع (نفس نهج 031).
--
-- ⚠️ كل قراءة هنا **مقيَّدة بمعرّفات التجهيز** (`33-user-*` / `33000000-…`) لا
-- عدّ مطلق: الحزمة تُشغَّل على نسخة تحمل بيانات بذر حقيقية.
begin;
select plan(21);

-- ── التجهيز (بدور العمليات — سياساته for all تسمح بالإدراج) ──────────────
select set_config('app.role', 'ops', true);
select set_config('app.user_id', 'pgtap-033', true);
select set_config('app.org_id', '', true);

insert into organizations (id, name) values
  ('33000000-0000-0000-0000-000000000001', 'مؤسسة 033 — أ'),
  ('33000000-0000-0000-0000-000000000002', 'مؤسسة 033 — ب');

insert into partners (id, type, name, phone) values
  ('33000000-0000-0000-0000-0000000000a1', 'network', 'شريك 033 — أ', '+966500000331'),
  ('33000000-0000-0000-0000-0000000000a2', 'network', 'شريك 033 — ب', '+966500000332');

-- عامل مفرد، وعامل يحمل أيضاً عضوية مضيف (لاختبار الأولوية).
insert into workers (id, partner_id, user_id, phone, lang, display_name) values
  ('33000000-0000-0000-0000-0000000000b1', '33000000-0000-0000-0000-0000000000a1',
   '33-user-worker', '+966500000341', 'ar', 'عامل 033 — أ'),
  ('33000000-0000-0000-0000-0000000000b2', '33000000-0000-0000-0000-0000000000a2',
   '33-user-host-and-worker', '+966500000342', 'ur', 'عامل 033 — ب');

-- قيد memberships_role_org_shape يسمح بشكلين فقط: host_owner بـorg_id،
-- وops بلا org_id. فـpartner_admin وworker لا صفّ لهما هنا أصلاً — وهذا
-- بعينه سبب بقاء partner_admin بلا حلّ (التأكيد 13).
insert into memberships (id, org_id, user_id, role) values
  ('33000000-0000-0000-0000-0000000000c1', null,
   '33-user-ops', 'ops'),
  ('33000000-0000-0000-0000-0000000000c2', '33000000-0000-0000-0000-000000000001',
   '33-user-host', 'host_owner'),
  -- يحمل الدورين: ops يجب أن يسبق host_owner (ترتيب session.ts).
  ('33000000-0000-0000-0000-0000000000c3', null,
   '33-user-ops-and-host', 'ops'),
  ('33000000-0000-0000-0000-0000000000c4', '33000000-0000-0000-0000-000000000002',
   '33-user-ops-and-host', 'host_owner'),
  -- مضيف **وعامل** معاً: host_owner يجب أن يسبق worker.
  ('33000000-0000-0000-0000-0000000000c5', '33000000-0000-0000-0000-000000000002',
   '33-user-host-and-worker', 'host_owner');

-- ═══════════════════════════════════════════════════════════════════════
-- 1. شكل الدالّة وحدودها (7 تأكيدات)
-- ═══════════════════════════════════════════════════════════════════════
-- ⚠️ `to_regprocedure(...)` لا `'...'::regprocedure`: الصيغة الثانية **ترمي**
-- حين تغيب الدالّة فتُجهض المعاملة عند أول تأكيد ويختفي باقي الملف، بينما
-- الأولى تعيد NULL ⇒ `p.oid = NULL` ⇒ صفر صفوف ⇒ التأكيد يفشل وحده ويُكمل
-- الباقي، فيُرى الفشل بكامله لا أوّله.
--
-- وهي تُثبّت **التوقيع**
-- لا الاسم: هذا ما ينادِيه التطبيق حرفياً (`fn_resolve_active_role($1::text)`).
-- كل تأكيد بعده يربط صفّ pg_proc بالـoid نفسه، فلا يلتبس بحمل زائد يُضاف لاحقاً.
select ok(
  to_regprocedure('public.fn_resolve_active_role(text)') is not null,
  'fn_resolve_active_role(text) موجودة بهذا التوقيع — بدونها تمرّ بقية تأكيدات هذا الملف بلا معنى'
);

select is(
  (select p.prosecdef
     from pg_proc p
    where p.oid = to_regprocedure('public.fn_resolve_active_role(text)')),
  true,
  'الدالّة SECURITY DEFINER — وهي الوسيلة الوحيدة لقراءة العضوية قبل أن يُعرَف الدور، بلا إضعاف أي سياسة'
);

-- ⟨rev-06⟩ نفس درس 021/031: SECURITY DEFINER بلا `pg_temp` صراحةً يجعل
-- Postgres يبحث المخطط المؤقّت **أوّلاً**، ودور التطبيق يُنشئ جداول مؤقتة
-- (مُقاس حيّاً) ⇒ `pg_temp.memberships` مزروع يُختطف به قرار الدور نفسه.
select ok(
  (select coalesce(array_to_string(p.proconfig, ' '), '') like '%pg_temp%'
     from pg_proc p
    where p.oid = to_regprocedure('public.fn_resolve_active_role(text)')),
  'search_path يذكر pg_temp صراحةً ⟨rev-06⟩ — بلا ذكره يُبحث المخطط المؤقّت أوّلاً فيُختطف اسم memberships'
);

select ok(
  (select coalesce(
            (string_to_array(
               replace(substr(cfg.v, 13), ' ', ''), ','))[1], '') <> 'pg_temp'
     from pg_proc p
     left join lateral (
       select c.v from unnest(coalesce(p.proconfig, '{}'::text[])) as c(v)
        where c.v like 'search_path=%' limit 1
     ) cfg on true
    where p.oid = to_regprocedure('public.fn_resolve_active_role(text)')),
  'pg_temp ليس أوّل عنصر في search_path — ذكره أوّلاً يعيد الثغرة نفسها بدل أن يسدّها'
);

-- «تعيد الدور والنطاق فقط، ولا تسرّب أي حقل آخر» — مقيسة على أسماء
-- المعاملات (الداخلة والراجعة) لا على قراءة الجسم: صفّ واحد من pg_proc
-- يكشف أي عمود إضافي أُضيف لاحقاً (هاتف، اسم، معرّف شركة…).
select is(
  (select array_to_string(p.proargnames, ',')
     from pg_proc p
    where p.oid = to_regprocedure('public.fn_resolve_active_role(text)')),
  'p_user_id,role,scope_id',
  'الدالّة تعيد عمودين فقط — role و scope_id — ولا تُسرّب أي حقل آخر من memberships/workers'
);

-- المنح: `revoke ... from public` ثم `grant` لدور التطبيق وحده.
-- ⚠️ `proacl IS NULL` تعني **الامتيازات الافتراضية** أي EXECUTE لـPUBLIC —
-- فغياب القائمة فشلٌ لا نجاح، ولذلك يُفحص `is not null` صراحةً قبل البحث.
select ok(
  (select p.proacl is not null
          and not exists (
            select 1 from unnest(p.proacl) as acl(item)
             where acl.item::text like '=X/%'
          )
     from pg_proc p
    where p.oid = to_regprocedure('public.fn_resolve_active_role(text)')),
  'صلاحية التنفيذ مسحوبة من public — الدالّة ليست باباً عامّاً لقراءة أدوار الناس'
);

-- الحزمة تُشغَّل بدور التطبيق نفسه (999 يثبت أنه ليس المالك)، فـ`current_user`
-- هنا **هو** الدور الذي يجب أن يملك التنفيذ — بلا تثبيت اسم في نصّ الاختبار.
select ok(
  (select pg_catalog.has_function_privilege(current_user, p.oid, 'EXECUTE')
     from pg_proc p
    where p.oid = to_regprocedure('public.fn_resolve_active_role(text)')),
  'دور التطبيق (الدور الجاري) يملك EXECUTE — وإلا عاد تسجيل الدخول إلى الرفض نفسه بسبب آخر'
);

-- ═══════════════════════════════════════════════════════════════════════
-- 2. الحلقة المفرغة وكسرها — مسار تسجيل الدخول بلا أي سياق (6 تأكيدات)
-- ═══════════════════════════════════════════════════════════════════════
-- هذا بالضبط ما يفعله `db()` في session.ts: اتصال بدور التطبيق بلا GUC.
select set_config('app.role', '', true);
select set_config('app.user_id', '', true);
select set_config('app.org_id', '', true);

select is_empty(
  $$ select 1 from memberships where user_id = '33-user-host' $$,
  'بلا هوية: القراءة المباشرة من memberships تعيد صفر صفوف — هذا حدّ العزل، وهو سبب رفض كل دخول اليوم ⟨w2-login-01⟩'
);

select is_empty(
  $$ select 1 from workers where user_id = '33-user-worker' $$,
  'بلا هوية: القراءة المباشرة من workers تعيد صفر صفوف كذلك — العطل ليس في جدول بعينه بل في غياب app.role'
);

select results_eq(
  $$ select role::text, scope_id::text from fn_resolve_active_role('33-user-ops') $$,
  $$ values ('ops'::text, null::text) $$,
  'مستخدم بعضوية ops ⇒ ops بلا نطاق (سياسات ops تفحص الدور وحده)'
);

select results_eq(
  $$ select role::text, scope_id::text from fn_resolve_active_role('33-user-host') $$,
  $$ values ('host_owner'::text, '33000000-0000-0000-0000-000000000001'::text) $$,
  'مضيف ⇒ host_owner بنطاق organizations.id الخاص به — والدالّة تراه رغم أن السطر أعلاه لم يره'
);

select results_eq(
  $$ select role::text, scope_id::text from fn_resolve_active_role('33-user-worker') $$,
  $$ values ('worker'::text, '33000000-0000-0000-0000-0000000000b1'::text) $$,
  'عامل ⇒ worker بنطاق workers.id — القيمة التي تقارنها كل سياسة عامل و fn_reveal_access_code ⟨w2-login-02⟩'
);

select is_empty(
  $$ select 1 from fn_resolve_active_role('33-user-nobody') $$,
  'مستخدم بلا أي عضوية ⇒ صفر صفوف (= null في التطبيق): لا تخمين ولا دور افتراضي — وهذا أيضاً مصير partner_admin حتى يوجد جدول ربط ‎TODO(M1)'
);

-- ═══════════════════════════════════════════════════════════════════════
-- 3. ترتيب الأولوية كما هو مطبَّق في session.ts اليوم (تأكيدان)
-- ═══════════════════════════════════════════════════════════════════════
select results_eq(
  $$ select role::text from fn_resolve_active_role('33-user-ops-and-host') $$,
  $$ values ('ops'::text) $$,
  'ops تسبق host_owner لمن يحمل الدورين — نفس ترتيب session.ts (ops > host_owner > worker)'
);

select results_eq(
  $$ select role::text, scope_id::text from fn_resolve_active_role('33-user-host-and-worker') $$,
  $$ values ('host_owner'::text, '33000000-0000-0000-0000-000000000002'::text) $$,
  'host_owner تسبق worker لمن يحمل الاثنين — لا محوّل أدوار في الـMVP، فالترتيب ثابت ومُختبَر'
);

-- ═══════════════════════════════════════════════════════════════════════
-- 4. الهوية: لا تُصبح الدالّة مَعبراً لقراءة أدوار الناس (5 تأكيدات)
-- ═══════════════════════════════════════════════════════════════════════
-- جلسة مضيف مكتملة السياق تماماً كما يفتحها withRole().
select set_config('app.role', 'host_owner', true);
select set_config('app.user_id', '33-user-host', true);
select set_config('app.org_id', '33000000-0000-0000-0000-000000000001', true);

select throws_like(
  $$ select * from fn_resolve_active_role('33-user-worker') $$,
  '%may only resolve their own role%',
  'من ثبتت هويته لا يسأل عن دور غيره — الرفض صريح، لا صفوف فارغة ⟨w2-login-03⟩'
);

select results_eq(
  $$ select role::text, scope_id::text from fn_resolve_active_role('33-user-host') $$,
  $$ values ('host_owner'::text, '33000000-0000-0000-0000-000000000001'::text) $$,
  'السؤال عن النفس بالوسيط الصريح يمرّ — الفحص يقارن، لا يمنع الاستدعاء داخل جلسة قائمة'
);

select results_eq(
  $$ select role::text, scope_id::text from fn_resolve_active_role() $$,
  $$ values ('host_owner'::text, '33000000-0000-0000-0000-000000000001'::text) $$,
  'بلا وسيط: الهوية تُؤخذ من app.user_id / auth.uid() — مسار PostgREST/supabase-js حيث لا وسيط أصلاً'
);

-- بلا وسيط وبلا هوية: لا شيء تُحلّ عنه. الرفض صريح لا «صفر صفوف»، وإلا
-- التبس «لا دور لهذا المستخدم» بـ«لم يُسأل عن أحد».
select set_config('app.role', '', true);
select set_config('app.user_id', '', true);
select set_config('app.org_id', '', true);

select throws_like(
  $$ select * from fn_resolve_active_role() $$,
  '%no user id given%',
  'بلا وسيط وبلا هوية ⇒ رفض صريح، لا صفر صفوف يلتبس بـ«لا دور لهذا المستخدم»'
);

-- ⟨rev-05⟩ دور بلا هوية يسقط **مغلقاً**: جلسة تدّعي دوراً ولا تحمل مستخدماً
-- شكلٌ مُشوَّه لا يُنتجه withRole() أبداً — فلا يُستنتج منه شيء.
select set_config('app.role', 'worker', true);
select set_config('app.user_id', '', true);
select set_config('app.org_id', '', true);

select throws_like(
  $$ select * from fn_resolve_active_role('33-user-worker') $$,
  '%no user identity%',
  'دور مضبوط بلا هوية مستخدم ⇒ رفض — الفحص يفشل مغلقاً لا مفتوحاً ⟨rev-05⟩'
);

-- ═══════════════════════════════════════════════════════════════════════
-- 5. النطاق الصحيح للعامل، صريحاً (تأكيد واحد)
-- ═══════════════════════════════════════════════════════════════════════
select set_config('app.role', '', true);
select set_config('app.user_id', '', true);
select set_config('app.org_id', '', true);

select isnt(
  (select scope_id from fn_resolve_active_role('33-user-worker')),
  '33000000-0000-0000-0000-0000000000a1'::uuid,
  'نطاق العامل ليس معرّف شركته: كل سياسة worker تقارن current_app_org() بـ workers.id / assigned_worker_id — إعادة partner_id تُعمي العامل عن كل مهامه ⟨w2-login-02⟩'
);

select * from finish();
rollback;
