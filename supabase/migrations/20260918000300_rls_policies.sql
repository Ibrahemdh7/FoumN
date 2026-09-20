-- مولَّد تلقائياً من packages/db/sql/010_rls_policies.sql
-- لا تحرّر هذا الملف — حرّر المصدر ثم: npm run supabase:migrations --workspace=@foumn/db

-- 010_rls_policies.sql — row-level security for every table, per the
-- permission table in FOUMN-SPEC.txt "الأمان والامتثال":
--   host_owner    -> only their own organization's units/bookings/tasks/invoices
--   partner_admin -> only their own partner's offers/tasks/workers/inventory/payouts;
--                    NEVER the host's full price, NEVER the access code before "arrived"
--   worker        -> only their own tasks, today/tomorrow; access code only via RPC
--                    after an "arrived" event, within the window
--   ops           -> everything (audited separately via audit_log)
--
-- ── How the app role model maps onto Postgres ──────────────────────────
-- One non-owner login role (`foumn_app`, created below) is used by the
-- Next.js server for ALL requests, regardless of who is logged in. Per-user
-- authorization is carried entirely by three session GUCs that
-- packages/db/src/client.ts's `withRole()` sets at the start of every
-- request transaction (see sql/002_roles_and_helpers.sql):
--   app.role    -> host_owner | partner_admin | worker | ops
--   app.user_id -> the caller's better-auth id
--   app.org_id  -> a generic SCOPE id, reused per role: organizations.id for
--                  host_owner, partners.id for partner_admin, workers.id
--                  for worker, unset for ops.
-- Every policy below reads these through current_app_role()/current_app_org().
--
-- ── Why tables are NOT set FORCE ROW LEVEL SECURITY ────────────────────
-- Postgres exempts a table's OWNER from RLS by default (only FORCE changes
-- that). Migrations run as the owner, and — critically — every
-- SECURITY DEFINER transition function in sql/020_functions_task_transitions.sql
-- is owned by that same owner, so its internal UPDATEs bypass RLS
-- automatically. This is the mechanism the spec means by "الكتابة عبر دوال
-- لا عبر الجداول": the owner/functions can write, the `foumn_app` login
-- (non-owner) is always subject to RLS, so every client request path goes
-- through the policies below no matter which API route touches it.
-- (Guard against ops widening `foumn_app` privileges to the schema owner —
-- that would silently disable every policy in this file.)
--
-- ── Column-level secrets (access code, host pricing) ───────────────────
-- RLS filters ROWS, not columns. Two columns must never reach the wrong
-- role even though the row itself is visible:
--   - properties.access_secret_encrypted (never to partner/worker directly)
--   - turnover_tasks.price_* (never to partner/worker — partner sees only
--     their own computed payout share)
-- The narrow, column-safe views those roles' API routes MUST query instead
-- of the base tables (`partner_safe_properties`, `partner_visible_tasks`)
-- live in sql/011_column_privileges_and_safe_views.sql together with the
-- column-level GRANTs that make using them mandatory rather than
-- conventional.
--
-- ── Why this file contains no GRANT and no view ⟨rgr-11⟩ ───────────────
-- It used to create the `foumn_app` role, hand it
-- `grant select, insert, update, delete on ALL TABLES IN SCHEMA public`
-- (plus the matching `alter default privileges`, which silently covers
-- every table added later), and define UNFILTERED copies of the two
-- partner/worker views. 011 then narrowed all of that.
--
-- The consequence: re-applying THIS FILE ALONE against a live database
-- re-opened everything 011 had closed — blanket table SELECT back
-- (including the host price columns), and the two views back to their
-- tenant-unfiltered, creator-privileged shape. A deployment step must
-- never widen access as a step toward narrowing it; partial or
-- out-of-order application must only ever be MORE restrictive.
--
-- So: this file is policies (and their guard triggers) only. The role, all
-- privileges, and all views live in 011, which runs immediately after it.
-- Applying 010 by itself now leaves the app role with no new privilege at
-- all — the safe direction to fail in.

