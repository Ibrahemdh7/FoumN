-- مولَّد تلقائياً من packages/db/sql/070_waitlist_signups.sql
-- لا تحرّر هذا الملف — حرّر المصدر ثم: npm run supabase:migrations --workspace=@foumn/db

-- 070_waitlist_signups.sql — جدول قائمة الانتظار وسياساته ⟨`wl-01`⟩ ⟨`wl-02`⟩ ⟨`wl-03`⟩
--
-- ⚠️ **الصفحة حيّة والجدول كان غائباً.** `apps/landing` منشورة على
-- https://foumn-landing-4r9gql.cranl.net وتكتب إلى `waitlist_signups` عبر
-- PostgREST بمفتاح الخدمة (`apps/landing/src/lib/waitlist-store.ts`). بلا
-- الجدول كان كل تسجيل حقيقي يعود **502**: الفشل الصاخب هو السلوك الصحيح
-- ⟨`wl-03`⟩ — الأسوأ منه بكثير شاشةٌ خضراء وصفٌّ ذهب إلى لا شيء — لكنه يعني
-- صفحة معطّلة لزوّار حقيقيين حتى يوجد الجدول.
--
-- ── ما هذا الملف من النظام ──────────────────────────────────────────────
-- الجدول **خارج** نموذج الأدوار الأربعة: صفّه ليس مستأجراً ولا عضوية ولا
-- حساباً، بل زائر ترك اسمه وجواله في نموذج تسويقي. فلا `org_id` يفلتره ولا
-- `current_app_org()` يعنيه — والقاعدة الوحيدة التي تحكمه قاعدة **حساسية**
-- لا قاعدة مستأجرين: بيانات شخصية (اسم + جوال) تخضع لـPDPL، تُقرأ من
-- `ops` وحدها وتُكتب من مسار خادم واحد.
--
-- ── لماذا يُنشئ هذا الملف الجدول أصلاً ──────────────────────────────────
-- المصدر المرجعي لشكل الجدول هو مخطط Drizzle
-- (`packages/db/src/schema/waitlist.ts`)، ومنه يولّد `drizzle-kit`. القسم 0
-- أدناه ليس تعريفاً ثانياً منافساً بل **تسوية idempotent لنسخة حيّة** —
-- نفس نمط القسم 0 في `050_notifications_outbox.sql` حرفياً، وللسبب نفسه:
-- النسخة المنشورة يجب أن تُشفى بخطوة نشر واحدة (`npm run sql`)، لا بانتظار
-- `drizzle-kit push` على قاعدة تحمل بيانات (36 إشعاراً · 11 مهمة).
-- الاتجاه معكوس عمداً: المخطط يُعلن، وهذا الملف يلحق به ولا يسبقه. أي تغيير
-- في أحدهما يُغيَّر في الآخر في نفس الالتزام.
--
-- ── الترتيب يهمّ ────────────────────────────────────────────────────────
-- `scripts/apply-sql.mjs` يطبّق بترتيب الاسم، فهذا الملف يأتي **بعد** 011.
-- وذاك يمنح `select, insert, update, delete` لكل جدول عليه RLS وسياسة
-- واحدة على الأقل ⟨rgr-11⟩ — أي أن هذا الجدول سيُمنح منحاً واسعاً هناك،
-- والقسم 3 أدناه يضيّقه إلى `select` وحدها. إعادة تطبيق 011 **وحده** تعيد
-- المنح الواسع، لكن الاتجاه يبقى آمناً: لا سياسة `INSERT`/`UPDATE`/`DELETE`
-- على هذا الجدول إطلاقاً، فالمنح بلا سياسة = رفض من RLS.

-- ── 0. النوع والجدول: تسوية idempotent على نسخة حيّة ─────────────────────
-- `waitlist_role` تعداد منفصل عن `app_role` عمداً. اختيار الزائر في النموذج
-- (`host` / `partner`) **نيّة تسجيل**، لا دور نظام
-- (`host_owner` / `partner_admin` / `worker` / `ops`). خلط المفهومين يجعل
-- صفّاً في جدول تسويقي يبدو حاملاً لدور أمني — وهو بالضبط الالتباس الذي
-- تُبنى عليه أخطاء الصلاحيات. القيم نسخة طبق الأصل من `waitlistRoles` في
-- `apps/landing/src/lib/waitlist-schema.ts`.
--
-- لا `create type if not exists` في Postgres، فالفحص يدوي.
do $$
begin
  if not exists (
    select 1
      from pg_type t
      join pg_namespace n on n.oid = t.typnamespace
     where n.nspname = 'public' and t.typname = 'waitlist_role'
  ) then
    create type waitlist_role as enum ('host', 'partner');
  end if;
