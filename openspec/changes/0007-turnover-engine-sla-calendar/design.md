# design — 0007 محرك الدوران وتقويم SLA

هنا تعيش آلية التنفيذ: أسماء الجداول والدوال والأعمدة والخوارزميات — وكلها ممنوعة في
`specs/*/spec.md`. المواصفات (نثر عربي؛ العناوين `### Requirement:`/`#### Scenario:` وكلمات
SHALL/WHEN/THEN/AND والقيم المعيارية بالإنجليزية حرفياً — D-17) تصف **ماذا يُلاحَظ**؛ هذا الملف يصف
**كيف**، ولماذا لا بدائله.

**المرجع الملزم للقرارات والملكية:** `docs/product/05-mvp-change-review.md` (D-1…D-17 في §1، جدول
الملكية والأرقام في §2). لا يُكرَّر نصّها هنا؛ يُحال إليها بالرقم. ما يملكه 0007 منها: الدوال
`fn_price_base` · `fn_task_price_components` · `fn_quote_task_price` · `fn_execution_minutes(unit_type, kind)` ·
`fn_declare_guest_left` · مُشغّل `bookings`، وملف SQL `027_sla_calendar_data.sql`، وأرقام pgTAP
043–049 و054–055.

## 1. الحالة المقيسة قبل التغيير

قراءة الكود سطراً سطراً (لا استنتاجاً من التعليقات):

| الموضع | الحال اليوم | ما يقرّره هذا التغيير |
|---|---|---|
| slack في SQL (`030` · `020:fn_create_manual_task`) | دقائق خام − مدة تنفيذ، ثم `greatest(0, …)` | دقائق عمل بعد التقويم، **وتبقى سالبة** |
| مدة التنفيذ | SQL: `120` أو `180` لـ`deep`؛ core: `60/75/100/120` بنوع الوحدة | جدول واحد (نوع الوحدة × نوع المهمة) — §4 |
| تقويم SLA | في core فقط (ثوابت تقريبية `TODO(M2)`)؛ لا شيء في SQL | بيانات مولَّدة تقرؤها النسختان — §3 |
| أوقات الصلاة ورمضان | نوافذ ثابتة لكل الأيام؛ نطاق رمضان واحد هو **2026** (انقضى) | بيانات بالتاريخ + صيغة رمضان — §3 |
| تغيير `checkout_time`/`checkin_time` | لا مُشغّل على `properties` | مُشغّل — §5 |
| «الضيف غادر» | لا دالة ولا عمود | `fn_declare_guest_left` + `guest_left_at` — §10 |
| إلغاء الحجز | `update … set status='cancelled'` لأي حالة | بحسب التقدم — §9 |
| الحجز السابق للموضع القديم | لا يُعاد حسابه عند إزاحة حجز | يُعاد — §5 |
| تحديث لا يغيّر شيئاً | يكتب `window_recomputed` في كل مرة | لا كتابة — §5 |
| `fn_create_manual_task` | تقبل أي `p_kind` | `manual` و`deep` فقط — §7 |
| سعر `deep` | = سعر الدوران العادي | عمود مستقل — §7 |
| إنذار غياب السعر عند `verified` | لا شيء (يُفوتر بصفر) | حجز + إنذار — §8 |
| ثوابت `pricing/price-book` في core | `payg` 4900/4900/5900/7500 مقابل صفوف SQL 7000/8000/9000/11000 | `payg` و`deep` يُحاذَيان ويحرسهما التكافؤ — §6 (D-1: الصفوف الحيّة هي العقد) |
| تركيب مكوّنات السعر | `fn_price_turnover_task` تعيد أربعة أعمدة بلا موسم/ملاءات/أساس نصيب الشريك | `fn_task_price_components` — §7 (D-2) |
| «الضيف موجود» (انتظار العامل) | أحداث 0011 لا يقرؤها أحد | استثناء دقائق الانتظار من وقت العمل — §10.2 (D-14) |
| مهمة يدوية ثم يصل حجزها | مهمتان لمغادرة واحدة | تبنٍّ بربط الحجز — §10.3 |
| `partner_id` عند إنشاء المهمة | `primary_partner_id` فوراً | **فارغ حتى القبول** — §12 (جدول الملكية §2.4) |

## 2. أين يعيش الحساب

**مُشغّل SQL هو المصدر**، و`packages/core` مرآة تُستعمل في (أ) الاختبارات كمعيار مستقل، و(ب)
الواجهة (عرض «لو غيّرتَ الوقت فستصير النافذة…» في 0015 دون رحلة قاعدة بيانات).

لماذا SQL: المزامنة تأتي من `pg_cron`/مسار `api/cron` وليس دائماً من تطبيق يحمل core؛ والقاعدة 6
(الكتابة عبر دوال RPC تسجّل في `task_events`) تعني أن آخر من يلمس `window_*` و`slack_minutes`
هو SQL مهما كان المنادي؛ ولو حُسبت النافذة في التطبيق ثم كُتبت لصار أي مسار يكتب في `bookings`
خارج التطبيق (البذر، ops، pgTAP) ينتج مهمة بلا حساب.

لتمكين الحارس (§6) تُستخرج الحسابات من جسم المُشغّل إلى **دوال نقية** تُنادى منه ومن الاختبار:

| الدالة | الدور | الأمان |
|---|---|---|
| `fn_sla_working_minutes(a timestamptz, b timestamptz) → integer` | دقائق العمل بين لحظتين | `stable`، صلاحيات المنادي |
| `fn_execution_minutes(unit_type, task_kind) → integer` | مدة التنفيذ المتوقعة (يملكها 0007؛ 0008 يستبدل بها `fn_expected_execution_minutes` عند منادييه) | `immutable`، **مولَّدة** (§4) |
| `fn_window_slack_minutes(start, end, unit_type, task_kind) → integer` | slack نافذة صريحة: دقائق العمل − مدة التنفيذ؛ نقطة واحدة تستعملها `fn_compute_turnover_window` و`fn_create_manual_task` و`fn_quote_task_price` | `stable`، صلاحيات المنادي |
| `fn_compute_turnover_window(checkout_date, checkout_time, next_checkin_date, next_checkin_time, unit_type, task_kind, guest_left_at) → (window_start, window_end, slack_minutes)` | النافذة وslack كاملين | `stable`، صلاحيات المنادي |
| `fn_task_kind_for_stay(checkin, checkout)` (قائمة) | `deep` عند ≥7 ليالٍ | `immutable` |

الدالة النقية **تتجاهل** `guest_left_at` إذا كان تاريخه (بتوقيت الرياض) غير يوم المغادرة — فإزاحة
الحجز بعد «الضيف غادر» لا تترك بداية قديمة تسرّب إلى نافذة يوم آخر.

الاستدعاء: `fn_recompute_task_for_booking` تنادي `fn_compute_turnover_window` بدل الحساب المضمَّن.
`fn_expected_execution_minutes(task_kind)` (الوحيدة المعامل) **تُحذف** بعد تحديث منادييها داخل
نطاقي (`030` و`fn_create_manual_task` في `020`) في الهجرة نفسها — بقاؤها يترك نسخة ثانية صامتة
(القاعدة 21)؛ ومنادو 0008 يُحوَّلون إلى `fn_execution_minutes(unit_type, kind)` في تغييره (جدول
الملكية §2.1) ويأتي بعدي في الترتيب.