-- ══════════════════════════════════════════════════════════════════════
-- ⟨fnw-01⟩ تصريح الكتابة: مفتاحٌ لصفٍّ واحد، يُصرف مرّة واحدة
-- ══════════════════════════════════════════════════════════════════════
-- ثلاثة مشغّلات في هذا الملف تحرس أعمدةً لا يكتبها صاحبُها بنفسه:
--   · partners.score / type / org_id / cr_number          ⟨ptn-07⟩
--   · workers.partner_id / user_id / active               ⟨wrk-08⟩
--   · turnover_tasks.status / price_* / partner_share_pct
-- ولأن **النظام** (دوالّ 020 و030) هو من يكتبها، لزم بابٌ يمرّ منه النظام
-- وحده. كان الباب علماً منطقياً:
--
--     perform set_config('app.fn_write', 'on', true);   -- في جسم الدالة
--     ...
--     if current_setting('app.fn_write', true) = 'on' then return new; end if;
--
-- وفيه عطبٌ قاتل: `set_config(..., true)` محليٌّ **بالمعاملة** لا بالجملة،
-- ولم يكن في المستودع موضعٌ واحد يُعيده إلى 'off'. و`withRole()` في
-- `src/client.ts` يفتح **معاملة واحدة لكل طلب**، فأوّل RPC في الطلب يفتح
-- الباب ويتركه مفتوحاً إلى آخر الطلب:
--
--     select fn_accept_offer(...);            -- يرفع العلم
--     update partners set score = 100 ...;    -- الحارس يرى 'on' ⇒ يمرّ
--
-- أي أن ⟨ptn-07⟩ و⟨wrk-08⟩ — اللتين أُغلقتا في W2 — كانتا مفتوحتين من هذا
-- الباب لكل طلبٍ نادى RPC واحدة قبلهما.
--
-- ── لماذا لا «شرط SET على تعريف الدالة» (فيموت العلم بخروجها) ──────────
-- جُرّب وقيس على النسخة الحيّة عند كرانل فرُفض: الدور ليس superuser، و
--   create function … set app.fn_write='on'   ⇒ permission denied to set parameter
--   alter database  … set app.fn_write='off'  ⇒ permission denied to set parameter
--   grant set on parameter app.fn_write …     ⇒ permission denied for parameter
-- فـ`set_config(..., true)` هي الآلية **الوحيدة** المتاحة لنا، وعليها بُني
-- ما يلي (LESSONS.md · ⟨fnw-01⟩).
--
-- ── الآلية: العلم لم يعد منطقياً، بل تصريحاً يحمل هويّة ما يُسمح به ─────
-- قيمته `'<الجدول>:<معرّف الصفّ>'`، وله خاصّتان تُغنيان عن انضباط الكاتب:
--
--   ١. **لا يتّسع.** يذكر الجدول والصفّ. فتصريحٌ منحته RPC للمهمة T لا
--      يمرّر كتابةً على `partners` ولا على `workers` ولا على مهمّة أخرى.
--      ولا دالّة واحدة في المستودع تمنح تصريحاً على `partners` أو
--      `workers` (مفروضٌ في tests/pgtap/060_fn_write_scope.sql)، فبابهما
--      ليس مغلقاً بل **غير موجود**.
--   ٢. **لا يعمّر.** `fn_claim_row_write` تستهلكه لحظة قبوله. فلا «إعادة
--      إلى off قبل كل return» في ٢١ موضعاً مضروبةً في عدد المخارج —
--      لا شيء يُعاد، فلا شيء يُنسى. عمر التصريح = سطر المنح، ثمّ الكتابة
--      التي تليه مباشرةً، وانتهى.
--
-- والخاصّتان مستقلّتان عمداً: لو أخفق الاستهلاك (كتابة لم تقع أصلاً) لبقي
-- تصريحٌ **لا يطابق إلا صفّه**؛ ولو وُسّع النطاق يوماً لظلّ الاستهلاك
-- يقصره على كتابة واحدة. إغلاق ⟨ptn-07⟩ صحيحٌ بأيٍّ منهما وحده.
--
-- ⚠️ حدٌّ معروف يُقال صراحةً: `app.fn_write` مُعامل مخصّص (placeholder)
-- يضبطه أيّ دور بـ`set_config`، فهو ليس حصيناً أمام من ينفّذ SQL حرّاً
-- بدور `foumn_app`. وهذا ليس تنازلاً جديداً: `app.role` نفسه GUC، ومن
-- يستطيع ضبطه يضبط `'ops'` فيتجاوز **كل** سياسة في هذا الملف. نموذج
-- الأمان كلّه يقوم على أن العميل لا يحقن SQL؛ وما يحرسه هذا التصميم هو
-- ما كُسر فعلاً: **تسرّب الإذن بين جملتين مشروعتين في معاملة واحدة**.
-- وسحب EXECUTE أدناه يُخرج المنح من سطح ما يستدعيه كود المسارات، فلا
-- يُفتح الباب سهواً من كاتب مسارٍ لا يعرف ثمن العلم.
--
-- ⚠️ القاعدة للكاتب القادم: كل UPDATE على جدولٍ محروس داخل دالة SECURITY
-- DEFINER يسبقه **سطرٌ واحد ملاصقٌ له**:
--     perform fn_grant_row_write('turnover_tasks', v_id);
--     update turnover_tasks set ... where id = v_id;
-- لا سطر بينهما، ولا سطر بعدهما. والإدراج (INSERT) لا يحتاج شيئاً:
-- الحرّاس الثلاثة `before update` ولا يرون الإدراج.
create or replace function fn_grant_row_write(p_table text, p_row_id uuid)
returns void
language plpgsql
set search_path = pg_catalog, pg_temp
as $$
begin
  -- فشلٌ بصوت: تصريحٌ بلا هويّة كاملة هو العلم القديم من جديد.
  if p_table is null or p_row_id is null then
    raise exception
      'fn_grant_row_write requires both a table name and a row id (got %, %)', p_table, p_row_id
      using errcode = '22023';
  end if;

  perform set_config('app.fn_write', p_table || ':' || p_row_id::text, true);
end;
$$;

-- المنح خارج سطح التطبيق: الدوالّ المستفيدة SECURITY DEFINER مملوكة لمالك
-- المخطّط، وفحص صلاحية التنفيذ داخلها يقع على **المالك** لا على
-- `foumn_app` — فتُنادى من داخلها ولا تُنادى من مسارٍ ولا من جلسة تطبيق.
revoke execute on function fn_grant_row_write(text, uuid) from public;

-- المقابل: صرف التصريح. يُعيد true مرّة واحدة لكل منح ويمحوه في طريقه،
-- فالكتابة الثانية — وهي كتابة المهاجم في سيناريو ⟨ptn-07⟩ — تجد الباب
-- مغلقاً. وأيّ قيمة أخرى (فارغة، أو 'on' الموروثة، أو تصريح صفٍّ آخر)
-- تُعامَل معاملةً واحدة: رفض.
--
-- و EXECUTE عليها يبقى للعموم **عمداً**: الحرّاس الثلاثة مشغّلات
-- SECURITY INVOKER تعمل بدور المُستدعي (`foumn_app` اليوم، وربما
-- `authenticated` عبر PostgREST غداً)، فسحبه منهم يجعل كل UPDATE على جدول
-- محروس يموت بـ«permission denied for function» بدل رسالة الحارس. وهي
-- غير مؤذية: لا تصنع تصريحاً بل تمحوه — أقصى ما يبلغه مهاجمٌ بها أن
-- يُبطل تصريح نفسه.
create or replace function fn_claim_row_write(p_table text, p_row_id uuid)
returns boolean
language plpgsql
set search_path = pg_catalog, pg_temp
as $$
begin
  if coalesce(current_setting('app.fn_write', true), '')
     is distinct from (p_table || ':' || p_row_id::text) then
    return false;
  end if;

  perform set_config('app.fn_write', '', true);
  return true;
end;
$$;

comment on function fn_grant_row_write(text, uuid) is
  '⟨fnw-01⟩ يمنح تصريح كتابة لصفٍّ واحد بعينه (الجدول + المعرّف) يُصرف مرّة واحدة: يُنادى من داخل دوالّ SECURITY DEFINER في sql/020 و sql/030 في السطر الملاصق لـUPDATE على جدول محروس، ولا شيء بعده. EXECUTE مسحوب من PUBLIC.';
