-- مولَّد تلقائياً من packages/db/sql/040_triggers_inventory_and_billing.sql
-- لا تحرّر هذا الملف — حرّر المصدر ثم: npm run supabase:migrations --workspace=@foumn/db

-- 040_triggers_inventory_and_billing.sql
-- Three side effects that must never depend on the app remembering to
-- trigger them: kit consumption when a task completes, an invoice line
-- when a task is verified, and outbox notification rows for the
-- lifecycle events partners/hosts/workers need pinged about.
--
-- `notifications.to` stores a resolvable target, not a raw phone number —
-- this package has no `users` table (better-auth owns it) and
-- `organizations`/`partners` don't carry a phone column of their own, so
-- rows are addressed as 'org:<uuid>' | 'partner:<uuid>' | 'worker:<uuid>'.
-- jobs/notify (outside packages/db) is expected to resolve that to an
-- actual WhatsApp/SMS recipient via the auth layer before sending.
-- TODO(M2): if that indirection proves awkward, the auth-owning package
-- should expose a `phone_for(target)` SQL function this trigger can call
-- directly instead.
--
-- ═══════════════════════════════════════════════════════════════════════
-- موجة W3 — نزاهة الفوترة ⟨bill-01⟩ ⟨bill-02⟩ ⟨inv-01⟩ ⟨rev-06⟩
-- ═══════════════════════════════════════════════════════════════════════
-- ثلاث نتائج من مراجعة 2026-09-20 تعيش كلها في هذا الملف:
--
--   ⟨bill-01⟩ 🔴 المسار المدعوم `verified → disputed → verified` كان يُدخل
--             سطر فاتورة **ثانياً** لنفس المهمة ويزيد مجاميع الفاتورة مرة
--             أخرى ⇒ المضيف يُحاسَب مرتين على دوران واحد. ولا قيد فريد
--             يمنع ذلك. العلاج بطبقتين: قيد فريد على (task_id) في
--             invoice_lines، و**اشتقاق** المجاميع بالجمع لا بالزيادة
--             التراكمية (`total += x`). الزيادة التراكمية تنحرف عند كل
--             إعادة؛ الاشتقاق لا يمكن أن ينحرف.
--
--   ⟨bill-02⟩ 🟡 `fn_get_or_create_weekly_invoice` كانت تقرأ ثم تُدخل بلا
--             قفل ولا معالجة تعارض ولا قيد فريد ⇒ اعتمادان متزامنان
--             يُنشئان فاتورتين للمؤسسة نفسها والأسبوع نفسه. صارت: قيد فريد
--             على (org_id, period_start, period_end) + إدراج أوّلاً بمعالجة
--             تعارض — لا `select` ثم `insert`.
--
--   ⟨inv-01⟩  🟡 تنبيه نقص المخزون كان يُطلق عند **كل** إدخال في
--             inventory_ledger ما دام الرصيد تحت الحد، وكل مهمة مكتملة
--             تُدخل صفّاً ⇒ الشريك يتلقّى إشعارين عند كل مهمة إلى الأبد.
--             صار التنبيه عند **عبور** الحد لا عند البقاء تحته.
--
--   ⟨rev-06⟩  كل دالة SECURITY DEFINER هنا تحمل
--             `set search_path = public, pg_temp`. بلا ذكر pg_temp صراحةً
--             يبحثه Postgres **أوّلاً**، فيكفي أن يزرع المستدعي
--             `pg_temp.invoice_lines` ليُختطف كل ما تكتبه دالة تعمل
--             بصلاحيات المالك. ذكره **آخراً** يسدّ ذلك.
--
-- ═══════════════════════════════════════════════════════════════════════
-- موجة W3-fix — مراجعة 2026-09-20 على الموجة أعلاه
-- ═══════════════════════════════════════════════════════════════════════
--   ⟨w3-01⟩ 🔴 `invoices_org_period_uq` كان **غير مشروط**، فإلغاء فاتورة
--           (`void`) وإعادة إصدارها لنفس الفترة مستحيل بنيوياً إلى الأبد:
--           المستند الملغى يحتلّ المفتاح ولا يُحذف (تسلسله جزء من سجلّ
--           ZATCA). صار القيد **جزئياً** يستثني `void` وحدها. التبرير
--           الكامل عند موضع القيد بالأسفل.
--
--   ⟨w3-02⟩ 🔴 كتلة الترحيل كانت تقسم الحالات الستّ إلى `draft` و«غير
--           مسوّدة»، فتخلط `void` بـ`paid` و`overdue` بـ`issued`. صارت
--           تصنّفها صراحةً في ثلاثة أصناف (مفتوح / حيّ / ملغى)، وحارس تعداد
--           يوقف التطبيق إن ظهرت حالة سابعة غير محسومة.
--
--   ⟨w3-03⟩ 🔴 حارس الدفعات في كتلة الترحيل كان يعدّ الدفعات على **كل**
--           صفوف المجموعة، بما فيها المستند الصادر المدفوع الذي لا تلمسه
--           الكتلة أصلاً — فيُفشل الهجرة على حالة طبيعية تماماً. صار مقصوراً
--           على المسوّدات، وهي الصفوف الوحيدة التي تُحذف أو يتغيّر تاريخها.
--
--   ⟨w3-04⟩ 🔴 القيدان الفريدان كانا يعيشان في SQL خام فقط، ومخطط Drizzle
--           لا يراهما ⇒ أي `drizzle-kit push/generate` يُسقطهما. صارا
--           معلنَين في `packages/db/src/schema/billing.ts` بنفس الاسم ونفس
--           الشرط — مصدر حقيقة واحد لا اثنان يتباعدان بصمت.
--
--   ⟨w3-06⟩ 🟡 أثر الحذف المالي كان `raise notice` فقط، و
--           `scripts/apply-sql.mjs` يمرّر `onnotice: () => {}` فيبتلعه —
--           حذف أسطر فواتير وفواتير وترحيل فترات بلا أثر باقٍ على الإطلاق.
--           كل عملية مدمّرة هنا تكتب الآن صفّاً في `audit_log` يحمل الصفّ
--           المحذوف كاملاً في `before`. الـ`notice` بقي للإنسان الذي يراقب،
--           والـ`audit_log` هو الأثر الذي يبقى.
--
-- 🛡️ الضريبة شاملة داخل السعر ولا تُمسّ: كل المبالغ هللات صحيحة شاملة
-- ضريبة 15%، والضريبة تُستخرَج من الداخل (× 15 ÷ 115) لا تُضاف فوق المبلغ.
-- فاتورة 85.00 ر.س = 73.91 صافياً + 11.09 ضريبة، و73.91 × 1.15 = 85.00
-- بالضبط. محروسة في tests/pgtap/041_invoice_integrity.sql.
--
-- ⚠️ ملف الهجرة هذا يُعاد تطبيقه على قاعدة **تحمل بيانات**: كل جملة أدناه
-- idempotent، وكتل الإصلاح تفحص قبل أن تكتب وتخرج بلا أثر في التشغيل
-- الثاني.