end
$$;

-- الأعمدة الخمسة القابلة للكتابة هي حرفياً مفاتيح `row` في
-- `saveWaitlistSignup()`؛ لا عمود سادس. **الحد الأدنى من الجمع** ثابت
-- مشروع، وهنا هو أيضاً التزام PDPL: كل عمود إضافي بيانات شخصية تُحفظ بلا
-- مستهلك يطلبها (لا `ip` ولا `user_agent` ولا `utm_*`).
create table if not exists waitlist_signups (
  id         uuid        primary key default gen_random_uuid(),
  name       text        not null,
  phone      text        not null,
  city       text        not null,
  units      integer     not null,
  role       waitlist_role not null,
  created_at timestamptz not null default now()
);

-- القيدان أدناه معلَنان في Drizzle أيضاً؛ يُثبَّتان هنا للنسخ التي سبقتهما
-- (‏`create table if not exists` يتخطّى الجدول القائم بصمت، فلو أُنشئ بشكل
-- ناقص لبقي ناقصاً بلا هاتين الخطوتين).
--
-- قيد التفرّد على `phone` ليس زينة: الطبقة تطبّع `05X` و`+9665X` و`9665X`
-- إلى شكل E.164 واحد قبل الكتابة، وهذا القيد هو ما يجعل الزائر نفسه صفّاً
-- واحداً. وهو أيضاً مصدر الـ409 التي تترجمها الطبقة إلى
-- `{ ok: true, outcome: "duplicate" }` — إسقاطه لا يكسر الإدراج بل يحوّل
-- «موجود مسبقاً» إلى تكرار صامت.
create unique index if not exists waitlist_signups_phone_uq_idx
  on waitlist_signups (phone);

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'waitlist_signups_units_range'
       and conrelid = 'public.waitlist_signups'::regclass
  ) then
    alter table waitlist_signups
      add constraint waitlist_signups_units_range check (units between 1 and 999);
  end if;
end
$$;

-- لا فهرس على `created_at` عمداً: الجدول بمئات الصفوف لا ملايينها، وفهرس
-- بلا استعلام يبرّره وزنٌ ميّت يُكتب مع كل إدراج. يُضاف يوم يوجد استعلام
-- بطيء فعلي يقيسه أحد.

comment on table waitlist_signups is
  'تسجيلات قائمة الانتظار من الصفحة التسويقية — بيانات شخصية (اسم + جوال) خاضعة لـPDPL. الكتابة من مسار الخادم بمفتاح الخدمة وحده، والقراءة لدور ops وحده. الشكل المرجعي: packages/db/src/schema/waitlist.ts.';

comment on type waitlist_role is
  'اختيار الزائر في نموذج قائمة الانتظار (host | partner) — ليس دور نظام. دور النظام هو app_role.';

-- ── 1. RLS: مُفعَّل ومفروض ────────────────────────────────────────────────
-- `force` — لا استثناء للمالك. بقية الجداول تعتمد إعفاء المالك عمداً
-- (انظر رأس 010): دوال الانتقال SECURITY DEFINER مملوكة لنفس الدور،
-- فكتابتها الداخلية تتجاوز RLS، وهذا هو ميكانيزم «الكتابة عبر دوال لا عبر
-- الجداول». هنا لا دالة انتقال ولا كتابة داخلية واحدة — فلا شيء يشتريه
-- الإعفاء، ويبقى معناه الوحيد: جلسة psql بصلاحيات المالك تقرأ أسماء
-- وأرقام جوّالات بلا أي قاعدة تحكمها. على جدول بيانات شخصية هذا ليس
-- إعفاءً مقبولاً.
--
-- ⚠️ نتيجة `force` المقصودة: المالك لا يستطيع `select`/`insert` على هذا
--    الجدول بلا سياسة تشمله. أي بذرة أو صيانة تحتاج ذلك تمرّ بدور يحمل
--    `bypassrls` (انظر القسم 4) أو بسياسة ops صريحة عبر `app.role`.
alter table waitlist_signups enable row level security;
alter table waitlist_signups force row level security;