comment on function fn_claim_row_write(text, uuid) is
  '⟨fnw-01⟩ يصرف تصريح الكتابة ويستهلكه: true مرّة واحدة لكل منح مطابق للجدول والصفّ، وfalse لأي قيمة أخرى. يناديه كل حارس أعمدة في هذا الملف قبل أي فحص آخر.';

-- ── organizations ────────────────────────────────────────────────────────
alter table organizations enable row level security;

drop policy if exists organizations_ops_all on organizations;
create policy organizations_ops_all on organizations
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists organizations_host_select on organizations;
create policy organizations_host_select on organizations
  for select using (current_app_role() = 'host_owner' and id = current_app_org());

drop policy if exists organizations_host_update on organizations;
create policy organizations_host_update on organizations
  for update using (current_app_role() = 'host_owner' and id = current_app_org())
  with check (current_app_role() = 'host_owner' and id = current_app_org());

-- ── memberships ──────────────────────────────────────────────────────────
alter table memberships enable row level security;

drop policy if exists memberships_ops_all on memberships;
create policy memberships_ops_all on memberships
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists memberships_host_select on memberships;
create policy memberships_host_select on memberships
  for select using (current_app_role() = 'host_owner' and org_id = current_app_org());

drop policy if exists memberships_host_manage_team on memberships;
create policy memberships_host_manage_team on memberships
  for insert with check (
    current_app_role() = 'host_owner' and org_id = current_app_org() and role = 'host_owner'
  );

drop policy if exists memberships_host_delete_team on memberships;
create policy memberships_host_delete_team on memberships
  for delete using (
    current_app_role() = 'host_owner' and org_id = current_app_org() and role = 'host_owner'
  );

-- ── partners / partner_slots / workers ──────────────────────────────────
alter table partners enable row level security;
alter table partner_slots enable row level security;
alter table workers enable row level security;

drop policy if exists partners_ops_all on partners;
create policy partners_ops_all on partners
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists partners_partner_select on partners;
create policy partners_partner_select on partners
  for select using (current_app_role() = 'partner_admin' and id = current_app_org());

-- ⟨ptn-07⟩ A partner_admin may edit their own contact/presentation details
-- (name, phone, districts) — never their own standing. `score` is the
-- rolling reliability rating dispatch ORDERS OFFERS BY: a partner who can
-- write it promotes itself to the front of every queue in the network.
-- `type`, `org_id` and `cr_number` are the tenancy/contract identity of the
-- company itself (a `network` partner flipping to `private` + some org_id,
-- or rewriting the CR number on the signed service contract).
--
-- The row-identity pin stays in WITH CHECK; the per-column pin CANNOT:
-- comparing NEW against the stored value needs a subquery on `partners`
-- from inside a `partners` policy, and Postgres's rewriter rejects that
-- outright ("infinite recursion detected in policy for relation ..." — the
-- same trap documented at fn_worker_has_task_on_property below). So the
-- OLD-vs-NEW comparison lives in a BEFORE UPDATE trigger, exactly as it
-- already does for turnover_tasks.status/price_* further down this file.
drop policy if exists partners_partner_update on partners;
create policy partners_partner_update on partners
  for update using (current_app_role() = 'partner_admin' and id = current_app_org())
  with check (current_app_role() = 'partner_admin' and id = current_app_org());

-- ⟨fnw-01⟩ `set search_path` على حارسٍ SECURITY INVOKER ليس تجميلاً: بدونه
-- يُبحث عن `current_app_role()` و`fn_claim_row_write()` في مسار الجلسة،
-- و`foumn_app` يملك إنشاء جداول ودوالّ في `pg_temp` — فمن يضع `pg_temp`
-- أوّلاً يزرع نسخةً من الحارس تعيد ما يشاء. المسار هنا ثابت و`pg_temp`
-- آخره. (نفس ⟨rev-06⟩ في sql/021 و sql/030.)
create or replace function fn_guard_partners_self_managed_columns() returns trigger
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
begin
  -- ① تصريح النظام لهذا الصفّ بعينه — ويُصرف **أوّلاً ومهما كان الدور**،
  --    فلا يبقى معلّقاً في المعاملة لكتابةٍ لاحقة. ولا دالّة في المستودع
  --    تمنح تصريحاً على `partners` اليوم، فهذا الفرع مغلقٌ فعليّاً: هو
  --    الباب الذي سيمرّ منه حاسب درجة الموثوقية حين يُكتب، لا باب مفتوح
  --    ينتظر من يستعمله ⟨ptn-07⟩.
  if fn_claim_row_write('partners', new.id) then
    return new;
  end if;

  -- ② التحرير الذاتي وحده مُقيَّد؛ ops يحتفظ بتجاوزه اليدوي.
  if current_app_role() is distinct from 'partner_admin' then
    return new;
  end if;

  if new.score is distinct from old.score
     or new.type is distinct from old.type
     or new.org_id is distinct from old.org_id
     or new.cr_number is distinct from old.cr_number
  then
    raise exception
      'partners.score, type, org_id and cr_number are system-assigned: a partner_admin cannot change its own standing, tenancy or CR number (ops action or system computation only)'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_partners_guard_self_managed on partners;
create trigger trg_partners_guard_self_managed
  before update on partners
  for each row execute function fn_guard_partners_self_managed_columns();

-- Host sees only the partner(s) already assigned to one of their own
-- properties (primary or backup) — never the full partner directory.
-- TODO(M2): partner *discovery* for first-time property setup needs its
-- own ops-curated read path; this policy intentionally does not provide it.
drop policy if exists partners_host_select on partners;
create policy partners_host_select on partners
  for select using (
    current_app_role() = 'host_owner'
    and exists (
      select 1 from properties p
      where p.org_id = current_app_org()
        and (p.primary_partner_id = partners.id or p.backup_partner_id = partners.id)
    )
  );