الدقة: كل الأوقات الداخلة بدقة دقيقة. قيد جديد على `properties`: `checkout_time` و`checkin_time` بلا
ثوانٍ (`extract(second …) = 0`) — وإلا اختلف تقريب `Math.round` عن `round(numeric)`. التقريب في SQL
يكون على **numeric** لا `double precision` (الأخير يقرّب إلى الزوجي عند .5).

## 3. تقويم SLA: البيانات والتجديد السنوي

### الشكل

مصدر الحقيقة ملفات يدوية-المراجعة في المستودع، ملف لكل سنة:

```
packages/core/data/sla-calendar/<YYYY>.json
{ "year": 2027, "city": "madinah", "method": "umm-al-qura",
  "source": "<مرجع الجدول الرسمي>", "reviewed": "<اسم ومعيار المراجعة>",
  "ramadan": { "start": "2027-02-08", "end": "2027-03-09", "provisional": true },
  "days": { "2027-01-01": { "fajr":"05:31","dhuhr":"12:09","asr":"15:20","maghrib":"17:38","isha":"19:08" }, … } }
```

قاعدة النافذة (افتراض قابل للاستبدال، ثابت واحد في المولِّد): نافذة الصلاة = `[أذان − 5 د، أذان + 20 د)` أي
25 دقيقة كما في الثوابت الحالية؛ **الجمعة** `11:30–13:30` ثابتة بنص المواصفة (تُدمج مع الظهر)؛
**رمضان**: نافذة المغرب تصير `[أذان − 5 د، أذان + 55 د)` أي ساعة تغطي الإفطار، وسائر النوافذ بلا تغيير.
الدمج: المولِّد يدمج النوافذ المتلامسة في اليوم (كما تفعل `mergeIntervals` اليوم)، فيجمعها SQL بلا منطق
تداخل.

### المخرجات المولَّدة (تُكوَّت)

| الملف | يستهلكه |
|---|---|
| `packages/core/src/time/sla-calendar.data.ts` | `time/sla-calendar.ts` — يستبدل `DAILY_PRAYER_WINDOWS` و`KNOWN_RAMADAN_RANGES`؛ ويحمل `TEMPLATE` للأيام غير المغطّاة و`COVERAGE = {first, last}` |
| `packages/db/sql/027_sla_calendar_data.sql` (يسبق `030` لأن `030` تستدعي `fn_sla_working_minutes`؛ الرقم 035 لـ0006) | يعرّف `fn_sla_working_minutes` و`fn_sla_calendar_last_day` ويُحمِّل صفوف الجدول `sla_blackout_windows(day, key, starts_at, ends_at)` بـ`delete` على المدى ثم `insert` (idempotent، ويحل محل المدى كله فيصحّح تعديلٌ لاحق في الملف الصفوفَ القديمة) |

شكل الجدول مصدره `packages/db/src/schema/sla.ts` (drizzle) وفق عرف المستودع؛ و`027` يبدأ بـ`create table
if not exists` كشبكة أمان فقط، كما فعل `030` مع `payg_price_halalas`. الجدول مرجعي: RLS مفعّل، `SELECT`
لأدوار التطبيق الأربعة، ولا كتابة لأحد (المالك عبر الهجرة فقط) — يثبّت ذلك pgTAP بدور `foumn_app`.

### الآلية السنوية (سمّيناها)

1. **كل ديسمبر** (والتنبيه الآلي §أدناه يبدأ قبل 60 يوماً من نهاية التغطية فيكفي كمنبّه): 
   `npm run turnover-data:fetch --workspace=@foumn/core -- --year=2028` يولّد `2028.json` بمكتبة
   `adhan` (طريقة أم القرى، إحداثيات المدينة المنورة) — **أداة مولِّد فقط، `devDependency`، لا تدخل
   وقت التشغيل** (قرار تبعية: يسأل المنسّق أولاً).
2. **مراجعة بشرية إلزامية** قبل الكوميت: ثلاثة تواريخ موزّعة على السنة تُقارن بالجدول الرسمي؛ وتواريخ
   رمضان من إعلان الجهة الرسمية (ما قبل الإعلان يُوسَم `provisional: true`).
3. `npm run turnover-data:build` يولّد الملفين. 
4. CI يشغّل `npm run turnover-data:check` (يعيد التوليد في مجلد مؤقت ويقارن) ويفشل عند أي انجراف —
   كحارس `supabase/migrations`.
5. بعد تطبيق `027` على النسخة الحيّة (اسأل أولاً) تُستدعى `fn_recompute_unstarted_tasks()` (§13) لأن
   تصحيح تاريخ رمضان يغيّر slack لمهام قائمة.

### إذا انتهت التغطية

لا نفشل: الأيام غير المغطّاة تُحسب من `TEMPLATE` (نوافذ الصلاة الحالية الثابتة + الجمعة)، في core
وSQL معاً، ويثبّت التكافؤ هذا السلوك. والإنذار ثلاثي: (أ) اختبار Vitest يفشل CI حين تقلّ التغطية عن
90 يوماً من تاريخ اليوم (رسالة الفشل تدلّ على الأمر)، (ب) `provision:verify` يقرأ `fn_sla_calendar_last_day()`
من النسخة الحيّة، (ج) مهمة `pg_cron` يومية تُدخل إشعار `in_app` للعمليات (`sla_calendar_expiring`) إذا بقي
أقل من 60 يوماً ولم يُرسَل مثله خلال 7 أيام — الصيغة نفسها كبح `kit_low_stock` (`040`).
الوظيفة تُسجَّل في **سجل الجدولة** الذي يملكه الحارس (`060`: `(name, schedule, kind, target)`) بـ
`kind = sql` والاسم `sla_calendar_coverage`؛ جسم القرار `fn_sla_calendar_coverage_alert()` قابل
للاختبار بدور `foumn_app`، والغلاف يعمل بهوية `system:cron:sla_calendar_coverage`. الإدراج يحمل
وسم `-- notif-emits: sla_calendar_expiring@ops` (القاعدة D-4: ما ليس في سجل واتساب فهو `in_app`
للعمليات).

التغطية الأولية: 2026-11-01 → 2027-12-31 على الأقل.

### رمضان: ما نفعله وما لا نفعله

نطبّق **صيغة رمضان من التقويم** (نافذة المغرب/الإفطار الممتدة) على كل يوم داخل المدى. **لا** نبدّل
أوقات المغادرة/القدوم الافتراضية للوحدات بصمت (`RAMADAN_DEFAULT_TIMES` في core تبقى اقتراحاً يعرضه
نموذج الإعداد في 0015، لا قيمة تُطبَّق). السبب: تحريك `window_start` لكل الوحدات دون علم أصحابها يغيّر
موعد وصول العمال بلا طلب، والحقل المحفوظ في `properties` هو ما اختاره المضيف.

## 4. مدد التنفيذ المتوقعة

ملف مصدر `packages/core/data/execution-minutes.json` يولِّد `execution-minutes.data.ts` ودالة
`fn_execution_minutes` (داخل `027`)، فهي **ثابتة في الهجرة لا جدول يعدّله أحد**: جدول مفتوح للتعديل
الحيّ يعني نسخة ثالثة لا يراها اختبار core. تعديل المدد بعد التجربة = تغيير ملف + هجرة (دقيقتان) +
`fn_recompute_unstarted_tasks`.

