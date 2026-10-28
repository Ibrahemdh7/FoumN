# design — 0003 إحكام الأساس التشغيلي

هنا تعيش آلية التنفيذ: أسماء الجداول والدوال والأعمدة والخوارزميات — وكلها ممنوعة في
`spec.md` بحكم صيغة OpenSpec. المواصفات تصف **ماذا يُلاحَظ**؛ هذا الملف يصف **كيف**.

## 1. فصل الأدوار: مسار الطلبات لا يعمل بدور مالك

### القياس الذي فرض القرار

على النسخة الحيّة، استعلام `select count(*) from turnover_tasks` بلا ضبط أي GUC:

| الدور | ما يراه |
|---|---|
| `postgres.ibrahim` (مالك الجداول) | **11 مهمة** — كل السياسات متجاوَزة |
| `foumn_app.ibrahim` (دور التطبيق) | **0** — المنع هو الافتراض ✓ |

Postgres يعفي مالك الجدول من RLS افتراضياً. فأي مسار يتصل بالمالك يُبطل الـ81 سياسة
بصمت — بلا خطأ ولا تحذير.

### الآلية

| المتغيّر | الدور | المنفذ | الاستعمال |
|---|---|---|---|
| `DATABASE_URL` | `foumn_app.<tenant>` | 6543 | مسار الطلبات — `withRole()` |
| `DIRECT_URL` | `postgres.<tenant>` | 5432 | الهجرات، `drizzle-kit`، البذر، pgTAP |

⚠️ **صيغة اسم المستخدم:** Supavisor يتطلّب `<role>.<tenant>`. الدور مجرّداً يُرفض بـ
`(ENOIDENTIFIER) no tenant identifier provided` **قبل** أن يبلغ Postgres — فيبدو الخطأ
كعطل اتصال لا كخطأ صلاحيات. المستأجر الحالي: `ibrahim`.

### حارس الإقلاع

في `packages/db/src/client.ts`، عند أول اتصال من مسار الطلبات:

```sql
select current_user, (select rolsuper from pg_roles where rolname = current_user) as is_super,
       pg_catalog.has_table_privilege(current_user, 'turnover_tasks', 'select') as can_read
```

يرفض الإقلاع (يرمي) إذا كان `current_user` مالكاً لـ`turnover_tasks` أو `rolsuper`.
الرسالة تسمّي السبب والإصلاح صراحةً — لا «permission denied» غامضة.

**بديل مُدروس ومرفوض:** `alter table … force row level security` على الـ31 جدولاً يجعل
المالك نفسه خاضعاً للسياسات. رُفض كحلّ أساسي لأنه يكسر الهجرات والبذر و`provision.mjs`
(كلها تحتاج تجاوزاً مشروعاً)، ويخفي الخطأ الحقيقي بدل كشفه. يبقى مرشّحاً **لجداول
الأدلة وحدها** (`task_photos`, `task_events`) حيث لا كتابة مشروعة من المالك بعد البذر.

## 2. ثغرات السياسات — الآلية لكل نتيجة