-- ── kit consumption on completion ───────────────────────────────────────
create or replace function fn_task_kit_consumption() returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.status = 'completed' and old.status is distinct from 'completed' and new.kit_id is not null and new.partner_id is not null then
    insert into task_kit_usage (task_id, kit_id, quantity) values (new.id, new.kit_id, 1);
    insert into inventory_ledger (partner_id, kit_id, delta, reason, task_id, note)
      values (new.partner_id, new.kit_id, -1, 'task', new.id, 'auto: task completed');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_turnover_tasks_kit_consumption on turnover_tasks;
create trigger trg_turnover_tasks_kit_consumption
  after update of status on turnover_tasks
  for each row execute function fn_task_kit_consumption();

-- Low-stock alert: "تنبيه عند الهبوط تحت استهلاك أسبوع".
-- TODO(M2): "a week's usage" is approximated as 7 units — replace with a
-- rolling 7-day consumption average per partner/kit once there is real data.
--
-- ⟨inv-01⟩ **الهبوط** لا **البقاء**. الشرط السابق كان `if v_balance < 7`
-- وحده: وهو صحيح عند أول هبوط، ثم يبقى صحيحاً عند كل صفّ لاحق. وكل مهمة
-- مكتملة تُدخل صفّاً (fn_task_kit_consumption أعلاه)، فشريك رصيده 3 يتلقّى
-- إشعارين عند كل مهمة ينفّذها — إلى أن يعيد التخزين. إشعار يتكرّر بلا سبب
-- جديد يُقرأ كضجيج، ثم يُتجاهل الإشعار المهم معه.
--
-- فالشرط صار **عبور** الحد: الرصيد قبل هذا الصفّ كان عند الحد أو فوقه،
-- وصار تحته بعده. ومعه كبح زمني (24 ساعة لكل شريك/صنف) لسببين:
--   1. إدراج متعدّد الصفوف في جملة واحدة: مشغّلات AFTER ROW تُنفَّذ بعد
--      اكتمال الجملة، فكل صفّ يرى مجموع الجملة كاملاً ويحسب «قبل» بطرح
--      دلتاه وحده ⇒ صفّان قد يريان العبور نفسه. الكبح يجعلهما إشعاراً واحداً.
--   2. سباق بين جلستين تُدخلان صفّين متزامنين.
-- العبور مرة أخرى بعد إعادة التخزين وانقضاء الكبح يُنبّه من جديد — وهو
-- المطلوب: الحدث هو العبور، لا الحالة.
create or replace function fn_inventory_low_stock_check() returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_threshold constant integer := 7;
  v_balance_after  integer;
  v_balance_before integer;
  v_had_prior_rows boolean;
  v_recently_alerted boolean;
begin
  -- مشغّل AFTER INSERT: الصفّ الجديد داخل المجموع وداخل العدّ أصلاً.
  select coalesce(sum(delta), 0)::integer, count(*) > 1
    into v_balance_after, v_had_prior_rows
  from inventory_ledger
  where partner_id = new.partner_id and kit_id = new.kit_id;

  v_balance_before := v_balance_after - new.delta;

  -- أول صفّ على الإطلاق لهذا (الشريك، الصنف) لا «قبل» له: يُعامَل كعبور إن
  -- كان الرصيد الناتج تحت الحد، فلا يُبتلع أول تنبيه بحجّة غياب تاريخ.
  if not (v_balance_after < v_threshold
          and (not v_had_prior_rows or v_balance_before >= v_threshold)) then
    return new;
  end if;

  select exists (
    select 1 from notifications n
    where n.template = 'kit_low_stock'
      and n."to" = 'partner:' || new.partner_id
      and n.payload->>'kit_id' = new.kit_id::text
      and n.created_at > now() - interval '24 hours'
  ) into v_recently_alerted;

  if v_recently_alerted then
    return new;
  end if;

  insert into notifications (channel, "to", template, lang, payload)
  values ('whatsapp', 'partner:' || new.partner_id, 'kit_low_stock', 'ar',
    jsonb_build_object('partner_id', new.partner_id, 'kit_id', new.kit_id, 'balance', v_balance_after));
  insert into notifications (channel, "to", template, lang, payload)
  values ('in_app', 'ops', 'kit_low_stock', 'ar',
    jsonb_build_object('partner_id', new.partner_id, 'kit_id', new.kit_id, 'balance', v_balance_after));

  return new;
end;
$$;

drop trigger if exists trg_inventory_ledger_low_stock on inventory_ledger;
create trigger trg_inventory_ledger_low_stock
  after insert on inventory_ledger
  for each row execute function fn_inventory_low_stock_check();

-- ═══════════════════════════════════════════════════════════════════════
-- إصلاح البيانات القائمة **قبل** فرض القيود ⟨bill-01⟩ ⟨bill-02⟩
-- ═══════════════════════════════════════════════════════════════════════
-- الجدولان يحملان بيانات على النسخة الحيّة، والقيد الفريد يفشل على أي تكرار
-- قائم. فالكتلتان أدناه تفحصان أولاً:
--   • تكرار **آمن** الإصلاح (مسوّدة، ونفس المبلغ) ⇒ يُصلَح آلياً ويُسجَّل notice.
--   • تكرار على مستند **صادر**، أو بمبالغ مختلفة، أو عليه دفعة ⇒ **يُرفَع خطأ
--     صريح** يسمّي الصفوف ويوقف التطبيق. المال لا يُحذف آلياً، وفاتورة صادرة
--     لا تُعدَّل بأثر رجعي (ZATCA: التصحيح بإشعار دائن مستقل). هذا فشل
--     **مغلق** مقصود: أفضل من هجرة تمرّ وتترك المضيف محاسَباً مرتين.
-- وفي التشغيل الثاني لا تجد الكتلتان شيئاً وتخرجان بلا أثر.

-- ── 1. سطر فاتورة مكرّر لنفس المهمة ────────────────────────────────────
do $$
declare
  v_bad text;
  v_deleted integer := 0;
  -- ⟨w3-06⟩ فاعل الأثر: ليس مستخدماً بل الهجرة نفسها. audit_log.actor_id
  -- نصّ حرّ، والاسم الكامل للملف يجعل صفّ الأثر مقروءاً بلا سياق خارجي.
  c_actor constant text := 'migration:sql/040_triggers_inventory_and_billing.sql';