| نوع الوحدة | `turnover` · `manual` · `reclean` | `deep` |
|---|---|---|
| `studio` | 60 | 90 |
| `1br` | 75 | 115 |
| `2br` | 100 | 150 |
| `3br` | 120 | 180 |

مصدر الأعمدة الأولى قيم core القائمة (نقطة وسط `docs/architecture/03-windows-and-sla.md`)، و`deep` =
×1.5 مقرَّبة لأعلى إلى مضاعف 5 (يوافق 180 القائمة في SQL لـ`3br`). **كلها مؤقتة حتى مقابلات الشركاء
(W0)** — `TODO(W0)` الموجود في `window.ts` ينتقل إلى الملف المصدر.

⚠️ أثر معلوم على اختبارات قائمة: `021` و`040` و`042` تثبّت slack مبنياً على `120` الثابتة (مثل 480−120=360)؛
تُحدَّث في التغيير نفسه، وكل تحديث يسمّي القيمة الجديدة ومصدرها.

## 5. المُشغّلات

### مُشغّل `bookings` — يُقسم إلى اثنين

`fn_bookings_turnover_engine` اليوم على `insert or update` كامل. يصير:

- `trg_bookings_turnover_insert` — `after insert`.
- `trg_bookings_turnover_update` — `after update when (old.status is distinct from new.status or
  old.checkin_date is distinct from new.checkin_date or old.checkout_date is distinct from
  new.checkout_date)`.

**لماذا `WHEN` لا `update of …`:** `UPDATE OF col` يُطلَق متى ذُكر العمود في `SET` ولو بالقيمة نفسها،
والمزامنة تعيد كتابة الصف كاملاً. شرط `WHEN` على القيم هو الذي يجعل «إعادة المزامنة بلا تغيير» بلا أثر.
وحارس ثانٍ داخل `fn_recompute_task_for_booking`: إن طابقت النتيجة (نافذة، slack، نوع) ما في المهمة فلا
`update` ولا حدث. (القاعدة 20: عند نقطة الاختناق لا عند المُشغّل وحده — الدالة تُنادى أيضاً من
مُشغّل `properties` ومن الاستدراك.)

في التحديث: إعادة حساب (أ) مهمة الحجز نفسه، (ب) السابق لموضعه **الجديد**، (ج) السابق لموضعه **القديم**
(`old.checkin_date`) إن اختلف عن (ب). الثاني كان مفقوداً.

### حارس ثبات `property_id`

مُشغّل `before update` يرفض تغيير `bookings.property_id` برسالة تسمّي السبب. هذا يغلق عند المنبع حالة
«نقل حجز بين وحدتين» التي كان تأثيرها على الشريك والسعر والمهمة سيحتاج تصميماً مستقلاً (انظر ما لا
يشمله). مخرج اختبار pgTAP يثبّته.

### مُشغّل `properties`

`trg_properties_times_changed` — `after update when (old.checkout_time is distinct from new.checkout_time
or old.checkin_time is distinct from new.checkin_time)` ← `fn_properties_times_changed()` (`SECURITY
DEFINER`) ← لكل مهمة حيّة جذرية بحجز للوحدة ونافذتها لم تنتهِ: `fn_recompute_task_for_booking`.
المهام اليدوية (بلا حجز) تُترك: نافذتها حددها صاحبها صراحةً.

سلوك `fn_recompute_task_for_booking` بحسب الحالة (جدول وحيد، يُنادى منه كل مسار):

| حالة المهمة | الناتج |
|---|---|
| `scheduled` · `offered` | تحديث النافذة وslack (وإعادة قرار النوع §11) + حدث `window_recomputed` |
| `accepted` | لا تحديث؛ حدث `booking_window_changed` + إشعار `task_window_changed` للشريك وللعمليات (`in_app`) |
| `en_route` · `in_progress` | لا شيء (لا حدث) |
| `completed` فما فوق · `disputed` · `cancelled` | لا شيء |
| `escalated` | كـ`accepted` (لها غالباً شريك/عامل معيّن) |

الإشعارات صفوف في `notifications` فقط؛ التسليم ملك 0008/0013، وكل إدراج يسبقه وسم
`-- notif-emits: <event>@<audience>` (D-4). المستلمون: **العمليات** `in_app`؛ **شريك المهمة**: لـ`offered`
يُحلّ من `task_offers` (العروض المعلّقة) لأن `turnover_tasks.partner_id` فارغ حتى القبول، ولـ`accepted` فما بعد
من `partner_id`؛ **العامل** من `assigned_worker_id`. الحدث الوحيد الموجَّه لشريك/عامل برسالة واتساب هو
`task_window_changed` (يُطلب إضافته إلى سجل 0013؛ نص محايد لـ`partner_admin` و`worker` معاً)؛ ما سواه
(تغيّر النوع، اقتراح المهمة المقبولة) `in_app` للعمليات ويراه الشريك على بطاقته.

## 6. الحارس: التكافؤ بين core وSQL (القاعدة 21)

ثلاث طبقات، كلها **تفشل البناء**:

1. **جدول حالات معياري** `packages/core/src/turnover/parity-cases.ts` (نحو 25 حالة، القيم المتوقعة
   مُحقَّقة يدوياً): الخميس العادي، الجمعة (155/55)، بداية داخل الاستراحة (125/25)، رمضان (405/305 مقابل
   440/340)، عبور منتصف الليل (+24 ساعة)، slack سالب (−25)، `deep` مقابل `turnover` (100/150)، حد الليالي
   6/7/8، «الضيف غادر» (90→180)، ومغادرة بدقائق (07:30)، ويوم غير مغطّى (قالب).
   - اختبار Vitest في core يقارن `computeWindow`/`decideKind` بالمتوقع.
   - ملف pgTAP `043_turnover_parity_cases.sql` يشغّل الحالات نفسها على `fn_compute_turnover_window`؛ هو
     **مولَّد** من الملف أعلاه ومُكوَّت ويشمله `turnover-data:check` — فالطرفان يُقارَنان بـ**الحقيقة
     المثبّتة نفسها** لا ببعضهما فقط.
2. **مسح تفاضلي** `packages/db/tests/parity/turnover-parity.test.ts` (`npm run test:parity
   --workspace=@foumn/db`): 300 حالة عشوائية ببذرة ثابتة عبر 2026-11 → 2027-12 (يشمل رمضان وجمعات
   وأنواع الوحدات الأربعة ونوعي `turnover`/`deep` و«الضيف غادر»)، يقارن مخرجات `computeWindow` في core
   بمخرجات `fn_compute_turnover_window` مباشرة من النسخة (دور `foumn_app`). يقارن أيضاً: صفوف
   `sla_blackout_windows` ↔ `SLA_DAYS` المولَّدة (يكشف نسخة حيّة لم تُطبَّق عليها `027`)، و`payg`/`deep`
   في صفوف `price_book` المنشورة ↔ ثوابت core، ومدد التنفيذ. **بلا قاعدة ⇒ يفشل في CI، يتخطّى محلياً
   برسالة صاخبة** — عبرة القاعدة 19 (لا يُسمح بأخضر فارغ).