| المعرّف | الملف | الآلية |
|---|---|---|
| `ptn-07` | `010:119` | `partners_partner_update` يثبّت `id` فقط في `WITH CHECK`. يُضاف تثبيت `score` و`type` و`org_id` و`cr_number` — أو الأنظف: سحب `UPDATE` على `score` من دور التطبيق عبر `011` وجعل تحديثه حصراً بدالة عمليات |
| `wrk-08` | `010:163` | `workers_worker_update_self` يثبّت `id` فقط ⇒ العامل يُعيد كتابة `partner_id` فينتقل بين المستأجرين. تُثبَّت `partner_id` و`user_id` و`active` |
| `rat-09` | `010:698` | `ratings_host_all` يتحقق من ملكية `task_id` فقط. يُضاف شرط `ratings.partner_id = (select partner_id from turnover_tasks where id = task_id)` |
| `pht-06` | `010:584` | `task_photos_worker_all` سياسة `FOR ALL` بلا قيد حالة. تُقسَّم: `INSERT` مسموح ما دامت المهمة قبل `completed`؛ `UPDATE`/`DELETE` ممنوعتان بعدها نهائياً. الصور دليل — تُعامَل معاملة `task_events` (append-only) |
| `evt-05` | `010:459` | `task_events_self_insert` يسمح بأي `type` وأي `at`. يُقيَّد `type` بمجموعة ما يحق للعامل تسجيله، و`at` يُفرض `= now()` لا قيمة من العميل — وإلا زوّر العامل حدث `arrived` الذي يفتح كشف كود الباب |
| `vw-10` | `011:44` | `partner_visible_tasks` عرض بصلاحيات منشئه ⇒ يتجاوز RLS. يُعاد إنشاؤه بـ`security_invoker = true` (متاح في PG 15+، والنسخة 17.6)، وتُنقل إليه نافذة «اليوم/الغد» المفروضة على الجدول الأساسي |
| `rev-05` | `021:35` | فحوص الملكية تستخدم `<>` مقابل `current_app_org()`. `NULL <> x` تعطي `NULL` لا `false` ⇒ تفشل **مفتوحة**. يُستبدل بـ`is distinct from` مع رفض صريح لـ`NULL` في مقدّمة الدالة |
| `rev-06` | `021:19` | `search_path` على دوال `SECURITY DEFINER` مضبوط على `public` بلا `pg_temp`. يُضبط `set search_path = public, pg_temp` على **كل** دالة `SECURITY DEFINER` (36 دالة — تُفحص آلياً لا يدوياً) |
| `rev-02` | `021:53` | كشف كود الدخول يقارن زمن حدث `arrived` بالنافذة لا الزمن الحالي. يُضاف شرطان: `now()` داخل النافذة + مهلة عليا، وحالة المهمة في `{en_route, in_progress}` لا بعدها |
| `rgr-11` | `010:283` | `010` يُنشئ نسخة غير مفلترة من العروض ويمنح `SELECT` على كل `public` لدور التطبيق. إعادة تشغيله وحده تُرجع النظام إلى حالة مكشوفة. تُنقل كل المنح إلى `011` ويُصبح `010` سياسات بحتة |

## 3. الفوترة

### `bill-01` — فوترة مزدوجة

المسار `verified → disputed → verified` يُدخل سطر فاتورة ثانياً. الآلية:

```sql
create unique index invoice_lines_task_uq on invoice_lines (task_id);
```

ثم `fn_task_verified_invoice_line` تستخدم `on conflict (task_id) do nothing`، وتحديث
مجاميع الفاتورة يُشتقّ من `sum(invoice_lines)` لا من زيادة تراكمية (`total += x`) —
الاشتقاق لا يمكن أن ينحرف، والزيادة التراكمية تنحرف عند كل إعادة.

### `price-01` — رسوم الاستعجال مرتين

المصدر: `030_triggers_turnover_engine.sql:66`

```sql
v_base := v_price.urgent_fee_halalas; -- TODO(M2): no payg default lives in price_book yet
```

`price_book` صفّه الوحيد `unit_type = null` ويحمل `kit_price_halalas` و
`urgent_fee_halalas` فقط — لا سعر أساس. و`plans` يحمل `payg_price_halalas` (70.00 ر.س
للاستوديو) لكنه غير موصول.

الإصلاح: عمود `payg_price_halalas` في `price_book` **لكل `unit_type`**، وصفوف لكل
الأنواع الأربعة. و`fn_price_turnover_task` ترفض (تُصدر `raise exception`) إن لم تجد
صفّاً مطابقاً — لا تسقط إلى صفر ولا إلى رسوم الاستعجال بصمت (يغطي `rev-08` أيضاً).

### `bill-02` — فاتورتان متزامنتان

```sql
create unique index invoices_org_period_uq on invoices (org_id, period_start, period_end);
```
و`fn_get_or_create_weekly_invoice` تصير `insert … on conflict do nothing returning` ثم
`select` — لا `select` ثم `insert`.

### `rev-07` — الائتمان الجزئي