begin
  select string_agg(distinct format('task=%s invoice=%s status=%s', il.task_id, i.id, i.status), '، ')
    into v_bad
  from invoice_lines il
  join invoices i on i.id = il.invoice_id
  where i.status <> 'draft'
    and il.task_id in (
      select task_id from invoice_lines where task_id is not null
      group by task_id having count(*) > 1
    );
  if v_bad is not null then
    raise exception
      '[040] ⟨bill-01⟩ سطر فاتورة مكرّر لمهمة على فاتورة غير مسوّدة: %. لا يُحذف آلياً — أصدر إشعاراً دائناً بقيمة السطر الزائد (fn_resolve_dispute بقرار partial_credit) ثم أعد تطبيق هذا الملف.',
      v_bad
      using errcode = '23505';
  end if;

  select string_agg(format('task=%s', task_id), '، ') into v_bad
  from (
    select task_id from invoice_lines where task_id is not null
    group by task_id having count(*) > 1 and count(distinct amount_halalas) > 1
  ) d;
  if v_bad is not null then
    raise exception
      '[040] ⟨bill-01⟩ أسطر مكرّرة لمهمة واحدة بمبالغ **مختلفة**: %. ليست تكراراً آلياً بل تصحيحاً يدوياً محتملاً — القرار بشري. أبقِ السطر الصحيح واحذف الآخر يدوياً ثم أعد التطبيق.',
      v_bad
      using errcode = '23505';
  end if;

  -- تكرار متطابق المبلغ على مسوّدة: يُبقى الأقدم (هو الذي فُوتر فعلاً)
  -- ويُحذف الفائض. المجاميع تُعاد اشتقاقها في الكتلة 3 أدناه.
  --
  -- ⟨w3-06⟩ الصفّ المحذوف يُحفَظ كاملاً في `audit_log.before` **قبل** أن
  -- يختفي: المبلغ والفاتورة والمهمة وتاريخ الإنشاء كلها قابلة للاسترجاع من
  -- الأثر وحده. الـ`delete ... returning` داخل CTE يضمن أن الحذف والأثر
  -- جملة واحدة — لا نافذة يقع فيها الحذف بلا أثره.
  with ranked as (
    select id, row_number() over (partition by task_id order by created_at, id) as rn
    from invoice_lines
    where task_id is not null
  ), del as (
    delete from invoice_lines il using ranked r
    where r.id = il.id and r.rn > 1
    returning il.*
  )
  insert into audit_log (actor_id, "table", row_id, before, after, reason)
  select c_actor, 'invoice_lines', d.id, to_jsonb(d), null,
         '[040] ⟨bill-01⟩ حذف سطر فاتورة مكرّر لنفس المهمة على مسوّدة (فوترة مزدوجة لدوران واحد) — أُبقي الأقدم وحُذف الفائض'
  from del d;
  get diagnostics v_deleted = row_count;

  if v_deleted > 0 then
    raise notice '[040] ⟨bill-01⟩ حُذف % سطر فاتورة مكرّراً (فوترة مزدوجة لنفس الدوران) من مسوّدات — والأثر في audit_log.', v_deleted;
  end if;
end
$$;

-- ── حارس التعداد ⟨w3-02⟩ ───────────────────────────────────────────────
-- هذا الملف يصنّف حالات الفاتورة **بالاسم** في ثلاثة مواضع: كتلة الترحيل
-- أدناه، وشرط القيد الجزئي `invoices_org_period_uq`، وقراءة
-- `fn_get_or_create_weekly_invoice`. إضافة حالة سابعة دون حسم أثرها تترك
-- الثلاثة تخمّن — وهذا بالضبط ما فعلته القسمة الثنائية القديمة حين عاملت
-- `void` معاملة `paid`. فالتطبيق يتوقّف صراحةً ويسمّي الحالة الجديدة بدل أن
-- يمرّ ويبتلعها ضمناً. سؤال واحد على كل حالة جديدة: هل تحجز (المؤسسة،
-- الفترة) فتمنع فاتورة أخرى لها، أم لا تحجزها؟
do $$
declare
  v_unknown text;
begin
  select string_agg(e.enumlabel, '، ' order by e.enumsortorder) into v_unknown
  from pg_enum e
  join pg_type t on t.oid = e.enumtypid
  where t.typname = 'invoice_status'
    and e.enumlabel not in ('draft', 'issued', 'partially_paid', 'paid', 'overdue', 'void');

  if v_unknown is not null then
    raise exception
      '[040] ⟨w3-02⟩ حالات فاتورة غير محسومة في هذا الملف: %. احسم لكلٍّ منها: هل تحجز (المؤسسة، الفترة) مثل issued/partially_paid/paid/overdue، أم لا تحجزها مثل void؟ ثم حدّث الثلاثة معاً — كتلة الترحيل، وشرط invoices_org_period_uq، وقراءة fn_get_or_create_weekly_invoice.',
      v_unknown
      using errcode = '22023';
  end if;
end
$$;

-- ── 2. فاتورتان لنفس (المؤسسة، الفترة) ─────────────────────────────────
-- الحالة المتوقّعة على النسخة الحيّة: المنطق القديم كان يبحث عن مسوّدة
-- **فقط** (`and status = 'draft'`)، فإن كانت فاتورة الأسبوع قد صدرت أنشأ
-- مسوّدة ثانية لنفس الفترة.
--
-- ⟨w3-02⟩ التصنيف صار **صريحاً** على الحالات الستّ، في ثلاثة أصناف لكلٍّ
-- منها معنى مالي مختلف تماماً:
--   • `draft` — مستند **مفتوح** لم يصدر قطّ ولا وجود قانوني له: يُدمج
--     ويُرحَّل بحرّية، ولا يُفقد منه شيء لأن أسطره تنتقل قبل حذفه.
--   • `issued` `partially_paid` `paid` `overdue` — مستندات ضريبية **حيّة**:
--     صدرت للمضيف وتحمل تسلسلاً ورمز QR، فلا تُمسّ ولا تُدمج. الفرق بينها
--     في **السداد** لا في الوجود، وأيٌّ منها يحجز الفترة تماماً كالأخرى —
--     ولهذا كان خلط `overdue` بـ«غير مسوّدة» يصحّ بالصدفة لا بالقصد، وخلط
--     `void` بها خطأً كاملاً.
--   • `void` — مستند **ملغى**: لا أثر مالي له، ولا يحجز الفترة، ولا يُحذف
--     أبداً (تسلسله جزء من سجلّ ZATCA المتّصل). فهو خارج هذه الكتلة كلياً —
--     لا يُعدّ في التكرار، ولا يمنع ترحيلاً، ولا يُدمج.
--
-- ⟨w3-03⟩ وحارس الدفعات صار مقصوراً على الصفوف التي **ستُمسّ فعلاً**. قبلُ
-- كان يعدّ أي دفعة على أي صفّ في المجموعة، بما فيها المستند الصادر المدفوع
-- الذي لا تلمسه هذه الكتلة أصلاً — فالحالة الطبيعية تماماً (فاتورة صادرة
-- مدفوعة + مسوّدة شاردة لنفس الأسبوع) كانت تُفشل الهجرة، مع أنّ المعالجة
-- الصحيحة لها — ترحيل المسوّدة — مكتوبة بعدها بأسطر. الحارس الآن على
-- المسوّدات وحدها: هي الصفوف التي تُحذف (فتُفقد رابطة `payments.invoice_id`
-- بـ`on delete set null`) أو يتغيّر تاريخ فترتها.
do $$
declare
  v_grp record;
  v_keep_draft uuid;
  v_drafts integer;
  v_live integer;
  v_other integer;
  v_draft_payments integer;
  v_ps date;
  v_guard integer;
  v_n integer;
  v_merged integer := 0;
  v_moved integer := 0;
  c_actor constant text := 'migration:sql/040_triggers_inventory_and_billing.sql';