drop policy if exists partner_slots_ops_all on partner_slots;
create policy partner_slots_ops_all on partner_slots
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists partner_slots_partner_all on partner_slots;
create policy partner_slots_partner_all on partner_slots
  for all using (current_app_role() = 'partner_admin' and partner_id = current_app_org())
  with check (current_app_role() = 'partner_admin' and partner_id = current_app_org());

drop policy if exists workers_ops_all on workers;
create policy workers_ops_all on workers
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

-- Partner manages its own roster (invite, deactivate, update language).
drop policy if exists workers_partner_all on workers;
create policy workers_partner_all on workers
  for all using (current_app_role() = 'partner_admin' and partner_id = current_app_org())
  with check (current_app_role() = 'partner_admin' and partner_id = current_app_org());

-- A worker may read (and lightly update, e.g. photo/consent) their own row.
drop policy if exists workers_worker_select on workers;
create policy workers_worker_select on workers
  for select using (current_app_role() = 'worker' and id = current_app_org());

-- ⟨wrk-08⟩ The worker's own edit is limited to contact/presentation detail
-- (display_name, photo_url, lang, phone, consent_at). Pinning only `id`
-- left `partner_id` writable, and `partner_id` is this row's TENANT: a
-- worker rewriting it moves themselves into another cleaning company and,
-- through workers_partner_all / turnover_tasks scoping, into that
-- company's data. `user_id` is the login binding (re-pointing it hands the
-- row to another account) and `active` is the partner's deactivation
-- switch — a deactivated worker must not re-activate themselves.
--
-- Same mechanism note as partners above: the OLD-vs-NEW comparison cannot
-- live in WITH CHECK without a self-referencing subquery, so it is a
-- BEFORE UPDATE trigger. The trigger deliberately constrains the `worker`
-- role only — workers_partner_all still lets the employing partner manage
-- its own roster, including deactivating a worker.
drop policy if exists workers_worker_update_self on workers;
create policy workers_worker_update_self on workers
  for update using (current_app_role() = 'worker' and id = current_app_org())
  with check (current_app_role() = 'worker' and id = current_app_org());

-- ⟨fnw-01⟩ نفس ترتيب حارس `partners` أعلاه وبنفس السبب: التصريح يُصرف
-- أوّلاً (ولا دالّة تمنح تصريحاً على `workers`)، ثم الدور. و`set search_path`
-- يمنع اختطاف `fn_claim_row_write` من `pg_temp`.
create or replace function fn_guard_workers_self_managed_columns() returns trigger
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if fn_claim_row_write('workers', new.id) then
    return new;
  end if;

  if current_app_role() is distinct from 'worker' then
    return new;
  end if;

  if new.partner_id is distinct from old.partner_id
     or new.user_id is distinct from old.user_id
     or new.active is distinct from old.active
  then
    raise exception
      'workers.partner_id, user_id and active are not self-service fields: a worker cannot move themselves to another partner, re-point their login, or re-activate themselves (partner_admin or ops action only)'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_workers_guard_self_managed on workers;
create trigger trg_workers_guard_self_managed
  before update on workers
  for each row execute function fn_guard_workers_self_managed_columns();

-- Host is deliberately given NO policy on `workers` (never phones/roster —
-- see fn_task_worker_card() below for the narrow name/photo/company read).

-- ── kits / kit_items (reference catalog) ────────────────────────────────
alter table kits enable row level security;
alter table kit_items enable row level security;

drop policy if exists kits_ops_all on kits;
create policy kits_ops_all on kits
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists kits_authenticated_select on kits;
create policy kits_authenticated_select on kits
  for select using (current_app_role() is not null);

drop policy if exists kit_items_ops_all on kit_items;
create policy kit_items_ops_all on kit_items
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists kit_items_authenticated_select on kit_items;
create policy kit_items_authenticated_select on kit_items
  for select using (current_app_role() is not null);

-- ── inventory_ledger / kit_deliveries / task_kit_usage ──────────────────
alter table inventory_ledger enable row level security;
alter table kit_deliveries enable row level security;
alter table task_kit_usage enable row level security;

drop policy if exists inventory_ledger_ops_all on inventory_ledger;
create policy inventory_ledger_ops_all on inventory_ledger
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists inventory_ledger_partner_select on inventory_ledger;
create policy inventory_ledger_partner_select on inventory_ledger
  for select using (current_app_role() = 'partner_admin' and partner_id = current_app_org());

drop policy if exists kit_deliveries_ops_all on kit_deliveries;
create policy kit_deliveries_ops_all on kit_deliveries
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists kit_deliveries_partner_select on kit_deliveries;
create policy kit_deliveries_partner_select on kit_deliveries
  for select using (current_app_role() = 'partner_admin' and partner_id = current_app_org());

drop policy if exists task_kit_usage_ops_all on task_kit_usage;
create policy task_kit_usage_ops_all on task_kit_usage
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists task_kit_usage_partner_select on task_kit_usage;
create policy task_kit_usage_partner_select on task_kit_usage
  for select using (
    current_app_role() = 'partner_admin'
    and exists (
      select 1 from turnover_tasks tt
      where tt.id = task_kit_usage.task_id and tt.partner_id = current_app_org()
    )
  );
drop policy if exists task_kit_usage_host_select on task_kit_usage;
create policy task_kit_usage_host_select on task_kit_usage
  for select using (
    current_app_role() = 'host_owner'
    and exists (
      select 1 from turnover_tasks tt
      join properties p on p.id = tt.property_id
      where tt.id = task_kit_usage.task_id and p.org_id = current_app_org()
    )
  );

-- ── properties / channel_connections ────────────────────────────────────
alter table properties enable row level security;
alter table channel_connections enable row level security;

drop policy if exists properties_ops_all on properties;
create policy properties_ops_all on properties
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists properties_host_all on properties;
create policy properties_host_all on properties
  for all using (current_app_role() = 'host_owner' and org_id = current_app_org())
  with check (current_app_role() = 'host_owner' and org_id = current_app_org());

drop policy if exists properties_partner_select on properties;
create policy properties_partner_select on properties
  for select using (
    current_app_role() = 'partner_admin'
    and (primary_partner_id = current_app_org() or backup_partner_id = current_app_org())
  );