`fn_resolve_dispute` بقرار `partial_credit` تُدخل صفّاً في `price_adjustments` وتُعيد
اشتقاق مجاميع الفاتورة. اليوم تقبل المبلغ ولا تُنشئ شيئاً.

## 4. الجدولة والصندوق الصادر

### النجاح الصامت

`fn_cron_call` تقرأ `current_setting('app.base_url')` و`app.cron_secret`. كلاهما غير
مضبوط على النسخة ⇒ الدالة تخرج بلا عمل، والمهمة تُسجَّل `succeeded`.

الإصلاح: `fn_cron_call` ترفع `exception` عند غياب أي منهما. مهمة `pg_cron` فاشلة تظهر
`failed` في `cron.job_run_details` — وهو ما نريده بالضبط.

الضبط (يدوي، مرة واحدة، بعد نشر `apps/web`):
```sql
alter database postgres set app.base_url    = 'https://<عنوان الويب>';
alter database postgres set app.cron_secret = '<CRON_SECRET>';
```

### `cron-02` — السرّ مقروء للجميع

`current_setting('app.cron_secret')` على مستوى القاعدة يُورَّث لكل جلسة — بما فيها دور
التطبيق وأي مسار PostgREST. البديل: تخزينه في `vault` (متاح، مخطط `vault` موجود على
النسخة)، أو `alter role postgres set app.cron_secret = …` بدل `alter database` فيقتصر
على الدور الذي يشغّل الجدولة.

### `outbox-01` — إعادة إرسال بلا سقف

`050_notifications_outbox.sql:29` يُعيد المطالبة كل 5 دقائق بلا حدّ. يُضاف
`attempts integer not null default 0` و`max_attempts`، وحالة نهائية `failed` بعد
تجاوزه. صفّ عالق إلى الأبد يعني رسالة مكرّرة على جوال المستخدم إلى الأبد.

### `inv-01` — تنبيه مخزون بلا كبح

يُطلق عند كل إدخال في `inventory_ledger`، وكل مهمة مكتملة تُدخل صفّاً. يُضاف كبح: تنبيه
واحد لكل (شريك، صنف) كل 24 ساعة، أو تنبيه عند **عبور** الحد لا عند البقاء تحته.

## 5. مهمة واحدة لكل حجز

`packages/db/src/schema/task.ts:83` — `turnover_tasks_booking_unique_live_idx` **ليس
فريداً** رغم اسمه، و`030` يستند إليه كضمان. يُعاد تعريفه:

```sql
create unique index turnover_tasks_booking_live_uq
  on turnover_tasks (booking_id)
  where status not in ('cancelled');
```

## 6. مرفاع إثبات pgTAP

ثلاث مشاكل متراكبة اليوم:

1. **لا يعمل في CI.** الخطوة كانت تشير إلى `packages/db/sql/tests` بينما الاختبارات في
   `packages/db/tests/pgtap` — فتتخطّى بصمت منذ إنشائها. (أُصلح المسار في كوميت `e890317`،
   وبقي `continue-on-error`.)
2. **يعمل بالمالك.** المالك معفى من RLS ⇒ كل تأكيدات العزل تمرّ **فراغياً**. اختبار أخضر
   هنا أسوأ من لا اختبار: يعطي ثقة كاذبة.
3. **لا أمر لتشغيله.** طقس يدوي بـ`pg_prove` موثّق في README وحده.

الحل: سكربت `packages/db/scripts/pgtap.mjs` يتصل بـ`foumn_app` (كما يفعل
`provision.mjs` في خطوته الرابعة بالضبط)، يشغّل `tests/pgtap/*.sql` بالترتيب، ويفسّر
مخرجات TAP. ويُعلَن كـ`npm run test:rls --workspace=@foumn/db`. وفي CI: إنشاء الدور ثم
التشغيل به، وإسقاط `continue-on-error` — فشل RLS يكسر البناء.