begin
  for v_grp in
    -- `status <> 'void'` هنا وفي كل استعلام أدناه: الملغى لا يشارك في
    -- التكرار أصلاً، تماماً كما لا يشارك في القيد الجزئي. فمجموعة فيها
    -- فاتورة ملغاة وأخرى مُعاد إصدارها ليست تكراراً ولا تدخل هذه الحلقة.
    select org_id, period_start, period_end
    from invoices
    where status <> 'void'
    group by org_id, period_start, period_end
    having count(*) > 1
  loop
    -- الاستعلام الفرعي في قائمة الأعمدة لا داخل `filter`: شرط `filter`
    -- لا يقبل استعلاماً فرعياً.
    select count(*) filter (where s.is_draft),
           count(*) filter (where s.is_live),
           count(*) filter (where not s.is_draft and not s.is_live),
           count(*) filter (where s.is_draft and s.has_payment)
      into v_drafts, v_live, v_other, v_draft_payments
    from (
      select (i.status = 'draft') as is_draft,
             (i.status in ('issued', 'partially_paid', 'paid', 'overdue')) as is_live,
             exists (select 1 from payments p where p.invoice_id = i.id) as has_payment
      from invoices i
      where i.org_id = v_grp.org_id
        and i.period_start = v_grp.period_start
        and i.period_end = v_grp.period_end
        and i.status <> 'void'
    ) s;

    -- شبكة أمان ثانية خلف حارس التعداد أعلاه: صفّ لا هو مسوّدة ولا حيّ ولا
    -- ملغى ⇒ التصنيف لم يعد يغطّي الواقع، والصمت هنا يعني معاملته عشوائياً.
    if v_other > 0 then
      raise exception
        '[040] ⟨w3-02⟩ % فاتورة بحالة خارج التصنيف (لا draft ولا حيّة ولا void) لنفس المؤسسة والفترة (org=%، %..%). لا تخمين على مستند مالي — احسم الحالة في هذا الملف أولاً.',
        v_other, v_grp.org_id, v_grp.period_start, v_grp.period_end
        using errcode = '22023';
    end if;

    if v_live > 1 then
      raise exception
        '[040] ⟨bill-02⟩ % مستنداً ضريبياً حيّاً (issued/partially_paid/paid/overdue) لنفس المؤسسة والفترة (org=%، %..%). لا دمج آلي لمستند صادر — ألغِ الزائد بـvoid أو سوِّ الحالة بإشعار دائن ثم أعد التطبيق.',
        v_live, v_grp.org_id, v_grp.period_start, v_grp.period_end
        using errcode = '23505';
    end if;

    if v_draft_payments > 0 then
      raise exception
        '[040] ⟨bill-02⟩ مسوّدة مكرّرة عليها دفعة لنفس المؤسسة والفترة (org=%، %..%). الدفعة تربط المبلغ بمستند بعينه، وحذف المسوّدة يقطع الرابطة (payments.invoice_id ⇐ null) — القرار بشري. (الدفعة على المستند الصادر لا تعني هذه الكتلة: هي لا تمسّه.)',
        v_grp.org_id, v_grp.period_start, v_grp.period_end
        using errcode = '23505';
    end if;

    -- دمج المسوّدات في أقدمها
    select id into v_keep_draft from invoices
    where org_id = v_grp.org_id and period_start = v_grp.period_start and period_end = v_grp.period_end
      and status = 'draft'
    order by seq
    limit 1;

    if v_keep_draft is not null and v_drafts > 1 then
      -- ⟨w3-06⟩ الأثر يُكتب **قبل** التحديث: قيمة `invoice_id` القديمة لا
      -- تُستردّ من `returning` (لا `OLD` في RETURNING قبل PG18)، فتُقرأ من
      -- الصفّ نفسه قبل أن تتغيّر.
      insert into audit_log (actor_id, "table", row_id, before, after, reason)
      select c_actor, 'invoice_lines', il.id,
             jsonb_build_object('invoice_id', il.invoice_id, 'amount_halalas', il.amount_halalas, 'task_id', il.task_id),
             jsonb_build_object('invoice_id', v_keep_draft),
             '[040] ⟨bill-02⟩ نقل سطر فاتورة من مسوّدة مكرّرة إلى المسوّدة المُبقاة لنفس (المؤسسة، الفترة)'
      from invoice_lines il
      where il.invoice_id in (
        select id from invoices
        where org_id = v_grp.org_id and period_start = v_grp.period_start and period_end = v_grp.period_end
          and status = 'draft' and id <> v_keep_draft
      );

      update invoice_lines set invoice_id = v_keep_draft
      where invoice_id in (
        select id from invoices
        where org_id = v_grp.org_id and period_start = v_grp.period_start and period_end = v_grp.period_end
          and status = 'draft' and id <> v_keep_draft
      );

      insert into audit_log (actor_id, "table", row_id, before, after, reason)
      select c_actor, 'price_adjustments', pa.id,
             jsonb_build_object('invoice_id', pa.invoice_id, 'amount_halalas', pa.amount_halalas, 'credit_note_seq', pa.credit_note_seq),
             jsonb_build_object('invoice_id', v_keep_draft),
             '[040] ⟨bill-02⟩ نقل تسوية/إشعار دائن من مسوّدة مكرّرة إلى المسوّدة المُبقاة لنفس (المؤسسة، الفترة)'
      from price_adjustments pa
      where pa.invoice_id in (
        select id from invoices
        where org_id = v_grp.org_id and period_start = v_grp.period_start and period_end = v_grp.period_end
          and status = 'draft' and id <> v_keep_draft
      );

      update price_adjustments set invoice_id = v_keep_draft
      where invoice_id in (
        select id from invoices
        where org_id = v_grp.org_id and period_start = v_grp.period_start and period_end = v_grp.period_end
          and status = 'draft' and id <> v_keep_draft
      );

      -- الحذف وأثره جملة واحدة: `delete ... returning` داخل CTE يحمل الصفّ
      -- المحذوف كاملاً إلى `audit_log.before`.
      with del as (
        delete from invoices
        where org_id = v_grp.org_id and period_start = v_grp.period_start and period_end = v_grp.period_end
          and status = 'draft' and id <> v_keep_draft
        returning *
      )
      insert into audit_log (actor_id, "table", row_id, before, after, reason)
      select c_actor, 'invoices', d.id, to_jsonb(d),
             jsonb_build_object('merged_into', v_keep_draft),
             '[040] ⟨bill-02⟩ حذف مسوّدة فاتورة مكرّرة لنفس (المؤسسة، الفترة) بعد نقل أسطرها وتسوياتها إلى المسوّدة الأقدم'
      from del d;
      get diagnostics v_n = row_count;

      if v_n > 0 then
        v_merged := v_merged + 1;
      end if;
    end if;

    -- بقي مستند ضريبي **حيّ** في الفترة نفسها ⇒ تُرحَّل المسوّدة إلى أول
    -- أسبوع خالٍ. الملغى لا يجعل الأسبوع مشغولاً — لا هنا ولا في القيد.
    if v_keep_draft is not null and v_live = 1 then
      v_ps := v_grp.period_start;
      v_guard := 0;
      loop
        v_ps := v_ps + 7;
        v_guard := v_guard + 1;
        exit when not exists (
          select 1 from invoices
          where org_id = v_grp.org_id and period_start = v_ps and period_end = v_ps + 6
            and status <> 'void'
        );
        if v_guard > 52 then
          raise exception
            '[040] ⟨bill-02⟩ لا أسبوع خالٍ خلال سنة بعد % للمؤسسة % لترحيل المسوّدة المكرّرة إليه.',
            v_grp.period_start, v_grp.org_id
            using errcode = '22023';
        end if;
      end loop;

      insert into audit_log (actor_id, "table", row_id, before, after, reason)
      values (c_actor, 'invoices', v_keep_draft,
              jsonb_build_object('period_start', v_grp.period_start, 'period_end', v_grp.period_end),
              jsonb_build_object('period_start', v_ps, 'period_end', v_ps + 6),
              '[040] ⟨bill-02⟩ ترحيل مسوّدة كانت تجاور مستنداً ضريبياً حيّاً لنفس الفترة إلى أول أسبوع خالٍ — المستند الحيّ لم يُمسّ');

      update invoices set period_start = v_ps, period_end = v_ps + 6 where id = v_keep_draft;
      v_moved := v_moved + 1;
      raise notice
        '[040] ⟨bill-02⟩ مسوّدة كانت تجاور مستنداً ضريبياً حيّاً لنفس الفترة (%..%) رُحّلت إلى %..% — المستند لم يُمسّ، والأثر في audit_log.',
        v_grp.period_start, v_grp.period_end, v_ps, v_ps + 6;
    end if;
  end loop;

  if v_merged > 0 then
    raise notice '[040] ⟨bill-02⟩ دُمجت % مجموعة مسوّدات مكرّرة (مؤسسة/فترة) في مسوّدة واحدة — والأثر في audit_log.', v_merged;
  end if;
  if v_moved > 0 then
    raise notice '[040] ⟨bill-02⟩ رُحّلت % مسوّدة إلى أسبوع خالٍ — والأثر في audit_log.', v_moved;
  end if;