-- ── 2. السياسات: قراءة لـops وحدها، ولا سياسة كتابة ──────────────────────
-- السؤال الذي يجب أن يُسأل لكل دور: هل يحتاج هذا الجدول سياسة `SELECT`
-- لغيره؟ الجواب لا، ولكل دور سببه:
--   host_owner    — الصفّ ليس ملك مؤسسته؛ لا `org_id` يربطه بها أصلاً.
--                   ومنحه القراءة = تسليم قائمة عملاء محتملين لطرف في السوق.
--   partner_admin — نفس الشيء، مع تضارب مصالح أوضح.
--   worker        — لا علاقة على الإطلاق.
--   المُسجِّل نفسه — لا حساب له ولا هوية يُطابق بها؛ لا يوجد «صفّي أنا».
-- فتبقى `ops` وحدها، وهي المسار المُراجَع في audit_log.
drop policy if exists waitlist_signups_ops_select on waitlist_signups;
create policy waitlist_signups_ops_select on waitlist_signups
  for select using (current_app_role() = 'ops');

-- ولا سياسة `INSERT` لأي دور تطبيق — ولا `UPDATE` ولا `DELETE` لأي دور
-- إطلاقاً، بما فيها ops. الكتابة تأتي من مسار الخادم بمفتاح الخدمة (القسم 4)،
-- وهو دور يحمل `bypassrls` فلا يمرّ بسياسة أصلاً. إضافة سياسة `INSERT`
-- بـ`with check (true)` هنا لن تُشغّل شيئاً لا يعمل (المفتاح يتجاوز RLS)،
-- وستترك على جدول بيانات شخصية سطراً يقرأه القادم على أنه إذن مفتوح.
-- والحذف (طلب محو بموجب PDPL) عملٌ إداري نادر ومقصود، يُنفَّذ بدور المالك
-- بعد تعطيل `force` مؤقتاً أو بدور `bypassrls` — لا بمسار تطبيقي مفتوح
-- يمكن أن يُستدعى بالخطأ.

-- ── 3. دور التطبيق: `select` وحدها ⟨rgr-11⟩ ──────────────────────────────
-- القسم 2 من 011 يمنح هذا الجدول `select, insert, update, delete` (فهو
-- جدول عليه RLS وله سياسة)، وهذا القسم يضيّقه: `select` فقط — وهي أقلّ ما
-- يلزم فعلاً، لأن ops تقرأ الجدول من التطبيق. المنح على مستوى الجدول لا
-- الأعمدة لأن ops تحتاج كل عمود (قائمة انتظار بلا جوال لا تُستعمل)، وفلترة
-- الصفوف تتم بالسياسة في القسم 2 لا بالمنح.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'foumn_app') then
    raise notice '[070] الدور foumn_app غير موجود — تخطّي المنح (متوقّع في بيئة اختبار).';
    return;
  end if;

  revoke all on waitlist_signups from foumn_app;
  grant select on waitlist_signups to foumn_app;
end
$$;

-- ── 4. مسار الخادم: `insert` على خمسة أعمدة، لا أكثر ─────────────────────
-- `apps/landing` تكتب بـ`SUPABASE_SERVICE_ROLE_KEY`، أي بدور `service_role`
-- لدى Supabase. المنح على مستوى **الأعمدة** لا الجدول: مسار الخادم يكتب
-- الأعمدة الخمسة التي يرسلها النموذج ولا يملك أن يضع `id` ولا يزوّر
-- `created_at` — القيمتان تأتيان من الجدول نفسه (`gen_random_uuid()` و
-- `now()`). ولا `select` له: الطبقة ترسل `Prefer: return=minimal` عمداً حتى
-- لا يعود الصفّ — ومعه الجوال — إلى عملية التطبيق أصلاً، فمنحُ القراءة
-- يفتح ما أُغلق في الطبقة.
--
-- ⚠️ `service_role` لدى Supabase يحمل `bypassrls` بحكم تعريفه (هذا معنى
--    «مفتاح الخدمة»)، فـ`force` في القسم 1 لا يعنيه وغياب سياسة `INSERT`
--    لا يمنعه — يبقى فقط امتياز `INSERT` الممنوح هنا. إن سقط `bypassrls`
--    يوماً، الإدراج يفشل **مغلقاً** (502 للزائر، لا صفّ ضائع بصمت)،
--    والتحذير أدناه يقول السبب.
--
-- و`anon`/`authenticated` (مسارا PostgREST العامّان) يُسحب منهما كل شيء
-- صراحةً: Supabase تمنح الأدوار الثلاثة امتيازات افتراضية على كل جدول جديد
-- في `public`. RLS يرفضهما أصلاً (لا سياسة تشملهما)، لكن امتيازاً قائماً +
-- سياسة تُكتب يوماً بلا انتباه = تسريب. السحب هنا يقطع الطبقة الأولى.
do $$
declare
  v_bypassrls boolean;