التغطية الناقصة: `cov-01` (صفر حالات على أعمدة السعر، دوران من أربعة بلا تغطية) و
`cov-02` (رؤية العامل مُختبَرة سلباً فقط — لا تأكيد موجب أن المُسنَد يرى مهمته، وسياسة
نافذة «اليوم/الغد» هي الأخطر لأن خطأً فيها يُعمي العامل بلا إنذار).

## 7. خارج قاعدة البيانات

- **`phone_autoconfirm`** مُفعَّل و`sms_provider` فارغ ⇒ أي رقم يُؤكَّد بلا OTP. يُطفأ من
  لوحة BaaS. بوابة أسبوع صفر، لا شيء في المستودع يفرضها.
- **`/api/waitlist`** يكتب `.data/waitlist.jsonl` على قرص الحاوية — وكرانل بلا أقراص
  دائمة ⇒ كل تسجيل يضيع مع كل نشر. ويطبع الاسم والجوال في `stdout` فتصير سجلات المنصة
  مخزن بيانات شخصية. يُستبدل بجدول `waitlist_signups` وتُحذف الطباعة.

## مرجع النتائج

المراجعة الكاملة: ثمانية أبعاد، 38 وكيلاً، دحض عدائي للنتائج الحرجة — **45 نجت، 19
سقطت**. المعرّفات أعلاه (`ptn-07`, `bill-01`, `price-01`, …) هي معرّفاتها الأصلية.

النتائج التي **لم** تدخل هذا التغيير وسبب استبعادها:

| المعرّف | السبب |
|---|---|
| `dkr-01` `dkr-02` `ci-01` `ci-02` | أُصلحت فعلاً في كوميتات `e890317` و`57fd324` |
| `dock-03` | **سقطت** — بُنيت على ادّعاء خاطئ في وثيقتنا أن المنفذ 80؛ القياس المباشر أثبت 3000 |
| `turbo-01` | متغيّرات البيئة في `turbo.json` — تخصّ البناء لا الأساس التشغيلي، تُفتح منفصلة |
| `ext-01` | `pgcrypto` مثبّت أصلاً و`pg_trgm` صار مثبّتاً — أثر معدوم اليوم |

## نيّة التغيير لكل قدرة

نُقلت حرفياً من `## Purpose` في `specs/<capability>/spec.md` عند تحويلها إلى دلتا
(2026-10-28): دلتا قدرة قائمة لا تحمل `## Purpose` (`openspec/WORKFLOW.md`)، والأساس يحتفظ
بغرضه هو. هذه نيّة هذا التغيير تجاه كل قدرة، لا غرض القدرة نفسها.

### `access-security`

Make per-row isolation something the system proves rather than something it
assumes. The live deployment answers requests from the public internet, so
isolation is the only wall between a stranger and every host's and partner's
data. This change closes the ways that wall is currently bypassable: a caller
running with authority that exempts it from isolation, an empty identity that
opens instead of closes, a convenience listing that shows more than the direct
read, a door code that stays readable long after the job ends, a worker who can
author the very condition that unlocks that code, self-service edits that reach
system-assigned standing, and a phone number accepted as an identity with no
one-time code ever delivered or verified.

### `billing-and-vat`

Make what the host is actually charged match what the host was promised: one
charge per turnover no matter how the dispute path runs, one invoice per
organization per week, a real pay-as-you-go base price per unit type instead
of a surcharge standing in for it, a surcharge counted once, a partial credit
that actually reduces the bill, and VAT that stays inside the price.

### `notifications`

Make notification delivery honest. A scheduled run that cannot deliver says so
instead of reporting success, a backlog that stops draining becomes visible to
ops within minutes, a retry never turns into a second message for the
recipient, an alert that keeps failing eventually stops instead of repeating
forever, and the secret that authorises scheduled delivery is not readable by
everyone who connects.

### `task-execution`

Task execution is where the only durable record of a turnover is made: the moments a
worker reports as they progress, and the photos they take before and after. Once a task
closes, that record is what every later claim is settled against — a damage charge, a
re-clean, a dispute, an invoice. So this capability has to guarantee not only that a
worker can do the job from a phone, but that the record of the job cannot be quietly
altered, duplicated, or hidden from the worker who has to do it.