end
$$;

-- ── القيدان الفريدان ────────────────────────────────────────────────────
-- ⚠️ ⟨w3-04⟩ القيدان معلنان **مرّتين عمداً**: هنا (لأن هذا الملف هو مسار
-- الهجرة الفعلي على النسخة الحيّة)، وفي `packages/db/src/schema/billing.ts`
-- بنفس الاسم ونفس الأعمدة ونفس الشرط. الإعلان في Drizzle ليس زينة: ما لا
-- يراه المخطّط يُسقطه `drizzle-kit push/generate` عند أول توليد لاحق، فتمرّ
-- الفوترة المزدوجة من حيث سُدّت. أي تعديل على أحدهما يُعدَّل على الآخر في
-- نفس الالتزام.

-- ⟨bill-01⟩ سطر واحد لكل مهمة. task_id يقبل NULL (سطر اشتراك لا مهمة له)،
-- وPostgres يعتبر كل NULL مميّزاً عن غيره، فأسطر الاشتراك لا تتعارض.
--
-- ⚠️ وهو **غير مشروط عمداً**، على عكس قيد الفواتير أدناه: «دوران واحد =
-- محاسبة واحدة» حكمٌ على المهمة لا على المستند. فإلغاء فاتورة وإعادة
-- إصدارها لا ينشئ سطراً ثانياً للمهمة، بل **ينقل** سطرها القائم إلى
-- المستند الجديد (`update invoice_lines set invoice_id = ...`) — وهي نفس
-- الحركة التي تفعلها كتلة الدمج أعلاه. لو جُعل هذا القيد جزئياً بدوره
-- لعادت إمكانية سطرين للمهمة الواحدة على مستندين، وهي الفوترة المزدوجة
-- بعينها. (وشرطاً كهذا لا يمكن كتابته أصلاً: شرط الفهرس لا يقرأ جدولاً
-- آخر، وحالة الفاتورة تعيش في `invoices` لا في `invoice_lines`.)
create unique index if not exists invoice_lines_task_uq on invoice_lines (task_id);

-- ⟨bill-02⟩ ⟨w3-01⟩ فاتورة **فعّالة** واحدة لكل (مؤسسة، فترة).
--
-- القيد **جزئي** لا مطلق، والفرق ليس تفصيلاً: قيد غير مشروط يجعل إلغاء
-- فاتورة (`void`) وإعادة إصدارها لنفس الفترة **مستحيلاً بنيوياً إلى الأبد**.
-- المستند الملغى لا يُحذف — تسلسله جزء من سجلّ الفوترة الضريبية المتّصل،
-- وحذفه يترك ثقباً في التسلسل — فيبقى محتلّاً المفتاح ويمنع أي بديل. وإعادة
-- الإصدار بعد الإلغاء مسار تجاري مشروع تماماً (خطأ في فترة، خطأ في مضيف،
-- تصحيح قبل السداد)، لا حالة شاذّة.
--
-- الحسم على الحالات الستّ (`packages/db/src/schema/enums.ts`)، والسؤال في
-- كل مرة واحد: **هل يمثّل هذا الصفّ مطالبة مالية قائمة على المضيف عن هذه
-- الفترة؟** فإن كان، فوجود صفّ آخر لنفس الفترة يعني مطالبتين عن دوران واحد:
--
--   • `draft`          — يحجز. مستند مفتوح لم يصدر بعد، وهو الوعاء الذي
--                        تتراكم فيه أسطر الأسبوع. مسوّدتان مفتوحتان لنفس
--                        الأسبوع تعنيان انقسام أسطر الدوران على وعاءين،
--                        وهو المسار الذي أنتج ⟨bill-02⟩ أصلاً.
--   • `issued`         — يحجز. مستند ضريبي صادر للمضيف بتسلسل ورمز QR.
--   • `partially_paid` — يحجز. صادر وسُدّد بعضه: المطالبة قائمة بالباقي.
--   • `paid`           — يحجز. صادر وسُدّد كاملاً. السداد يُنهي المطالبة ولا
--                        يُلغي المستند: الفترة مفوترة فعلاً، وفاتورة ثانية
--                        لها فوترة مزدوجة صريحة. (تكلفة تظهر بعد السداد
--                        تُرحَّل إلى أول أسبوع مفتوح — وهو ما تفعله
--                        `fn_get_or_create_weekly_invoice` بالضبط.)
--   • `overdue`        — يحجز. صادر ولم يُسدّد في أجله. التأخّر وصف للسداد
--                        لا إلغاء للمستند؛ المطالبة قائمة وأشدّ.
--   • `void`           — **لا يحجز**. الإلغاء ينفي الأثر المالي كلّه: لا
--                        مطالبة، ولا سداد متوقّع، ولا شيء يُحاسَب عليه
--                        المضيف. يبقى الصفّ للسجلّ وحده، وهذا هو بالضبط ما
--                        يعنيه استثناؤه من الفهرس: محفوظ، غير فعّال.
--
-- فالقاعدة المشتقّة: **كل حالة إلا `void` تحجز**. وصيغة الشرط `status <>
-- 'void'` مقصودة بهذا الشكل لا كقائمة بالحالات الخمس: الحالة الافتراضية
-- لأي قيمة تُضاف لاحقاً إلى التعداد هي **الحجز** (الأمان على المال)، وحارس
-- التعداد أعلاه يوقف التطبيق حتى يُحسم ذلك صراحةً بدل أن يُفترض.
--
-- ⚠️ الفهرس القائم على النسخة الحيّة **غير مشروط**، و`create unique index
-- if not exists` لا يستبدله — يراه موجوداً فيصمت، ويبقى العيب. فالكتلة
-- أدناه تُسقطه أولاً إن وُجد بغير هذا الشرط، وتُبقي عليه إن كان مطابقاً
-- (فالتشغيل الثاني بلا أثر).
do $$
declare
  v_pred text;
  v_exists boolean := false;