-- NOTE: this checks turnover_tasks through a SECURITY DEFINER function, not
-- an inline EXISTS subquery, on purpose. turnover_tasks_host_select (below)
-- queries `properties`; an inline subquery here would make the two tables'
-- RLS policies mutually reference each other, and Postgres's rewriter
-- rejects that outright with "infinite recursion detected in policy for
-- relation ...". The function is owned by the migration role and these
-- tables do not have FORCE ROW LEVEL SECURITY, so it bypasses RLS on its
-- own internal read (see the header note on FORCE RLS) — it is only used
-- for this existence check, never to return task data.
create or replace function fn_worker_has_task_on_property(p_property_id uuid, p_worker_id uuid)
returns boolean
language sql stable security definer
-- ⟨rev-06⟩ `pg_temp` مذكور صراحةً وفي الآخِر: دالة SECURITY DEFINER بلا ذكره
-- تبحث المخطط المؤقّت للمستدعي ضمناً، فيستطيع زرع كائن باسم مطابق.
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from turnover_tasks tt
    where tt.property_id = p_property_id and tt.assigned_worker_id = p_worker_id
  );
$$;

-- EXECUTE grant: sql/011_column_privileges_and_safe_views.sql ⟨rgr-11⟩.

drop policy if exists properties_worker_select on properties;
create policy properties_worker_select on properties
  for select using (
    current_app_role() = 'worker'
    and fn_worker_has_task_on_property(properties.id, current_app_org())
  );

-- Partner- and worker-facing API routes MUST select from
-- `partner_safe_properties` (defined in 011), never from `properties`
-- directly, so access_secret_encrypted never leaves the database outside
-- fn_reveal_access_code(). RLS above governs which ROWS come back; the
-- view and the column-level GRANTs in 011 govern which COLUMNS can. ⟨rgr-11⟩

drop policy if exists channel_connections_ops_all on channel_connections;
create policy channel_connections_ops_all on channel_connections
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists channel_connections_host_all on channel_connections;
create policy channel_connections_host_all on channel_connections
  for all using (
    current_app_role() = 'host_owner'
    and exists (select 1 from properties p where p.id = channel_connections.property_id and p.org_id = current_app_org())
  )
  with check (
    current_app_role() = 'host_owner'
    and exists (select 1 from properties p where p.id = channel_connections.property_id and p.org_id = current_app_org())
  );

-- ── bookings ─────────────────────────────────────────────────────────────
alter table bookings enable row level security;

drop policy if exists bookings_ops_all on bookings;
create policy bookings_ops_all on bookings
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists bookings_host_all on bookings;
create policy bookings_host_all on bookings
  for all using (
    current_app_role() = 'host_owner'
    and exists (select 1 from properties p where p.id = bookings.property_id and p.org_id = current_app_org())
  )
  with check (
    current_app_role() = 'host_owner'
    and exists (select 1 from properties p where p.id = bookings.property_id and p.org_id = current_app_org())
  );

drop policy if exists bookings_partner_select on bookings;
create policy bookings_partner_select on bookings
  for select using (
    current_app_role() = 'partner_admin'
    and exists (
      select 1 from properties p
      where p.id = bookings.property_id
        and (p.primary_partner_id = current_app_org() or p.backup_partner_id = current_app_org())
    )
  );

-- ── turnover_tasks (the core table) ─────────────────────────────────────
alter table turnover_tasks enable row level security;

drop policy if exists turnover_tasks_ops_all on turnover_tasks;
create policy turnover_tasks_ops_all on turnover_tasks
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

-- host_owner: read-only. All writes happen through the RPCs in
-- sql/020_functions_task_transitions.sql, which run as the table owner and
-- so bypass RLS on their own internal UPDATEs (see the header note above).
drop policy if exists turnover_tasks_host_select on turnover_tasks;
create policy turnover_tasks_host_select on turnover_tasks
  for select using (
    current_app_role() = 'host_owner'
    and exists (select 1 from properties p where p.id = turnover_tasks.property_id and p.org_id = current_app_org())
  );

drop policy if exists turnover_tasks_partner_select on turnover_tasks;
create policy turnover_tasks_partner_select on turnover_tasks
  for select using (current_app_role() = 'partner_admin' and partner_id = current_app_org());

-- worker: only their own tasks, today or tomorrow (Asia/Riyadh).
-- TODO(M2): a task started yesterday that is still `in_progress` past
-- midnight falls out of this window — revisit once real SLA data exists.
drop policy if exists turnover_tasks_worker_select on turnover_tasks;
create policy turnover_tasks_worker_select on turnover_tasks
  for select using (
    current_app_role() = 'worker'
    and assigned_worker_id = current_app_org()
    and (window_start at time zone 'Asia/Riyadh')::date
      between (now() at time zone 'Asia/Riyadh')::date
          and (now() at time zone 'Asia/Riyadh')::date + 1
  );

-- Partner/worker-facing routes MUST select from `partner_visible_tasks`
-- (defined in 011): it replaces the host's price_* columns with the
-- partner's own computed payout share. Never expose
-- price_base/kit/urgent_fee/total halalas — nor partner_share_pct, from
-- which the host total is trivially derivable — to partner_admin or worker
-- sessions. ⟨rgr-11⟩ ⟨vw-10⟩