3. **فحص الانجراف المولَّد** `turnover-data:check` (§3).

وفي `provision:verify` (قراءة فقط، مسموحة): يشغّل الحالات المعيارية الثلاث الأولى على النسخة الحيّة —
فتُثبَت الدوال المطبَّقة فعلاً لا ما في المستودع (القاعدة 23).

لا يغطي الحارس: الإنذارات والإشعارات وإلغاء الحجز (سلوك SQL وحده، يثبّتها pgTAP).

## 7. سعر الأساس حسب نوع المهمة (يحسم `price-01`)

### الخيارات

| الخيار | الحكم |
|---|---|
| عمود لكل نوع مسعَّر في `price_book` (`payg_price_halalas` موجود + `deep_price_halalas` جديد) | **المختار.** يطابق `plans` (له `payg_price_halalas` و`deep_price_halalas` أصلاً)، لا يضاعف الرسوم (استعجال/موسم/سلّم) على صفوف النوع، وصف النوع الواحد يبقى صفاً واحداً |
| صفوف لكل (نوع وحدة × نوع مهمة) بعمود `task_kind` | مرفوض: يكرّر أعمدة الرسوم على 4×3 صفاً — وهو بعينه انجراف ⟨price-02⟩ الذي أنهى الصف العام قبل أسابيع |
| جدول `rates` مستقل | مرفوض: نوعان مسعّران فقط، جدول ثالث ببيان `join` إضافي بلا فائدة |
| مُضاعِف على `payg` | مرفوض: «deep-clean price multiplier» في الأساس أثبتت الأرقام المنشورة أنه ليس ثابتاً (9900/7000 = 1.41، 12900/9000 = 1.43، 16900/11000 = 1.54) |

### الربط نوع المهمة ← العمود (نقطة واحدة)

`fn_published_base_rate(unit_type, task_kind) → integer`:
`turnover`·`manual` ← `payg_price_halalas` · `deep` ← `deep_price_halalas` · `reclean` ← **ترفض** (يُسعَّر
على الشريك، لا من دفتر الأسعار). تصيب الدالة صفاً واحداً: `unit_type = $1 and valid_from <= now()` الأحدث
(إصلاح جانبي: لم يكن `valid_from` المستقبلي يُستثنى). تُنادى من المُسعِّر **ومن** حارس
`fn_create_manual_task` معاً، فتُحذف الدالتان التحوليتان `fn_price_book_base_column` و`fn_price_book_base_halalas`
(كانتا تكشفان العمود ديناميكياً لأنه لم يكن موجوداً، وتعليقهما نفسه يقول إنهما انتقاليتان) — ونسخة
الترتيب «الحرفية» بين 020 و030 تختفي. تفشل بـ`SQLSTATE FN001` برسالة تسمّي **نوع الوحدة ونوع المهمة**
(اسم الصنف مخصّص للمشروع كي يميّزه مُشغّل `bookings` — §12).

تقسيم المُسعِّر (D-2): `fn_price_base(property, kind) → (base_halalas, price_basis, partner_share_pct)` تضم
مسار الباقة ومسار الدفع-عند-الطلب **وفرع الشريك الخاص** (أدناه). و`fn_task_price_components(property, kind,
slack) → (base_halalas, kit_halalas, urgent_halalas, season_halalas, linen_halalas, partner_basis_halalas,
total_halalas, partner_share_pct, price_basis)` هي **التركيب الوحيد** للمكوّنات: `total = base + kit + urgent +
season + linen`، و`partner_basis = base + urgent + season` (الحقيبة مستثناة: منتج FoumN؛ الملاءات والانتظار
أسطر مستقلة). `fn_price_turnover_task` القديمة **تُحذف** (`drop function`) وتُحوَّل منادياتها (المُشغّل،
`fn_create_manual_task`، الاقتباس) إلى الجديدة. في 0007 يكون `season = linen = 0`؛ 0017 يملأهما ثم 0018
يضيف أعمدته بـ`drop` عند تغيير الإرجاع (جدول الملكية §2.1) — فالتوقيع يُصمَّم قابلاً لذلك: قائمة أعمدة
الإرجاع تُقرأ بالاسم لا بالموضع في المنادين. أساس النصيب في مسار الباقة الداخل في الحصة:
`round_half_up(plans.monthly_gross_halalas / plans.included_turnovers) + urgent` (حارس القسمة على صفر: رفض
صاخب)؛ والصيغة اللاحقة `floor((net×pct+50)/100)` لـ0018 لا تُكرَّر هنا. إعادة قرار النوع (§11) وإعادة التسعير
(§8) تنادي `fn_price_base` وحدها ثم تُعيد كتابة `partner_basis_halalas` من أساسها الجديد.

العمود `turnover_tasks.partner_basis_halalas integer not null default 0 check (>= 0)` يُضاف هنا بـ
`add column if not exists` لأن `fn_task_price_components` تكتبه (0018 يملك استعماله في التسوية وترحيل القائم
وإخفاءه عن قراءة الشريك — اختبار كتالوجي عند الحارس)؛ والإضافة الثانية عنده بلا أثر.

### فرع الشريك الخاص (D-8)

إن كان الشريك الأساسي للوحدة (`properties.primary_partner_id`) من نوع `private` فـ`fn_price_base` تعيد
`base = 0` و`price_basis = 'private_partner'` **دون البحث عن سعر منشور** (فلا `FN001` لغياب سعر)، وتُفوتَر الحقيبة
إن وُجدت، و`urgent = 0` (افتراض: رسم الاستعجال أجرة FoumN لشريك الشبكة؛ لا شريك يستحقه هنا) و`partner_basis = 0`.
الفحص على الوحدة لا على `turnover_tasks.partner_id` الفارغ عند الإنشاء. الإسناد الآلي بلا عرض ملك 0008.

### الاقتباس للقراءة `fn_quote_task_price` (D-13)

`fn_quote_task_price(p_property_id uuid, p_kind task_kind, p_window_start timestamptz, p_window_end timestamptz)
→ (base, kit, urgent, season, linen, total)`: `SECURITY DEFINER` للقراءة فقط (لا كتابة ولا حدث)، تشترط ملكية
الوحدة (`host_owner` لمؤسسته) أو `ops`، وتحسب slack بـ`fn_window_slack_minutes` ثم `fn_task_price_components`
نفسها التي ينشئ بها `fn_create_manual_task` — فالمعروض هو المُفوتَر. **لا تُعيد** `partner_basis` ولا
`partner_share_pct` (بنود الحارس). فحوص النافذة (ماضٍ/تداخل) ملك 0016 داخل الإنشاء لا الاقتباس. تُسقط
`FN001` بنوع الوحدة والنوع كالإنشاء.

### الباقات الشهرية (D-5)

الباقات خارج الـMVP (`01-scope-mvp.md`): أعمدة `plans`/`subscriptions` ومسار `plan_*` في المُسعِّر **تبقى** من 0003
ولا تُحذف، ولا واجهة بيع ولا تحصيل باقة في 0017؛ وقيم `plan_*` في `price_basis` باقية للتوافق. لا يضيف 0007 شيئاً
لهذا المسار سوى أن `deep` فيه بسعر الباقة (سيناريو في الدلتا).