begin
  -- قيد (constraint) لا فهرس: `drop index` يُرفض عليه، فيلزم
  -- `alter table ... drop constraint`. لم يُنشأ هكذا في أي مسار قائم، لكن
  -- الفرق بين المسارين لا يُقاس وقت الفشل.
  if exists (
    select 1 from pg_constraint
    where conname = 'invoices_org_period_uq'
      and conrelid = 'public.invoices'::regclass
  ) then
    execute 'alter table public.invoices drop constraint invoices_org_period_uq';
    raise notice '[040] ⟨w3-01⟩ أُسقط قيد invoices_org_period_uq غير المشروط ليُعاد بناؤه فهرساً جزئياً يستثني void.';
  else
    select pg_get_expr(i.indpred, i.indrelid), true
      into v_pred, v_exists
    from pg_index i
    join pg_class c on c.oid = i.indexrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'invoices_org_period_uq';

    -- موجود بلا شرط، أو بشرط لا يستثني void ⇒ يُسقط ليُعاد جزئياً.
    if coalesce(v_exists, false) and (v_pred is null or v_pred not like '%void%') then
      execute 'drop index public.invoices_org_period_uq';
      raise notice '[040] ⟨w3-01⟩ أُسقط فهرس invoices_org_period_uq غير المشروط ليُعاد بناؤه جزئياً يستثني void — إعادة الإصدار بعد الإلغاء كانت مستحيلة بنيوياً.';
    end if;
  end if;
end
$$;

create unique index if not exists invoices_org_period_uq
  on invoices (org_id, period_start, period_end)
  where status <> 'void';