-- Deny direct UPDATE of status/price_* columns for everyone except ops or
-- a transition function writing the one row it was granted (see the
-- ⟨fnw-01⟩ write-grant block at the top of this file; the grants are minted
-- by sql/020_functions_task_transitions.sql and sql/030).
-- This is enforced with a trigger, not RLS, because RLS's WITH CHECK
-- cannot compare OLD vs NEW column values.
--
-- ⟨fnw-01⟩ التصريح يُصرف قبل فحص الدور عمداً: لو صُرف بعده لَمرّت كتابةُ
-- ops دون استهلاكه، فيبقى معلّقاً في المعاملة حتى يتبدّل الدور (وهو ما
-- يفعله `test_as` في pgTAP، وما قد يفعله مسارٌ يبدّل السياق). الصرف أوّلاً
-- يجعل كل كتابة محروسة تُنهي التصريح مهما كان الدور.
create or replace function fn_guard_turnover_tasks_protected_columns() returns trigger
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if fn_claim_row_write('turnover_tasks', new.id) then
    return new;
  end if;

  if current_app_role() = 'ops' then
    return new;
  end if;

  if new.status is distinct from old.status
     or new.price_base_halalas is distinct from old.price_base_halalas
     or new.price_kit_halalas is distinct from old.price_kit_halalas
     or new.price_urgent_fee_halalas is distinct from old.price_urgent_fee_halalas
     or new.price_total_halalas is distinct from old.price_total_halalas
     or new.partner_share_pct is distinct from old.partner_share_pct
  then
    raise exception
      'turnover_tasks.status and price_* columns can only change through the transition RPCs (sql/020_functions_task_transitions.sql) or the ops role, not a direct UPDATE'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_turnover_tasks_guard_columns on turnover_tasks;
create trigger trg_turnover_tasks_guard_columns
  before update on turnover_tasks
  for each row execute function fn_guard_turnover_tasks_protected_columns();

-- ── task_events (append-only) ───────────────────────────────────────────
alter table task_events enable row level security;

drop policy if exists task_events_ops_all on task_events;
create policy task_events_ops_all on task_events
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists task_events_host_select on task_events;
create policy task_events_host_select on task_events
  for select using (
    current_app_role() = 'host_owner'
    and exists (
      select 1 from turnover_tasks tt join properties p on p.id = tt.property_id
      where tt.id = task_events.task_id and p.org_id = current_app_org()
    )
  );

drop policy if exists task_events_partner_select on task_events;
create policy task_events_partner_select on task_events
  for select using (
    current_app_role() = 'partner_admin'
    and exists (select 1 from turnover_tasks tt where tt.id = task_events.task_id and tt.partner_id = current_app_org())
  );

drop policy if exists task_events_worker_select on task_events;
create policy task_events_worker_select on task_events
  for select using (
    current_app_role() = 'worker'
    and exists (select 1 from turnover_tasks tt where tt.id = task_events.task_id and tt.assigned_worker_id = current_app_org())
  );

-- Inserts happen from the transition functions (owner-bypass) or directly
-- from a role recording its own event (e.g. worker geolocation ping).
--
-- ⟨evt-05⟩ This policy used to check ONLY "is this my task?", so the
-- assigned worker could insert an event of ANY type at ANY timestamp. That
-- is not a logging bug, it is a key: fn_reveal_access_code() (see
-- sql/021_function_reveal_access_code.sql) unlocks the unit's door code on
-- the strength of an `arrived` event — so a worker could author the exact
-- condition that unlocks it, backdated into a window that has since
-- closed, for a task they never travelled to. It also let a worker forge
-- `verified`, `completed`, `billed` and every other state word the SLA
-- board and the notification jobs key off.
--
-- Three things are pinned now:
--   1. TYPE  — only the handful of observations a worker's device produces
--      on its own. Every event that REPRESENTS A TRANSITION (offered,
--      accepted, worker_assigned, en_route, arrived, started, completed,
--      verified, disputed, escalated, cancelled, billed, access_code_read…)
--      is emitted exclusively by the SECURITY DEFINER functions in
--      sql/020_functions_task_transitions.sql, which run as the table owner
--      and are therefore unaffected by this policy. A worker wanting an
--      `arrived` event must call fn_mark_arrived() and satisfy its state
--      machine — which is the entire point.
--   2. TIME  — `at` must be the server's own transaction clock. `now()` is
--      also the column DEFAULT, so an insert that simply omits `at` passes;
--      any client-supplied timestamp, backdated or future, does not.
--   3. ACTOR — the event is attributed to the caller's own identity, not to
--      whoever the client names.
-- Plus the task must actually be live: a worker has nothing to observe on a
-- task that is still `offered` or already `completed` (except the offline
-- photo-upload drain, which mirrors task_photos_worker_insert above).
drop policy if exists task_events_self_insert on task_events;
create policy task_events_self_insert on task_events
  for insert with check (
    current_app_role() = 'worker'
    and task_events.at = now()
    and task_events.actor_id is not distinct from current_app_user()
    and exists (
      select 1 from turnover_tasks tt
      where tt.id = task_events.task_id
        and tt.assigned_worker_id = current_app_org()
        and (
          (
            task_events.type in ('location_ping', 'issue_reported', 'checklist_item_done')
            and tt.status in ('accepted', 'en_route', 'in_progress')
          )
          or (
            task_events.type = 'photo_uploaded'
            and (
              tt.status in ('en_route', 'in_progress')
              or (tt.status = 'completed' and tt.pending_upload)
            )
          )
        )
    )
  );

-- Truly append-only: nobody, including ops, may UPDATE or DELETE a
-- recorded event — corrections happen by appending a new event instead.
create or replace function fn_forbid_task_events_mutation() returns trigger
language plpgsql as $$
begin
  raise exception 'task_events is append-only; insert a correcting event instead of modifying % %', tg_op, old.id
    using errcode = '42501';
end;
$$;

drop trigger if exists trg_task_events_forbid_update on task_events;
create trigger trg_task_events_forbid_update
  before update on task_events for each row execute function fn_forbid_task_events_mutation();

drop trigger if exists trg_task_events_forbid_delete on task_events;
create trigger trg_task_events_forbid_delete
  before delete on task_events for each row execute function fn_forbid_task_events_mutation();

-- ── task_offers ──────────────────────────────────────────────────────────
alter table task_offers enable row level security;

drop policy if exists task_offers_ops_all on task_offers;
create policy task_offers_ops_all on task_offers
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists task_offers_partner_select on task_offers;
create policy task_offers_partner_select on task_offers
  for select using (current_app_role() = 'partner_admin' and partner_id = current_app_org());

drop policy if exists task_offers_host_select on task_offers;
create policy task_offers_host_select on task_offers
  for select using (
    current_app_role() = 'host_owner'
    and exists (
      select 1 from turnover_tasks tt join properties p on p.id = tt.property_id
      where tt.id = task_offers.task_id and p.org_id = current_app_org()
    )
  );