### الصفوف الحيّة: ترحيل

`price_book` فيه الآن صف لكل نوع وحدة (الأربعة، بعد ⟨price-02⟩). الترحيل في `030` بنمط الملف:

```sql
alter table price_book add column if not exists deep_price_halalas integer;
update price_book set deep_price_halalas = case unit_type
  when 'studio' then 9900 when '1br' then 9900 when '2br' then 12900 when '3br' then 16900 end
where unit_type is not null and deep_price_halalas is null;   -- لا يدهس تعديل العمليات
```

ثم قيدان `NOT VALID` فـ`VALIDATE` بعد التعبئة: (أ) `deep_price_halalas is null or > 0`، (ب)
**الاكتمال** `(payg_price_halalas is null) = (deep_price_halalas is null)` — فيتعذّر نشر سعر دوران بلا
سعر عميق (سيناريو «A published rate set is complete»)، (ج) `deep >= payg` حين يوجدان (سعر عميق أدنى من
الدوران خطأ إدخال). الأرقام من `docs/product/02-pricing.md` (جدول التنظيف العميق).

مهام قائمة بنوع `deep` مسعّرة بسعر الدوران: لا تعديل رجعي على ما بعد `scheduled`/`offered`؛ هذان فقط
يُعاد تسعير أساسهما بخطوة ترحيل واحدة تسجّل `repriced_kind_rate`. ما بعدهما يُسرد في استعلام تقرير للعمليات
(لا إصلاح صامت لما قد فُوتر). على النسخة الحيّة اليوم بيانات بذر ستُمسح قبل التجربة (PROGRESS: بوابة
حمراء)، فالأثر العملي صفر.

### `price_basis` — لماذا عمود

الإنذار في §8 يحتاج التمييز بين «سعر صفر مشروع» (دوران داخل حصّة الباقة، أو `reclean` على الشريك، أو وحدة شريكها خاص) و«سعر
لم يُحدَّد». الصفر وحده لا يفرّق (والقاعدة التي انتهت إليها ⟨price-02⟩: «الصفر ≠ غير مضبوط»). عمود نصّي
بقيد `check`، **ليس** نوع enum جديداً ولا حالة مهمة جديدة (المفردات المعيارية للحالات مقفلة):

`payg` · `plan_included` · `plan_overage` · `plan_deep` · `private_partner` · `partner_fault` · `unpriced`.
القيمة الافتراضية `unpriced` عمداً — **فشل مغلق**: أي مسار إدراج ينسى ضبطها يُنذَر عند `verified`. المُسعِّر
يعيدها، و`fn_resolve_dispute` تضع `partner_fault` في فرع `reclean`. التعبئة للقائم: `reclean` ← `partner_fault`؛
أساس > 0 ← `payg`؛ غير ذلك ← `unpriced`.

**الحوامل الصريحة:** الافتراضي `unpriced` يعني أن كل اختبار أو بذر يُدرج مهاماً مباشرة (اختبارات `041` وغيرها،
و`seed.ts`) يجب أن يضبط `price_basis` صراحةً، وإلا حُجبت مهامه عند `verified` فانكسر ما يفترض فاتورة. تحديثها بند
في `tasks.md` (القسم 4)، وملفات خارج مجلدي (`seed.ts`) تُذكر للمنسّق.

## 8. غياب السعر عند التحقق: حجز + إنذار + إعادة تسعير

داخل `fn_task_verified_invoice_line` (`040`)، قبل إنشاء سطر الفاتورة:

- إن كان `new.price_basis = 'unpriced'`: **لا سطر ولا اشتقاق مجاميع**؛ حدث `billing_held_unpriced`؛
  و`notifications(channel='in_app', to='ops', template='task_unpriced', payload={task_id, unit_type, kind})`
  بكبح «واحد لكل مهمة» (`not exists` على القالب والمهمة — كنمط `kit_low_stock`) فلا يتكرّر عند
  `verified → disputed → verified`.
- إن كان `new.price_basis` من `private_partner` أو `partner_fault` أو `plan_included` فلا إنذار (صفرها مشروع) والمسار
  الحالي كما هو (الحقيبة وحدها قد تُفوتَر في الأول).
- غير ذلك: المسار الحالي كما هو (والسطر الفريد `on conflict (task_id)` يبقى حاميه من التكرار).

التوقيت يحقق «قبل الفوترة»: الإنذار يُطلق لحظة `verified`، والفاتورة الأسبوعية لا تصدر إلا بـ`fn_bill_invoice`
لاحقاً، والمهمة المحجوبة ليس لها سطر فلا تُصدَر مع غيرها بصفر.

`fn_reprice_unpriced_task(p_task_id)` (`ops` وحده):
قفل المهمة ← يشترط `price_basis = 'unpriced'` وحالة ≠ `cancelled` ← `fn_price_base(property, kind)` (ترفض
`FN001` بنوع الوحدة والنوع إن بقي السعر مفقوداً فتبقى المهمة محجوبة) ← تثبّت الأساس والأساس-الأصل
(`price_basis`) والمجموع = الأساس + الحقيبة المثبّتة + الاستعجال المثبّت (لا تُلمس) **و`partner_basis_halalas` = الأساس الجديد + الاستعجال المثبّت** (D-2: كل دالة تغيّر `price_base` تعيد كتابته) ← حدث `repriced` ←
إن كانت `verified` تنادي `fn_ensure_task_invoice_line(task)` (المستخرجة من المُشغّل؛ تضع السطر في
`fn_get_or_create_weekly_invoice(org, now())` أي **أول فاتورة مفتوحة**، وهي تنتقل بنفسها إلى الأسبوع
التالي إن كان الأسبوع مُصدَراً). كتابة الأعمدة المحروسة تمرّ بـ`fn_grant_row_write` الملاصق (⟨fnw-01⟩).

⚠️ تسليم إلى 0018: دفعة الشريك يجب أن تستثني المهام `price_basis = 'unpriced'` (وإلا دُفع للشريك عن مهمة
أساسها صفر ثم حُوسب لاحقاً بسعر مختلف). مسجَّل في `tasks.md` هناك كملاحظة، لا يُنفَّذ هنا.

## 9. إلغاء الحجز بحسب تقدّم المهمة

`fn_task_cancellation_is_late(task) → boolean` دالة واحدة تنادي منها `fn_cancel_task` (اليوم تحسب `v_late`
مضمَّناً) والمحرك: `true` للحالات `en_route` و`in_progress`، و`escalated` إن وُجد حدث `en_route` سابق. بهذا تتّحد
تعريفات «متأخر» (القاعدة 21) وتبقى متوافقة مع نص الأساس («الإلغاء بعد في الطريق»).

المحرك (`fn_recompute_task_for_booking`، فرع حجز غير مؤكَّد):

| الحالة | الفعل |
|---|---|
| `scheduled` · `offered` · `accepted` (وغير المتأخرة `escalated`) | `cancelled` + حدث `cancelled` {reason:`booking_cancelled`, late:false, `status_before`, `hours_before_window`} |
| `en_route` · `in_progress` (والمتأخرة) | نفسه بـ`late:true` — **السعر المثبّت لا يُمسّ** |
| `completed` · `verified` · `billed` · `disputed` | لا تغيير؛ حدث `booking_cancelled_after_completion` للعمليات |