-- ── اشتقاق مجاميع الفاتورة (المصدر الوحيد للحقيقة) ⟨bill-01⟩ ────────────
-- المجاميع تُشتقّ من مجموع الأسطر والتسويات، لا تُزاد تراكمياً. الفرق ليس
-- أسلوبياً: `total += x` يعطي نتيجة مختلفة عند كل إعادة تنفيذ (وإعادة
-- التنفيذ مسار مدعوم: verified → disputed → verified)، والاشتقاق يعطي
-- النتيجة نفسها مهما تكرّر.
--
-- ⚠️ ⟨w3-05⟩ **هذه الدالة هي المصدر الوحيد لاشتقاق مجاميع الفاتورة.** لا
-- يُكتب `update invoices set total_halalas = ...` في أي موضع آخر من
-- المستودع — من احتاج مجاميع مُعادة الاشتقاق ينادي هذه.
--
-- وما زال في `sql/020_functions_task_transitions.sql` نسخة **مضمّنة** من
-- الصيغة نفسها داخل `fn_resolve_dispute` (فرع `partial_credit`). هذا نمطان
-- لا نمط، والتكليف كان صريحاً بتوحيدهما — لكن 020 خارج ملفات هذه الموجة،
-- فالتغيير موصوف بدقة ولم يُنفَّذ. الاستبدال المطلوب هناك حرفياً:
--
--     -- بدل الكتلة من `select coalesce(sum(amount_halalas), 0)::integer
--     --   into v_derived_total ...` حتى `v_restated := true;`
--     if v_invoice_status = 'draft' then
--       perform fn_rederive_invoice_totals(v_invoice_id);
--       v_restated := true;
--     end if;
--
-- ويُحذف معها `v_derived_total` و`v_derived_vat` من كتلة `declare`. و
-- `select status into v_invoice_status ... for update` الذي يسبقها يبقى كما
-- هو: القفل مطلوب قبل القرار، والدالة تقفل مرة أخرى بلا ضرر (القفل نفسه،
-- نفس المعاملة). الدوال تُحَلّ وقت التنفيذ لا وقت التعريف، فكون 040 يُطبَّق
-- بعد 020 لا يمنع النداء.
--
-- وإلى أن يتم ذلك، الانحراف **محروس سلوكياً** لا بالأمنية: اختبار
-- `tests/pgtap/041_invoice_integrity.sql` يمرّ بمسار `fn_resolve_dispute`
-- بقرار `partial_credit` ثم يؤكّد أن مجاميع الفاتورة تساوي **المجموع
-- المشتقّ** من أسطرها وتسوياتها بالهللة. فإن انحرفت النسخة المضمّنة عن هذه
-- الدالة — بتقريب مختلف، أو بزيادة تراكمية، أو بنسبة ضريبة أخرى — يحمرّ
-- الاختبار عند أول انحراف لا بعد أول فاتورة خاطئة.
create or replace function fn_rederive_invoice_totals(p_invoice_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_status invoice_status;
  v_total integer;
  v_vat integer;
begin
  if p_invoice_id is null then
    return;
  end if;

  select status into v_status from invoices where id = p_invoice_id for update;
  if not found then
    raise exception 'invoice % not found', p_invoice_id using errcode = 'P0002';
  end if;

  -- فاتورة صادرة لا تُعاد كتابة مجاميعها بأثر رجعي (ZATCA: التصحيح بإشعار
  -- دائن مستقل، لا بتعديل المستند الصادر). نفس قاعدة fn_resolve_dispute.
  if v_status <> 'draft' then
    return;
  end if;

  select coalesce(sum(amount_halalas), 0)::integer into v_total
  from (
    select amount_halalas from invoice_lines where invoice_id = p_invoice_id
    union all
    select amount_halalas from price_adjustments where invoice_id = p_invoice_id
  ) s;

  if v_total < 0 then
    raise exception
      'credits on invoice % would drive its total negative (%)', p_invoice_id, v_total
      using errcode = '22023';
  end if;

  -- الأسعار شاملة الضريبة: الضريبة تُستخرَج من الداخل (× 15 ÷ 115) لا تُضاف
  -- فوق المبلغ. 8500 ⇒ 1109 ضريبة و7391 صافياً، و7391 + 1109 = 8500 بالضبط.
  v_vat := round(v_total * 15.0 / 115.0);

  -- شرط `is distinct from` يجعل إعادة التطبيق بلا صفّ مكتوب أصلاً.
  update invoices
  set total_halalas = v_total,
      vat_amount_halalas = v_vat,
      subtotal_halalas = v_total - v_vat
  where id = p_invoice_id
    and (total_halalas, vat_amount_halalas, subtotal_halalas)
        is distinct from (v_total, v_vat, v_total - v_vat);
end;
$$;

comment on function fn_rederive_invoice_totals(uuid) is
  'يعيد اشتقاق مجاميع فاتورة مسوّدة من مجموع أسطرها وتسوياتها ⟨bill-01⟩. الضريبة مستخرَجة من الداخل (× 15 ÷ 115) لا مضافة. الفاتورة الصادرة لا تُمسّ.';

-- دالة تكتب المال بصلاحيات المالك لا تُترك مفتوحة للعموم (Postgres يمنح
-- EXECUTE للعموم افتراضياً). تُنادى من مشغّل هذا الملف وحده.
revoke execute on function fn_rederive_invoice_totals(uuid) from public;

-- ── 3. إصلاح انحراف المجاميع الذي خلّفته الزيادة التراكمية ─────────────
-- كل مسوّدة تُعاد مجاميعها إلى الاشتقاق. التشغيل الثاني لا يكتب صفّاً واحداً
-- (شرط `is distinct from` داخل الدالة).
do $$
declare
  v_row record;
  v_fixed integer := 0;
  v_n integer;
  v_before record;
  c_actor constant text := 'migration:sql/040_triggers_inventory_and_billing.sql';
begin
  for v_row in select id from invoices where status = 'draft' order by seq loop
    select total_halalas, vat_amount_halalas, subtotal_halalas into v_before
    from invoices where id = v_row.id;

    perform fn_rederive_invoice_totals(v_row.id);

    -- ⟨w3-06⟩ إعادة كتابة مبلغ فاتورة تغيير مالي، فيُكتب أثره بالقيمتين
    -- معاً. والشرط `is distinct from` يجعل المسوّدة السليمة بلا صفّ أثر
    -- أصلاً — فالتشغيل الثاني لا يكتب شيئاً، لا في الفاتورة ولا في السجلّ.
    insert into audit_log (actor_id, "table", row_id, before, after, reason)
    select c_actor, 'invoices', i.id,
           jsonb_build_object('total_halalas', v_before.total_halalas,
                              'vat_amount_halalas', v_before.vat_amount_halalas,
                              'subtotal_halalas', v_before.subtotal_halalas),
           jsonb_build_object('total_halalas', i.total_halalas,
                              'vat_amount_halalas', i.vat_amount_halalas,
                              'subtotal_halalas', i.subtotal_halalas),
           '[040] ⟨bill-01⟩ إعادة اشتقاق مجاميع مسوّدة كانت منحرفة عن مجموع أسطرها وتسوياتها (أثر الزيادة التراكمية القديمة)'
    from invoices i
    where i.id = v_row.id
      and (i.total_halalas, i.vat_amount_halalas, i.subtotal_halalas)
          is distinct from (v_before.total_halalas, v_before.vat_amount_halalas, v_before.subtotal_halalas);
    get diagnostics v_n = row_count;

    v_fixed := v_fixed + v_n;
  end loop;

  if v_fixed > 0 then
    raise notice '[040] ⟨bill-01⟩ أُعيد اشتقاق مجاميع % مسوّدة فاتورة كانت منحرفة عن مجموع أسطرها — والأثر في audit_log.', v_fixed;
  end if;
end
$$;

-- ── invoice line on verification ────────────────────────────────────────
-- Finds or creates the org's draft weekly (Mon-Sun) invoice and appends a
-- line for this task. Spec: "عند اعتماد المهام تنشئ invoice أسبوعية...
-- بالضريبة ورمز QR وتسلسل غير قابل للحذف". VAT 15%, halalas are already
-- VAT-inclusive, so vat_amount is extracted, not added.
--
-- ⟨bill-02⟩ الحكم للقيد الفريد لا لتوقيت الجلستين. الكود السابق كان يقرأ ثم
-- يُدرج **إدراجاً عارياً**، والنافذة بين الجملتين تُنتج فاتورتين: جلستان
-- تقرآن «لا فاتورة» فتُنشئان اثنتين، ولا قيد يمنع. الآن الإدراج نفسه يحمل
-- معالجة التعارض فوق قيد فريد، فالثانية تلتقي بالأولى حتماً. (القراءة التي
-- بقيت مسار سريع لحماية تسلسل الفواتير — الشرح عند موضعها بالأسفل.)
--
-- ولماذا `do update` لا `do nothing`: تحت READ COMMITTED قد يتجاوز
-- `do nothing` الصفّ المتعارض **قبل** أن يصير مرئياً للجلسة الأخرى، فيعود
-- `returning` فارغاً و`select` التالي فارغاً أيضاً — وهي النافذة نفسها التي
-- نسدّها. أما `do update` فينتظر الجلسة الأولى ويُرجع الصفّ دائماً. والتحديث
-- بلا أثر (org_id = نفسه) عمداً: غرضه القفل والإرجاع لا التغيير.
--
-- ⟨w3-01⟩ والفاتورة **الملغاة** (`void`) ليست فاتورة الأسبوع: لا أثر مالي
-- لها، والقيد الجزئي لا يراها، وهذه الدالة تتخطّاها فتُنشئ مستنداً جديداً
-- لنفس الفترة. هذا هو مسار «ألغِ وأعد الإصدار» وقد صار ممكناً؛ وما ينقل
-- تكلفة المهام إلى المستند الجديد هو **نقل** أسطرها القائمة إليه
-- (`invoice_lines.invoice_id`)، لا إنشاء أسطر ثانية — `invoice_lines_task_uq`
-- غير المشروط يمنع الثانية، وهو المقصود.
--
-- وإن كانت فاتورة الأسبوع **صادرة** بالفعل، فالمستند الصادر لا يُضاف إليه
-- سطر ولا تُعاد مجاميعه (ZATCA)، والقيد الفريد يمنع مسوّدة ثانية للفترة
-- نفسها — فتُرحَّل التكلفة إلى أول أسبوع مفتوح بعدها. هذا هو السلوك الوحيد
-- الذي يحفظ «فاتورة واحدة لكل فترة» و«لا كتابة على مستند صادر» معاً.
create or replace function fn_get_or_create_weekly_invoice(p_org_id uuid, p_at timestamptz)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_week_start date;
  v_period_start date;
  v_period_end date;
  v_invoice_id uuid;
  v_status invoice_status;
  v_shift integer;
begin
  if p_org_id is null then
    raise exception 'fn_get_or_create_weekly_invoice requires an org id' using errcode = '22023';
  end if;

  -- كل حساب نافذة بتوقيت Asia/Riyadh، وأسبوع ISO يبدأ الاثنين.
  v_week_start := (coalesce(p_at, now()) at time zone 'Asia/Riyadh')::date;
  v_week_start := v_week_start - (extract(isodow from v_week_start)::int - 1);

  for v_shift in 0..52 loop
    v_period_start := v_week_start + (v_shift * 7);
    v_period_end := v_period_start + 6;

    -- ⚠️ القراءة أولاً هنا **مسار سريع** لا حاجز — والفرق جوهري: في الكود
    -- السابق كانت القراءة هي الحاجز الوحيد وتَبِعها `insert` عارٍ، فالنافذة
    -- بينهما تُنتج فاتورتين. هنا الحاجز هو القيد الفريد و`on conflict`
    -- أدناه، والقراءة لا تُضيف شيئاً إلى الصحّة — غرضها واحد: ألّا يُحرَق
    -- رقم من تسلسل الفواتير عند كل اعتماد. `invoices.seq` هو تسلسل المستند
    -- الضريبي، وقيمته الافتراضية (nextval) تُحسب **قبل** كشف التعارض،
    -- فإدراج متعارض يستهلك رقماً ويتركه ثقباً في تسلسل مستندات المضيف. وهو
    -- يجنّبنا أيضاً كتابة نسخة صفّ جديدة لمستند **صادر** عند كل مرور.
    --
    -- ⟨w3-01⟩ `status <> 'void'` شرط **صحّة** لا تحسين: الفهرس صار جزئياً،
    -- فقد يحمل أسبوع واحد عدّة مستندات ملغاة بجانب مستند فعّال واحد. و
    -- `select ... into` بلا `strict` يأخذ أوّل صفّ يعود ويتجاهل الباقي
    -- صامتاً — فبلا هذا الشرط قد تلتقط فاتورة ملغاة، فتقرأ حالتها «ليست
    -- مسوّدة» وتقفز إلى الأسبوع التالي تاركةً المسوّدة الحقيقية وراءها.
    -- و`order by seq limit 1` حزام فوق حمّالة: القيد الجزئي يضمن صفّاً
    -- فعّالاً واحداً على الأكثر، والترتيب يجعل السلوك محدّداً لو لم يضمن.
    select id, status into v_invoice_id, v_status
    from invoices
    where org_id = p_org_id and period_start = v_period_start and period_end = v_period_end
      and status <> 'void'
    order by seq
    limit 1;

    if v_invoice_id is null then
      -- شرط الفهرس مُكرَّر في `on conflict` لأن Postgres يشترط ذلك لاستنتاج
      -- الفهرس **الجزئي** حكماً للتعارض: بلا `where` مطابق لا يجد فهرساً
      -- مرشَّحاً ويرفض الجملة بـ42P10. والصفّ المُدرَج (`draft`) يحقّق الشرط،
      -- وهو شرط ثانٍ يفرضه Postgres على حكم جزئي.
      insert into invoices (org_id, period_start, period_end, status)
      values (p_org_id, v_period_start, v_period_end, 'draft')
      on conflict (org_id, period_start, period_end) where status <> 'void'
        do update set org_id = excluded.org_id
      returning id, status into v_invoice_id, v_status;
    end if;

    if v_status = 'draft' then
      return v_invoice_id;
    end if;

    v_invoice_id := null;
    v_status := null;
  end loop;

  raise exception
    'no open (draft) weekly invoice for org % at or after %, and 52 consecutive weeks are already issued',
    p_org_id, v_week_start
    using errcode = '22023';
end;
$$;

comment on function fn_get_or_create_weekly_invoice(uuid, timestamptz) is
  'المسوّدة الأسبوعية (اثنين-أحد بتوقيت الرياض) للمؤسسة: الحكم قيد فريد **جزئي** على (org_id, period_start, period_end) يستثني الملغاة، وإدراج بمعالجة تعارض ⟨bill-02⟩ ⟨w3-01⟩ — والقراءة التي تسبقه مسار سريع يحمي تسلسل الفواتير من الثقوب لا حاجز صحّة. إن كانت فاتورة الأسبوع حيّة (issued/partially_paid/paid/overdue) رُحّلت التكلفة إلى أول أسبوع مفتوح بعدها بدل الكتابة على مستند صادر؛ وإن كانت ملغاة (void) فهي غير موجودة في حكم الدالة ويُنشأ مستند جديد لنفس الفترة.';

revoke execute on function fn_get_or_create_weekly_invoice(uuid, timestamptz) from public;

create or replace function fn_task_verified_invoice_line() returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_org_id uuid;
  v_invoice_id uuid;
begin
  if new.status = 'verified' and old.status is distinct from 'verified' then
    select org_id into v_org_id from properties where id = new.property_id;
    if v_org_id is null then
      return new;
    end if;

    -- ⟨bill-01⟩ دوران واحد = محاسبة واحدة، مهما تكرّر بلوغه verified.
    -- الفحص المسبق يمنع إنشاء مسوّدة فارغة لأسبوع جديد عند إعادة اعتماد
    -- مهمة قديمة، والقيد الفريد أدناه هو الحاجز الحقيقي ضد السباق.
    if not exists (select 1 from invoice_lines il where il.task_id = new.id) then
      v_invoice_id := fn_get_or_create_weekly_invoice(v_org_id, now());

      insert into invoice_lines (invoice_id, task_id, description, quantity, unit_price_halalas, amount_halalas)
      values (v_invoice_id, new.id, 'دوران ' || new.kind::text || ' — مهمة ' || new.id::text, 1, new.price_total_halalas, new.price_total_halalas)
      on conflict (task_id) do nothing;

      -- المجاميع بالاشتقاق لا بالزيادة: `total += x` كان يضاعف المبلغ عند
      -- كل إعادة اعتماد حتى لو لم يُضَف سطر.
      perform fn_rederive_invoice_totals(v_invoice_id);
    end if;

    insert into notifications (channel, "to", template, lang, payload)
    values ('whatsapp', 'org:' || v_org_id, 'task_verified', 'ar', jsonb_build_object('task_id', new.id));
  end if;
  return new;
end;
$$;

drop trigger if exists trg_turnover_tasks_verified_invoice on turnover_tasks;
create trigger trg_turnover_tasks_verified_invoice
  after update of status on turnover_tasks
  for each row execute function fn_task_verified_invoice_line();

-- ── lifecycle notifications outbox ──────────────────────────────────────
-- One row per event the spec's Notifications module lists as needing a
-- WhatsApp template (scheduled/offered/assigned/en_route/completed with
-- link/dispute/escalation/kit reminder...). Kept intentionally small: only
-- statuses with a directly interested party get a row here; richer
-- fan-out (e.g. "remind the backup partner too") belongs in jobs/notify.
create or replace function fn_task_status_notify() returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_template text;
  v_target text;
begin
  v_template := case new.status
    when 'offered' then 'task_offered'
    when 'accepted' then 'task_accepted'
    when 'en_route' then 'task_en_route'
    when 'completed' then 'task_completed'
    when 'disputed' then 'task_disputed'
    when 'escalated' then 'task_escalated'
    when 'cancelled' then 'task_cancelled'
    else null
  end;

  if v_template is null or old.status = new.status then
    return new;
  end if;

  if new.partner_id is not null then
    insert into notifications (channel, "to", template, lang, payload)
    values ('whatsapp', 'partner:' || new.partner_id, v_template, 'ar', jsonb_build_object('task_id', new.id, 'status', new.status));
  end if;

  if new.status in ('completed', 'disputed', 'escalated', 'cancelled') then
    insert into notifications (channel, "to", template, lang, payload)
    select 'whatsapp', 'org:' || p.org_id, v_template, 'ar', jsonb_build_object('task_id', new.id, 'status', new.status)
    from properties p where p.id = new.property_id;
  end if;

  if new.status = 'escalated' then
    insert into notifications (channel, "to", template, lang, payload)
    values ('in_app', 'ops', v_template, 'ar', jsonb_build_object('task_id', new.id));
  end if;

  return new;
end;
$$;

drop trigger if exists trg_turnover_tasks_status_notify on turnover_tasks;
create trigger trg_turnover_tasks_status_notify
  after update of status on turnover_tasks
  for each row execute function fn_task_status_notify();