-- ── checklist_templates / checklist_results ─────────────────────────────
alter table checklist_templates enable row level security;
alter table checklist_results enable row level security;

drop policy if exists checklist_templates_ops_all on checklist_templates;
create policy checklist_templates_ops_all on checklist_templates
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists checklist_templates_authenticated_select on checklist_templates;
create policy checklist_templates_authenticated_select on checklist_templates
  for select using (current_app_role() is not null);

drop policy if exists checklist_results_ops_all on checklist_results;
create policy checklist_results_ops_all on checklist_results
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists checklist_results_host_select on checklist_results;
create policy checklist_results_host_select on checklist_results
  for select using (
    current_app_role() = 'host_owner'
    and exists (
      select 1 from turnover_tasks tt join properties p on p.id = tt.property_id
      where tt.id = checklist_results.task_id and p.org_id = current_app_org()
    )
  );

drop policy if exists checklist_results_partner_select on checklist_results;
create policy checklist_results_partner_select on checklist_results
  for select using (
    current_app_role() = 'partner_admin'
    and exists (select 1 from turnover_tasks tt where tt.id = checklist_results.task_id and tt.partner_id = current_app_org())
  );

-- Execution detail (not `status`/price_*), so the assigned worker may
-- write it directly while the task is in an active execution state.
drop policy if exists checklist_results_worker_all on checklist_results;
create policy checklist_results_worker_all on checklist_results
  for all using (
    current_app_role() = 'worker'
    and exists (
      select 1 from turnover_tasks tt
      where tt.id = checklist_results.task_id
        and tt.assigned_worker_id = current_app_org()
        and tt.status in ('en_route', 'in_progress')
    )
  )
  with check (
    current_app_role() = 'worker'
    and exists (
      select 1 from turnover_tasks tt
      where tt.id = checklist_results.task_id
        and tt.assigned_worker_id = current_app_org()
        and tt.status in ('en_route', 'in_progress')
    )
  );

-- ── task_photos ──────────────────────────────────────────────────────────
alter table task_photos enable row level security;

drop policy if exists task_photos_ops_all on task_photos;
create policy task_photos_ops_all on task_photos
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists task_photos_host_select on task_photos;
create policy task_photos_host_select on task_photos
  for select using (
    current_app_role() = 'host_owner'
    and exists (
      select 1 from turnover_tasks tt join properties p on p.id = tt.property_id
      where tt.id = task_photos.task_id and p.org_id = current_app_org()
    )
  );

drop policy if exists task_photos_partner_select on task_photos;
create policy task_photos_partner_select on task_photos
  for select using (
    current_app_role() = 'partner_admin'
    and exists (select 1 from turnover_tasks tt where tt.id = task_photos.task_id and tt.partner_id = current_app_org())
  );

-- ⟨pht-06⟩ This used to be a single FOR ALL policy with no state condition:
-- the assigned worker could UPDATE or DELETE their own before/after photos
-- at any point — after `completed`, after `verified`, and (worst) while the
-- task was `disputed`. Those photos ARE the evidence every dispute,
-- re-clean decision and invoice line rests on. Deleting them is deleting
-- the claim against the worker.
--
-- So the policy is split, and photos are treated like task_events: they
-- accumulate, they do not get rewritten.
--   SELECT — the assigned worker always sees their own task's photos,
--            whatever the state (they must be able to review what they
--            submitted).
--   INSERT — only while the task is actually being executed, plus the one
--            documented late path: a `completed` task still flagged
--            `pending_upload`, i.e. the offline upload queue draining
--            after the worker pressed "إنهاء" (see fn_complete_task and
--            fn_verify_task, which refuses to verify while that flag is
--            set — so the window closes by itself).
--   UPDATE/DELETE — only while the task is `en_route`/`in_progress`
--            (retaking a blurred shot mid-job). Never at or after
--            `completed`, and never during `disputed`.
-- ops keeps its FOR ALL override above, audited via audit_log.
drop policy if exists task_photos_worker_all on task_photos;

drop policy if exists task_photos_worker_select on task_photos;
create policy task_photos_worker_select on task_photos
  for select using (
    current_app_role() = 'worker'
    and exists (
      select 1 from turnover_tasks tt
      where tt.id = task_photos.task_id and tt.assigned_worker_id = current_app_org()
    )
  );

drop policy if exists task_photos_worker_insert on task_photos;
create policy task_photos_worker_insert on task_photos
  for insert with check (
    current_app_role() = 'worker'
    and exists (
      select 1 from turnover_tasks tt
      where tt.id = task_photos.task_id
        and tt.assigned_worker_id = current_app_org()
        and (
          tt.status in ('en_route', 'in_progress')
          or (tt.status = 'completed' and tt.pending_upload)
        )
    )
  );

drop policy if exists task_photos_worker_update on task_photos;
create policy task_photos_worker_update on task_photos
  for update using (
    current_app_role() = 'worker'
    and exists (
      select 1 from turnover_tasks tt
      where tt.id = task_photos.task_id
        and tt.assigned_worker_id = current_app_org()
        and tt.status in ('en_route', 'in_progress')
    )
  )
  with check (
    current_app_role() = 'worker'
    and exists (
      select 1 from turnover_tasks tt
      where tt.id = task_photos.task_id
        and tt.assigned_worker_id = current_app_org()
        and tt.status in ('en_route', 'in_progress')
    )
  );

drop policy if exists task_photos_worker_delete on task_photos;
create policy task_photos_worker_delete on task_photos
  for delete using (
    current_app_role() = 'worker'
    and exists (
      select 1 from turnover_tasks tt
      where tt.id = task_photos.task_id
        and tt.assigned_worker_id = current_app_org()
        and tt.status in ('en_route', 'in_progress')
    )
  );

-- ── plans / subscriptions / price_book ──────────────────────────────────
alter table plans enable row level security;
alter table subscriptions enable row level security;
alter table price_book enable row level security;

drop policy if exists plans_ops_all on plans;
create policy plans_ops_all on plans
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists plans_authenticated_select on plans;
create policy plans_authenticated_select on plans
  for select using (current_app_role() is not null);