`hours_before_window` (قد تكون سالبة بعد بدء النافذة) هي ما يلزم 0017 ليطبّق سلّم الإلغاء المنشور؛ تسعير
الرسم نفسه وسطر الفاتورة له ملك 0017 (لا سطر يُنشأ للمُلغاة المتأخرة اليوم ولا هنا).
الحجز الذي يعود مؤكَّداً بعد إلغاء مهمته ينشئ مهمة جديدة (قيد ⟨task-01⟩ الجزئي يستثني `cancelled` أصلاً).

## 10. «الضيف غادر» والانتظار والتبنّي

### 10.1 `fn_declare_guest_left(p_task_id uuid)` — `host_owner` (مؤسسته) و`ops`

**بلا معامل زمن**: اللحظة `now()` الخادم؛ زمن من العميل باب تزوير (⟨evt-05⟩). تحسم طلبات 0016 C1–C3:

1. قفل المهمة ← الحالة في `scheduled`/`offered`/`accepted`/**`en_route`** (C1: العامل الواصل مبكراً المنتظر خارج
   الباب هو بالضبط من يحتاج الإعلان، وكشف الكود مقيّد بالنافذة) وإلا `22023` بـ`detail` مسمّى للحالات من
   `in_progress` فما بعد ← المهمة بحجز وإلا `22023` (`detail = 'manual_task'`) ← تاريخ الرياض اليوم ≥ `checkout_date` وإلا `22023`.
2. **انتظار قائم؟** (C2) = آخر حدث `guest_present` للمهمة بلا `guest_left_after_wait` ولا `guest_left` بعده (الاشتقاق من الأحداث
   نفسه الذي تعتمده 0011، دالة `fn_task_open_wait(task)`). إن وُجد: يُسجَّل حدث `guest_left` {open_wait: true}
   **وإن لم تتحرك النافذة** فينتهي الانتظار، وإشعار `guest_left_declared` للعامل المُسنَد (يُطلب إضافته إلى سجل 0013؛
   ثلاث لغات)، وتُعاد حسابات slack (§10.2).
3. وإلا إن كان `now() >= window_start` فلا شيء (بلا حدث ولا إشعار).
4. وإلا `guest_left_at := now()` ثم `fn_compute_turnover_window` ← تحديث النافذة وslack ← حدث `guest_left`
   ← إشعار `task_window_changed` لمستلمي §5 (شريك المهمة؛ والعامل إن كانت `en_route`). الـ`scheduled` لم يُعرض بعد فلا إشعار.

**لا يُمسّ** `task_offers.expires_at` ولا السعر: تمديد مهلة العرض أو إعادة التسعير بسبب مغادرة مبكرة قرار في
0008، لا يتسلّل هنا. `guest_left_at` يُقرأ في كل إعادة حساب (§2)، وعمود `turnover_tasks.guest_left_at` يحرسه حارس 010 لغير العمليات.

### 10.2 الانتظار يُخرج دقائقه من وقت العمل (D-14)

أحداث 0011: `guest_present` (العامل وجد الضيف) و`guest_left_after_wait` (العامل أنهى الانتظار)؛ وإعلان المضيف
`guest_left` يُنهي الانتظار أيضاً. `fn_task_wait_intervals(task_id)` تشتق المقاطع `[guest_present, أول مُنهٍ بعده)`
(المقطع المفتوح يُقاس إلى `now()`). مُشغّل `after insert on task_events when (new.type in ('guest_present',
'guest_left_after_wait', 'guest_left'))` يستدعي `fn_task_wait_recompute(task_id)` (`SECURITY DEFINER`، منح كتابة
ملاصق):

`slack_minutes = fn_window_slack_minutes(window) − دقائق الانتظار التي تقع داخل وقت العمل`

أي أن الانتظار يُعامَل كاستثناء ثالث بعد الجمعة والصلاة **دون أن يُحسب مرتين** حيث تقاطع نافذة صلاة (سيناريو 12:25–12:50
في الدلتا). **النافذة نفسها لا تتحرك**، وslack يتناقص فعلاً (وقت العمل المتبقي أقل) لا يتزايد: هذا تفسيري لـ
«الإيقاف» في D-14 — ما يُقصَد به إيقاف احتساب الدقائق الضائعة على الشريك لا إطالة النافذة الفيزيائية بعد قدوم
الضيف التالي؛ ومنهج رسم الانتظار (>30 د) ملك 0017 من الأحداث نفسها. `fn_recompute_task_for_booking` تطرح دقائق
الانتظار القائمة من أي slack تعيد حسابه. الدالة النقية `fn_compute_turnover_window` لا تعرف الانتظار (فلا يدخل حارس التكافؤ؛
يغطيه pgTAP 054).

### 10.3 تبنّي المهمة اليدوية عند وصول الحجز (C3)

في `fn_recompute_task_for_booking`، حين لا مهمة جذرية حيّة للحجز المؤكَّد وقبل الإنشاء: يُبحث عن مهمة `manual`
حيّة بلا حجز (`booking_id is null`) لنفس الوحدة، حالتها ≠ `cancelled`، تتقاطع نافذتها مع يوم `checkout_date`
بتوقيت الرياض. إن وُجدت (الأقدم إن تعدّدت) يُعيَّن `booking_id` عليها وتُسجَّل `adopted_by_booking`، وتُترك
**نافذتها وسعرها ونوعها** كما حدّدها صاحبها (إعادة الحساب تتخطّى مهام `manual` أصلاً)، وتبقى الحالة التي هي عليها
(حتى `completed`: الربط يمنع مهمة ثانية ومضاعفة التحميل). القيد الفريد الجزئي ⟨task-01⟩ حاميها من السباق.
لا ربط لمهمة نوعها غير `manual`.

## 11. إعادة قرار النوع عند تغيّر الإقامة

في `fn_recompute_task_for_booking` بحالة `scheduled`/`offered`: إن اختلف `fn_task_kind_for_stay` عن `kind`
المثبّتة، تُحدَّث `kind` وتُنادى `fn_price_base` فيتبدّل الأساس فقط؛ الحقيبة والاستعجال وحصّة الشريك
(`partner_share_pct`) كما هي، مع حدث `kind_changed` {from,to,base_from,base_to} و`partner_basis_halalas` من الأساس الجديد؛ والشريك المعروضة عليه
المهمة يرى النوع والمبلغ الجدد على بطاقته (لا رسالة: النوع ليس في سجل القوالب — D-4). لا إلغاء ولا إعادة إنشاء (القاعدة: التعديل لا يولّد رسم إلغاء ولا مهمة مكرّرة).
لـ`accepted` فما بعد: حدث اقتراح وإشعار `in_app` للعمليات فقط (جدول §5).

## 12. حجز لا يمكن تسعير مهمته

مُشغّل `bookings` يحيط نداء `fn_recompute_task_for_booking(new.id)` بكتلة `exception when sqlstate 'FN001'`:
الخطأ يُرجع المعاملة الفرعية (فلا مهمة نصف مكتوبة)، ويبقى صف الحجز، ويُدخَل إشعار `in_app` للعمليات
(`task_unpriceable`, payload: booking_id, unit_type, kind — مرجع حجز لا بيانات ضيف) بكبح لكل حجز. أي خطأ
آخر يصعد كما هو.

لماذا لا نترك الخطأ يجهض: إدراج الحجز يتم داخل معاملة المزامنة؛ فشل تسعير مهمة واحدة يُسقط الحجز نفسه
ويُبقي تقويم المضيف قديماً حتى المزامنة التالية — والبديل المتاح (مهمة بسعر صفر) ممنوع صراحةً بعقد 0003.

**`partner_id` فارغ حتى القبول** (جدول الملكية §2.4): المُشغّل و`fn_create_manual_task` يكتبان `null` لا
`primary_partner_id`، والتعيين يحدث في `fn_accept_offer` (0008). الشريك الأساسي يبقى على `properties` ويقرأه
المسعِّر (فرع الخاص) والتوزيع منها. تعديل `fn_create_manual_task` يجري بعد إصلاح `is distinct from` في
`fn_cancel_task` الذي يملكه الحارس مع 0008 (وإلا انكسر الفحص `v_task.partner_id <> current_app_org()` بـ`NULL`)؛
وكل إدراج `notifications` في دوالي يحمل وسم `notif-emits`.

`fn_backfill_missing_tasks(p_property_id uuid default null) → integer` (`ops`): لكل حجز `confirmed` لم تنته
إقامته ولا مهمة جذرية حيّة له ⇒ `fn_recompute_task_for_booking`؛ تعيد العدد. idempotent بالقيد الفريد
⟨task-01⟩. يستدعيها 0006 اختيارياً بعد كل دورة مزامنة كشبكة أمان عامة (ليس فقط للأسعار).

## 13. الأمن والصلاحيات (للتنسيق مع `foumn-rls-guardian`)

أنا (`foumn-turnover-engineer`) أملك المنطق التجاري؛ هو يملك حدّ الوصول. ما يحتاج مراجعته وpgTAP بدور
`foumn_app` لكل بند:

| الجديد | الصلاحية |
|---|---|
| `fn_declare_guest_left` | `SECURITY DEFINER` · `host_owner` (مؤسسته) و`ops` · `fn_grant_row_write` ملاصق للكتابة |
| `fn_reprice_unpriced_task` | `SECURITY DEFINER` · `ops` فقط |
| `fn_backfill_missing_tasks` · `fn_recompute_unstarted_tasks(p_property_id uuid default null)` | `SECURITY DEFINER` · `ops` فقط |
| `fn_properties_times_changed` · مُشغّلا `bookings` | `SECURITY DEFINER`، `search_path = public, pg_temp` ⟨rev-06⟩ |
| `fn_sla_calendar_coverage_alert` | جسم قرار يستدعيه غلاف الجدولة؛ `revoke … from public` |
| `sla_blackout_windows` | RLS مفعّل؛ `SELECT` للأدوار الأربعة؛ لا `INSERT/UPDATE/DELETE` لـ`foumn_app` |
| `turnover_tasks.price_basis` · `guest_left_at` | تُضافان لحارس الأعمدة المحروسة (010) ولقوائم أعمدة 011 (`price_basis` لا يظهر لعرض الشريك/العامل) |
| `fn_ensure_task_invoice_line` · `fn_task_price_components` · `fn_price_base` · `fn_published_base_rate` | داخلية؛ `revoke … from public`؛ تعمل بصلاحيات المنادي |
| `fn_quote_task_price` | `SECURITY DEFINER` للقراءة فقط · `host_owner` (مؤسسته) و`ops` · لا تعيد `partner_basis`/`partner_share_pct` |
| `fn_task_open_wait` · `fn_task_wait_intervals` · `fn_task_wait_recompute` + مُشغّل `task_events` | الأخيرة `SECURITY DEFINER` بمنح كتابة ملاصق؛ المُشغّل لا يُطلق إلا على الأنواع الثلاثة |
| `turnover_tasks.partner_basis_halalas` | يدخل حارس الأعمدة المحروسة ولا يقرؤه `foumn_app` (اختبار كتالوجي يعدّ أي عمود `price_%`/`%basis%`/`partner_share%`) |
| وظيفة `sla_calendar_coverage` | تُسجَّل في سجل الجدولة (060) `kind = sql` بهوية `system:cron:sla_calendar_coverage` |

جرد ⟨rev-06⟩ في رأس `030` (عدد دوال `SECURITY DEFINER`) يُحدَّث بالأعداد الجديدة، ويغطيه فحص `031` الآلي.
`060_fn_write_scope.sql` يجرد منح `fn_grant_row_write`: الدوال الجديدة الكاتبة تُضاف إليه.

نمط ⟨fnw-01⟩: لا `set_config('app.fn_write', …)` في أي جسم — فقط `perform fn_grant_row_write('turnover_tasks', id)`
ملاصقاً لكل `UPDATE` محروس.

## 14. بدائل أخرى مرفوضة

| البديل | سبب الرفض |
|---|---|
| جعل core المصدر وتوليد SQL منه | منطق التقويم والاستثناءات يصعب توليده بأمان؛ والتوليد الذي نريده هو للبيانات لا للخوارزمية |
| حساب النافذة في التطبيق وكتابتها | يتجاوز الكتابة عبر RPC (القاعدة 6)، ولا يغطي المزامنة من cron ولا البذر |
| أوقات الصلاة من واجهة خارجية وقت التشغيل | شبكة داخل مُشغّل؛ نتائج غير حتمية؛ تعطّل التقويم بتعطّل الخدمة |
| حساب الصلاة بمعادلة في SQL | خطر خوارزمي ولا اختبار تكافؤ رخيص؛ البيانات المولَّدة تُراجع بشرياً |
| جدول مدد التنفيذ قابل للتعديل الحيّ | نسخة ثالثة لا يراها core؛ المدد تُضبط بعد التجربة بتغيير موثّق |
| قصّ slack عند 0 | يخفي مدى استحالة النافذة عن العمليات والتوزيع؛ القصّ عرض لا تخزين (0008 يقصّ عند الاستعمال) |
| حالة مهمة جديدة `billing_hold` للمحجوبة | المفردات المعيارية للحالات مقفلة؛ العلم `price_basis` يكفي |
| إلغاء المهمة وإعادة إنشائها عند تغيّر النوع | رسم إلغاء زائف + مهمة مكرّرة (قاعدة وكيل الدوران) |
| تعديل ops المباشر للسعر المحجوب | يخالف القاعدة 6؛ دالة مسجّلة في `task_events` أنظف |
| تبديل أوقات رمضان الافتراضية صامتاً | §3 |
| دفع نهاية النافذة بمقدار الانتظار | تطيل نافذة فيزيائية قد تتجاوز قدوم الضيف التالي، وتخفي الخطر؛ الاستثناء من وقت العمل أصدق (§10.2) |
| قالب واتساب مستقل لكل حدث (نوع/نافذة مقترحة/غادر) | كل قالب اعتماد Meta وتكلفة؛ D-4: حدث واحد محايد `task_window_changed` وما عداه `in_app` للعمليات |
| إبقاء `fn_price_turnover_task` بجانب `fn_task_price_components` | نسختان لتركيب المجموع تتباعدان (القاعدة 21) |
| الاقتباس بحساب منفصل في التطبيق | المعروض يخالف المُفوتَر عند أول تعديل لسعر؛ الاقتباس ينادي الدالة نفسها |

## 15. الافتراضات (قابلة للاستبدال خلف الملف المصدر) والأسئلة المفتوحة

**افتراضات:**

1. نافذة الصلاة 25 دقيقة (−5/+20)، ونافذة المغرب في رمضان 60 دقيقة — ثابت واحد في المولِّد.
2. مدينة واحدة (المدينة المنورة). إضافة مدينة = عمود `city` ومفتاح في الملف المصدر (لا شيء في الدوال يمنعه).
3. تاريخ رمضان 1448هـ تقريبي (~2027-02-08 → 2027-03-09) ويُؤكَّد من الإعلان الرسمي؛ حتى ذلك الحين `provisional`.
4. مدد التنفيذ مؤقتة حتى W0 (الجدول في §4).
5. أسعار `deep` المنشورة من `docs/product/02-pricing.md`، وأسعار الدوران من عقد 0003 (70/80/90/110) —
   مرساتان مختلفتان (انظر السؤال 2).
6. شرط «قصير المهلة» يبقى `slack < 180` كما في الكود، ويُطبَّق على slack **المعدَّل بالتقويم** (قيمة واحدة
   في كل مكان). نتيجته أن يقع في «قصير المهلة» مزيد من المهام يوم الجمعة والأيام المزدحمة بالصلاة.
7. مكتبة `adhan` تبعية مولِّد (`devDependency`) تُقرّ قبل البدء.

**محسوم بقرارات المراجعة (لا تعود أسئلة):**

- تعريف الاستعجال وقيمه: **D-1** — الصفوف الحيّة هي العقد: `slack < 180` دقيقة و3000 هللة مرة واحدة؛ فيُوفَّق
  `docs/architecture/03-windows-and-sla.md` و`docs/product/02-pricing.md` معه (بند في `tasks.md`) لا العكس.
- سعر `deep` للمشترك مقابل غير المشترك: أُخرج عن الـMVP بـ**D-5** (الباقات بلا واجهة)؛ يبقى مسار `plan_*` كما هو.

**افتراضات إضافية من الجولة:**

8. الانتظار يُخرج دقائقه من وقت العمل (لا يمدّ النافذة) — §10.2.
9. `urgent = 0` لوحدة شريكها خاص — §7؛ إن أُريد غير ذلك فسطر واحد في `fn_price_base`.
10. شريك المهمة يُحلّ من `task_offers` عند `offered` ومن `partner_id` بعده — §5.

**أسئلة مفتوحة (لا يملكها هذا التغيير):**

1. **نوع الوحدة بعد الإنشاء:** تغيير `properties.unit_type` لا يعيد تسعير ولا مدة مهام قائمة (السعر مثبّت
   بعقد الأساس؛ المدة تتغيّر في أول إعادة حساب). لا مُشغّل له هنا — هل يُحجب التغيير وقت وجود مهام حيّة؟ (0015).
2. **المهلة عند «الضيف غادر»:** هل تُمدَّد مهلة عرض قائم أو تُقصّر حين يزيد slack؟ (0008).
3. **المهام `escalated`:** هل تُعامَل كمقبولة في الإبلاغ؟ افترضنا نعم (§5).
4. **إضافة `task_window_changed` و`guest_left_declared` إلى سجل 0013:** قالبان إضافيان بتكلفة اعتماد Meta؛ إن رُفضا
   فالبديل `in_app` للعمليات مع ظهور النافذة المحدَّثة على بطاقة الشريك والعامل (يُعدَّل البند §5 و§10.1 فقط).

## 16. التسليم لتغييرات أخرى

| إلى | ما يُسلَّم |
|---|---|
| 0006 | مُشغّلا `bookings` الجديدان (يحذف 0006 بند التضييق ويُبقي اختبار «تحديث `sources` لا يولّد حدثاً»)؛ `fn_backfill_missing_tasks` بعد دورة المزامنة؛ `property_id` ثابت؛ **إلغاء الحجز بعد 3 مزامنات يُنادي مسار §9 كما هو** — لا يكتب حالة المهمة |
| 0008 | slack قد يكون **سالباً** (قصّه عند الاستعمال)؛ `fn_execution_minutes(unit_type, kind)` يحلّ محل القديمة؛ `partner_id` فارغ حتى القبول؛ مستلم `offered` من `task_offers`؛ الدوال النقية للنافذة؛ سؤال 2 |
| 0011 | أسماء الأحداث: `guest_present` · `guest_left_after_wait` (العامل) و`guest_left` (المضيف) — 0007 يقرؤها ويُنهي الانتظار بأي من الأخيرين |
| 0013 | سجل القوالب: **`task_window_changed`** (partner_admin و worker، محايد) · **`guest_left_declared`** (worker، ثلاث لغات) تُطلب إضافتهما؛ و`task_unpriced` · `task_unpriceable` · `sla_calendar_expiring` للعمليات `in_app`؛ كل إدراج بوسم `notif-emits` |
| 0014 | `partner_basis_halalas` يُعاد كتابته من `ops_set_task_price` (D-2) باستدعاء `fn_task_price_components`/`fn_price_base` |
| 0015 | أوقات الوحدة تحفظ بلا ثوانٍ؛ اقتراح أوقات رمضان في النموذج؛ سؤال 1؛ لغة الشريك الخاص بلا «عرض» (0008 يسند آلياً) |
| 0016 | زر «الضيف غادر» ينادي `fn_declare_guest_left` (يقبل `en_route`، ويسجّل عند الانتظار، ويرفض المهمة اليدوية)؛ `fn_quote_task_price` لعرض سعر الطلب اليدوي؛ التبنّي §10.3 يُختبر تكاملياً عنده؛ عرض «أُلغي الحجز بعد الاكتمال» |
| 0017 | فاتورة الإلغاء المتأخر من حدث `cancelled` {late, hours_before_window}؛ يملأ `season`/`linen` في `fn_task_price_components` بـ`drop` عند تغيير الإرجاع؛ رسم الانتظار من أحداث §10.2؛ محاذاة بقية ثوابت core؛ إغلاق إعفاء `ops` من الحارس |
| 0018 | يملك صيغة `floor((net×pct+50)/100)` وترحيل `partner_basis_halalas` القائم؛ استثناء `price_basis = 'unpriced'` من الدفعات؛ يضيف أعمدته للدالة بـ`drop` |

## نيّة التغيير لكل قدرة

دلتا قدرة قائمة لا تحمل `## Purpose` (`openspec/WORKFLOW.md`)؛ هذه نيّة هذا التغيير تجاه كل قدرة:

### `turnover-generation`

Make the turnover window and its slack the same number everywhere it is computed: measured in working
minutes after the Friday break, the prayer windows and Ramadan, kept negative when the window is
impossible, and correct as the calendar around a task changes — including the host saying the guest has
left, a booking being moved or cancelled at any stage of the work, and a stay crossing the deep-clean
threshold.

### `billing-and-vat`

Make the base price depend on what is actually being cleaned: a long-stay deep clean is priced at its own
published rate rather than the turnover rate, a rate set cannot be published half-complete, and a task
that reaches verification without a price is held out of the invoice and surfaced to ops instead of being
billed at zero. A unit served by the host's own private partner carries only the kit, and a host can see
the price of a manual request before confirming it.