begin
  revoke all on waitlist_signups from public;

  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on waitlist_signups from anon;
  end if;

  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on waitlist_signups from authenticated;
  end if;

  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    raise notice '[070] الدور service_role غير موجود — Postgres عادي لا Supabase (متوقّع في CI). تخطّي منح مسار الخادم.';
    return;
  end if;

  revoke all on waitlist_signups from service_role;
  grant insert (name, phone, city, units, role) on waitlist_signups to service_role;

  select r.rolbypassrls into v_bypassrls from pg_roles r where r.rolname = 'service_role';
  if not v_bypassrls then
    raise warning '[070] ⚠️ service_role بلا bypassrls: مع force row level security وبلا سياسة INSERT، كل تسجيل من الصفحة التسويقية سيفشل بـ502. أعد الامتياز إلى الدور (هو الافتراضي لدى Supabase) بدل إضافة سياسة INSERT مفتوحة على جدول بيانات شخصية.';
  end if;
end
$$;

-- ── 5. ذاكرة مخطط PostgREST ──────────────────────────────────────────────
-- PostgREST يخدم من ذاكرة مخطط مُحمَّلة عند الإقلاع. جدول جديد لا يظهر على
-- `/rest/v1/waitlist_signups` حتى تُحدَّث — و«الجدول موجود لكن الـAPI يعيد
-- 404» هو نفس الـ502 عند الزائر. Supabase تملك مُشغّل أحداث يفعل هذا تلقائياً،
-- وهذا السطر يجعل الأمر صريحاً ولا يضرّ حيث لا مستمع.
notify pgrst, 'reload schema';

-- ── 6. حارس ختامي ────────────────────────────────────────────────────────
-- الملف يفحص نفسه عند كل تطبيق بدل الاعتماد على انتباه المراجع — نفس نمط
-- القسم 8 في 011. الفشل هنا **مغلق ومُصرَّح به**: جدول بيانات شخصية بلا
-- RLS مفروض، أو بسياسة كتابة تسلّلت إليه، خللٌ صامت لا يظهر في أي اختبار
-- وظيفي لأنه يُتيح **أكثر** مما يجب لا أقل.
do $$
declare
  v_relrowsecurity boolean;
  v_relforcerowsecurity boolean;
  v_write_policies text[];
begin
  select c.relrowsecurity, c.relforcerowsecurity
    into v_relrowsecurity, v_relforcerowsecurity
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'waitlist_signups';

  if not v_relrowsecurity or not v_relforcerowsecurity then
    raise exception
      '[070] waitlist_signups بلا enable/force row level security — جدول بيانات شخصية لا يُترك بلا قاعدة (enable=%, force=%).',
      v_relrowsecurity, v_relforcerowsecurity;
  end if;

  -- polcmd: 'r' = select. أي شيء آخر ('a' insert, 'w' update, 'd' delete,
  -- '*' all) سياسةُ كتابة على جدول لا يُكتب إليه إلا بمفتاح الخدمة.
  select coalesce(array_agg(p.polname order by p.polname), '{}'::text[])
    into v_write_policies
    from pg_policy p
   where p.polrelid = 'public.waitlist_signups'::regclass
     and p.polcmd <> 'r';

  if array_length(v_write_policies, 1) is not null then
    raise exception
      '[070] سياسة كتابة على waitlist_signups: %. الكتابة تأتي من مسار الخادم بمفتاح الخدمة وحده — انظر القسم 2.',
      array_to_string(v_write_policies, ', ');
  end if;

  raise notice '[070] waitlist_signups: RLS مُفعَّل ومفروض، وسياسة قراءة واحدة لـops، ولا سياسة كتابة.';
end
$$;