drop policy if exists price_book_ops_all on price_book;
create policy price_book_ops_all on price_book
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists price_book_authenticated_select on price_book;
create policy price_book_authenticated_select on price_book
  for select using (current_app_role() is not null);

drop policy if exists subscriptions_ops_all on subscriptions;
create policy subscriptions_ops_all on subscriptions
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists subscriptions_host_select on subscriptions;
create policy subscriptions_host_select on subscriptions
  for select using (
    current_app_role() = 'host_owner'
    and exists (select 1 from properties p where p.id = subscriptions.property_id and p.org_id = current_app_org())
  );

-- ── invoices / invoice_lines / price_adjustments / payments ────────────
alter table invoices enable row level security;
alter table invoice_lines enable row level security;
alter table price_adjustments enable row level security;
alter table payments enable row level security;

drop policy if exists invoices_ops_all on invoices;
create policy invoices_ops_all on invoices
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists invoices_host_select on invoices;
create policy invoices_host_select on invoices
  for select using (current_app_role() = 'host_owner' and org_id = current_app_org());

drop policy if exists invoice_lines_ops_all on invoice_lines;
create policy invoice_lines_ops_all on invoice_lines
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists invoice_lines_host_select on invoice_lines;
create policy invoice_lines_host_select on invoice_lines
  for select using (
    current_app_role() = 'host_owner'
    and exists (select 1 from invoices i where i.id = invoice_lines.invoice_id and i.org_id = current_app_org())
  );

drop policy if exists price_adjustments_ops_all on price_adjustments;
create policy price_adjustments_ops_all on price_adjustments
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists price_adjustments_host_select on price_adjustments;
create policy price_adjustments_host_select on price_adjustments
  for select using (
    current_app_role() = 'host_owner'
    and exists (select 1 from invoices i where i.id = price_adjustments.invoice_id and i.org_id = current_app_org())
  );

drop policy if exists payments_ops_all on payments;
create policy payments_ops_all on payments
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists payments_host_select on payments;
create policy payments_host_select on payments
  for select using (current_app_role() = 'host_owner' and org_id = current_app_org());

-- ── partner_payouts ──────────────────────────────────────────────────────
alter table partner_payouts enable row level security;

drop policy if exists partner_payouts_ops_all on partner_payouts;
create policy partner_payouts_ops_all on partner_payouts
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');
drop policy if exists partner_payouts_partner_select on partner_payouts;
create policy partner_payouts_partner_select on partner_payouts
  for select using (current_app_role() = 'partner_admin' and partner_id = current_app_org());

-- ── notifications / whatsapp_inbound ────────────────────────────────────
alter table notifications enable row level security;
alter table whatsapp_inbound enable row level security;

drop policy if exists notifications_ops_all on notifications;
create policy notifications_ops_all on notifications
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists whatsapp_inbound_ops_all on whatsapp_inbound;
create policy whatsapp_inbound_ops_all on whatsapp_inbound
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

-- ── audit_log / ratings ──────────────────────────────────────────────────
alter table audit_log enable row level security;
alter table ratings enable row level security;

drop policy if exists audit_log_ops_all on audit_log;
create policy audit_log_ops_all on audit_log
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

drop policy if exists ratings_ops_all on ratings;
create policy ratings_ops_all on ratings
  for all using (current_app_role() = 'ops') with check (current_app_role() = 'ops');

-- ⟨rat-09⟩ The ownership check alone (does this task belong to my org?)
-- left `partner_id` free: a host could file a 1-star rating against ANY
-- partner in the network by naming their own task and someone else's
-- partner id. Ratings feed partners.score, which orders dispatch offers —
-- so that is a write into a competitor's standing.
--
-- The rating is therefore pinned to the partner that actually performed
-- the task. `tt.partner_id` is NULL for a task nobody accepted yet, and
-- `NULL = ratings.partner_id` is NULL, not true — an unassigned task
-- cannot be rated at all, which is the correct failure direction.
drop policy if exists ratings_host_all on ratings;
create policy ratings_host_all on ratings
  for all using (
    current_app_role() = 'host_owner'
    and exists (
      select 1 from turnover_tasks tt join properties p on p.id = tt.property_id
      where tt.id = ratings.task_id
        and p.org_id = current_app_org()
        and tt.partner_id = ratings.partner_id
    )
  )
  with check (
    current_app_role() = 'host_owner'
    and exists (
      select 1 from turnover_tasks tt join properties p on p.id = tt.property_id
      where tt.id = ratings.task_id
        and p.org_id = current_app_org()
        and tt.partner_id = ratings.partner_id
    )
  );

drop policy if exists ratings_partner_select on ratings;
create policy ratings_partner_select on ratings
  for select using (current_app_role() = 'partner_admin' and partner_id = current_app_org());

-- ── fn_task_worker_card: the ONLY way host_owner reads worker identity ──
-- Host never gets a row-level grant on `workers` (see above) — this
-- SECURITY DEFINER function is the sanctioned narrow read: name, photo,
-- and partner/company name for the worker assigned to one of the host's
-- own tasks, never the phone number.
create or replace function fn_task_worker_card(p_task_id uuid)
returns table (worker_display_name text, worker_photo_url text, partner_name text)
language plpgsql
security definer
-- ⟨rev-06⟩ انظر الملاحظة عند fn_worker_has_task_on_property أعلاه.
set search_path = public, pg_temp
as $$
begin
  if current_app_role() <> 'host_owner' then
    raise exception 'fn_task_worker_card is for host_owner only' using errcode = '42501';
  end if;

  if not exists (
    select 1 from turnover_tasks tt join properties p on p.id = tt.property_id
    where tt.id = p_task_id and p.org_id = current_app_org()
  ) then
    raise exception 'task % not found for this organization', p_task_id using errcode = '42501';
  end if;

  return query
    select w.display_name, w.photo_url, pa.name
    from turnover_tasks tt
    join workers w on w.id = tt.assigned_worker_id
    join partners pa on pa.id = w.partner_id
    where tt.id = p_task_id;
end;
$$;

-- EXECUTE grant: sql/011_column_privileges_and_safe_views.sql ⟨rgr-11⟩.
