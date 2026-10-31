# design — 0008 محرك التوزيع

هنا تعيش الآلية: أسماء الجداول والدوال والأعمدة والأقفال. المواصفات (`specs/`) تصف ما
يُلاحَظ؛ هذا الملف يصف **كيف**، ولماذا لا غيره.

## 0. المبدأ الحاكم

1. **نقطة دخول زمنية واحدة.** كل ما يتقدّم بمرور الوقت (انتهاء مهلة، بدء توزيع، رفع إلى
   بثّ، سحب عرض) تفعله دالة قاعدة بيانات واحدة `fn_dispatch_sweep` يناديها المسار كل دقيقة.
   لا مؤقّت لكل عرض، ولا مشغّل يبدأ التوزيع عند إدراج مهمة.
2. **الأفعال البشرية فورية.** قبول ورفض وإعادة بثّ دوال RPC تُنفَّذ عند الضغط وتتقدّم
   بالتوزيع في معاملتها نفسها؛ لا تنتظر الفحص.
3. **نسخة واحدة من قاعدة التنبؤ — في TypeScript.** SQL يخزّن حالة الخطر ولا يقرّرها.
4. **القاعدة هي الحَكَم في السباق**، لا التطبيق: قفل صفّ مرتَّب + قيد فريد احتياطي.
5. **كل كتابة على `turnover_tasks` تحمل تصريح الصفّ** `fn_grant_row_write` في السطر الملاصق
   لـ`UPDATE` (⟨fnw-01⟩). لا `set_config('app.fn_write', …)` في أي جسم دالة.

## 1. القرارات الرئيسية

| القرار | البديل المرفوض | لماذا |
|---|---|---|
| الفحص الدوري هو المُبتدئ الوحيد لتوزيع مهمة `scheduled` | مشغّل `AFTER INSERT` على `turnover_tasks` يعرض فوراً | (أ) خطأ في التوزيع يُفشل معاملة المزامنة فتضيع المهمة نفسها؛ (ب) 18 ملف pgTAP تُدرج مهاماً `scheduled` مباشرةً وتتوقع بقاءها كذلك؛ (ج) زمن الانتظار ≤ 60 ثانية مقابل مهلة عرض بعشرات الدقائق — لا يُلحظ |
| حالة التوزيع في جدول جانبي `task_dispatch_state` | أعمدة جديدة على `turnover_tasks` | أعمدة `turnover_tasks` تحرسها مشغّلات 010 وتمرّ عبر `partner_visible_tasks`؛ أي عمود جديد قد يتسرّب للشريك أو يكسر الحارس. الجدول الجانبي يُقرأ بسياسته هو |
| `turnover_tasks.partner_id` يبقى `NULL` ما دامت `offered` ويُملأ عند القبول أو الإسناد التلقائي | الإبقاء على سلوك `fn_offer_task` الحالي (يضعه عند العرض) | في البثّ شريكان: العمود يتّسع لواحد، فيرى الأول المهمة والثاني لا. المعنى الصحيح: «الشريك المُنفِّذ». رؤية صاحب العرض تأتي من دالة إسقاط يملكها 0012 (§7)، لا من توسيع سياسة |
| الصراع على القبول: قفل `FOR UPDATE` على المهمة أولاً + فهرس فريد احتياطي | `UPDATE … WHERE response='pending'` ومقارنة عدد الصفوف وحده | الطريقتان متكاملتان: القفل يعطي رسالة سبب دقيقة، والفهرس يضمن حتى لو خرق كود مستقبلي ترتيب الأقفال |
| السعة تُفحص عند العرض (استشارياً) وتُحجز عند القبول (قطعياً) | الحجز عند العرض | الحجز عند العرض يحبس شريحة بعرض قد يُرفض، وفي البثّ يحبسها مرتين. الثمن: رفض نادر عند القبول (`slice_full`) يُعالَج كرفض |
| التنبؤ لا يغيّر الحالة إلى `escalated` | تصعيد آلي من SLA كما في جدول `02-task-lifecycle.md` | التقدير ثابت بالحيّ ⇒ إيجابيات كاذبة. سحب المهمة تلقائياً من عامل قد يكون على الطريق فعلاً أسوأ من تنبيه. الحالة تتغير بفعل بشري فقط (إعادة البثّ أو `ops`). **انحراف مقصود عن الوثيقة — يُحدَّث الجدول هناك** |
| إعادة البثّ = انتقال مباشر `accepted → offered` | المرور عبر `escalated` | `escalated` يطلق إشعارات المضيف والعمليات في `fn_task_status_notify` وهي ضجيج هنا |
| بوابة وسيلة الدفع تقع في `fn_dispatch_begin` وتُنتج حالة **انتظار** لا تصعيداً (D-6) | تصعيد المهمة إلى `escalated` | المضيف الجديد بلا بطاقة ليس عطلاً تشغيلياً؛ التصعيد يُغرق `ops` بما يحلّه المضيف بنفسه. المهمة تبقى `scheduled` بسبب ظاهر |
| لا جولة ثانية تلقائية قبل التصعيد | إعادة العرض على الأساسي بعد الاحتياطي | كل جولة تستهلك من هامش المهمة (H7). بعد الجولة الواحدة يقرّر إنسان |

## 2. المخطط

### 2.1 `task_dispatch_state` (جديد — ملف Drizzle `schema/dispatch.ts`)

| العمود | النوع | المعنى |
|---|---|---|
| `task_id` | uuid PK → `turnover_tasks` | |
| `primary_partner_id`, `backup_partner_id` | uuid | **لقطة لحظة البدء** (يغطي متطلب «ثبات الشريكين»). الاحتياطي قد يكون `NULL` |
| `mode` | text: `sequential` \| `broadcast` \| `private` | |
| `phase` | text: `awaiting_payment_method` \| `offering` \| `assigned` \| `escalated` | الأولى لا تُنشأ لها عروض والمهمة فيها `scheduled` (D-6) |
| `round` | smallint | يزيد حين يعيد `ops` العرض بعد `escalated` |
| `round_started_at` | timestamptz | تُحسب منه عروض الجولة الحالية |
| `escalation_reason` | text | `both_declined` \| `no_acceptance` \| `capacity_full` \| `no_slack` \| `partner_mismatch` \| `no_worker` \| `dispatch_error` |
| `start_attempts` | smallint | محاولات بدء فاشلة (بعد 5 ⇒ `dispatch_error`) |
| `reserved_partner_id`, `reserved_date`, `reserved_slot` | uuid, date, text | ما حُجز في `partner_slots` بالضبط، ليُحرَّر بالضبط |
| `risk_stage` | text: `none` \| `partner_alerted` \| `ops_alerted` | |
| `risk_episode` | integer | يزيد عند كل نوبة تأخر جديدة |
| `risk_predicted_finish`, `risk_partner_alerted_at`, `risk_ops_alerted_at` | timestamptz | تُقرأ في لوحتَي 0012/0014 |
| `risk_margin_minutes` | integer | ناتج `predictedMarginMinutes` لحظة الحكم؛ اللوحات تعرضه ولا تعيد حسابه (D-15) |
| `risk_inputs` | jsonb | مدخلات حكم TypeScript المخزَّنة للتدقيق (travel, duration, now) |

RLS: **`ops` قراءة فقط** (`SELECT`)، ولا سياسة لأي دور آخر؛ كل كتابة من دوال `SECURITY DEFINER`.
ما يحتاجه الشريك والمضيف من هذه الحالة (علم الخطر، سبب الانتظار) يصلهما عبر دوال إسقاط
`SECURITY DEFINER` يملكها 0012 و0016، لا بقراءة مباشرة.

### 2.2 `dispatch_travel_estimates` و`dispatch_heartbeat` (جديدان)

- `dispatch_travel_estimates(district text PK, minutes smallint check 1..180)` — يعبّئها
  `ops`. لا صفّ افتراضي في الجدول: الافتراضي (30 دقيقة) ثابت واحد في
  `packages/core/src/dispatch/travel.ts` فلا نسخة ثانية.
- `dispatch_heartbeat(id smallint PK check (id = 1), last_sweep_at, last_counts jsonb)` —
  تكتبه `fn_dispatch_sweep` في آخرها. يغذّي `fn_dispatch_health`.

### 2.3 `task_offers` (تعديل)

- `offer_response` تُضاف إليه قيمتان: **`superseded`** (قُبلت من شريك آخر) و**`withdrawn`**
  (سُحب لأن المهمة أُلغيت). `ALTER TYPE … ADD VALUE` ثم تُحدَّث `offerResponseEnum` في
  Drizzle؛ الحارس القائم أن `index.test.ts` يقارن تعداد Drizzle بالقاعدة.
- عمود `decline_reason text` (رموز ثابتة: `busy` `too_far` `no_staff` `capacity` `other`) —
  بلا نص حر.
- **فهرسان فريدان** (بنية القيد لا الاسم — درس `task-01`):
  - `task_offers_one_pending_per_partner_uq` على `(task_id, partner_id) WHERE response='pending'`
    — يحوّل الفهرس غير الفريد القائم `task_offers_task_partner_pending_idx` إلى فريد.
  - `task_offers_one_accepted_per_task_uq` على `(task_id) WHERE response='accepted'` — الضمانة
    الأخيرة بأن قبولين لا يجتمعان.

## 3. الدوال (ملف جديد `packages/db/sql/036_functions_dispatch.sql`)

كلها `SECURITY DEFINER` و`set search_path = public, pg_temp` (⟨rev-06⟩؛ يُرفع العدد في
`031_function_hardening.sql`). **الداخلية** يُسحب عنها `EXECUTE` من `public` ومن `foumn_app`
فلا تُنادى إلا من دوال أخرى مملوكة للمالك. **العامة** تفحص الدور بنفسها
(`fn_require_role`).

| الدالة | الدور | الوظيفة | ملاحظة |
|---|---|---|---|
| `fn_dispatch_sweep(p_now, p_batch=100)` | ops | الخطوات §5 وتعيد jsonb بالعدّادات | قفل استشاري + `SKIP LOCKED` |
| `fn_offer_task(task, partner, mode, ttl)` | ops | إعادة عرض يدوية (من `scheduled`/`escalated`) — **التوقيع نفسه** فلا يتأثر `seed.ts` | تفوّض إلى `fn_dispatch_create_offer`؛ لا تضع `partner_id` على المهمة |
| `fn_accept_offer(offer)` | partner_admin, ops | §4 — **تُنقل من `020` إلى `036`** (تُحذف من 020 مع سطر منحها) و**يتغيّر نوع الإرجاع إلى jsonb**: `drop function if exists fn_accept_offer(uuid)` ثم `create` ومنحها في `036` نفسه | `outcome`: `accepted` \| `already_accepted` \| `slice_full` |
| `fn_decline_offer(offer, reason)` | partner_admin (عرضه)، ops | `pending → declined` ثم `fn_dispatch_advance` في المعاملة نفسها | جديدة |
| `fn_rebroadcast_task(task, reason)` | partner_admin (مهمته)، ops | `accepted → offered` للشريك الآخر من اللقطة؛ تحرّر الحجز وتفرّغ الشريك والعامل | جديدة؛ ترفض خارج `accepted` |
| `fn_assign_worker` | — | **ليست لهذا التغيير** (ملك 0012: فحص `active` و`worker_assigned`). 0008 لا يضيف إليها إشعاراً؛ يُصلح فيها فقط مقارنة `NULL` (§3-ب) | |
| `fn_dispatch_prediction_candidates(p_now, p_limit=200)` | ops | مهام `accepted` نافذتها خلال 24 ساعة، أو ذات `risk_stage<>'none'`؛ وتعيد المدخلات كلها (§6) | `FOR UPDATE SKIP LOCKED` غير لازم؛ قراءة فقط |
| `fn_dispatch_flag_risk(task, stage, predicted_finish, inputs)` | ops | يتحقق تحت قفل المهمة من أنها ما زالت `accepted` بلا حدث `en_route` وأن المرحلة هي التالية المسموحة؛ وإلا يردّ `stale` بلا أثر | يُدرج الإشعار |
| `fn_dispatch_clear_risk(task)` | ops | `risk_stage → none` + حدث `risk_cleared` | |
| `fn_dispatch_health()` | ops | `overdue_offers`، `oldest_overdue_seconds`، `stuck_scheduled`، `errors_last_hour`، `last_sweep_at` | يغذّي لوحة 0014 |
| `fn_dispatch_begin(task)` | داخلية | قرار البدء §5-أ؛ **يستدعيها 0014 و0017 ولا يعيدان كتابتها** | |
| `fn_dispatch_advance(task, cause)` | داخلية | يختار التالي أو يصعّد، ويحدّد السبب | |
| `fn_dispatch_create_offer(task, partner, mode, ttl, actor)` | داخلية | **الدالة الوحيدة التي تُدرج في `task_offers`** (مع `fn_offer_task` التي تفوّض إليها) | |
| `fn_dispatch_escalate(task, reason)` | داخلية | `→ escalated` + إشعار `ops` بالسبب | `fn_escalate_task` اليدوية لا تُشعر `ops` (هو الفاعل) |
| `fn_dispatch_assign_private(task)` | داخلية | `scheduled → accepted` بلا عرض، وتعيين عامل الشريك الخاص الوحيد النشط (D-8)، وإشعاره | حدث `auto_assigned`؛ بلا عامل نشط ⇒ تصعيد `no_worker` |
| `fn_dispatch_payment_gate(property)` | داخلية | تعيد `true` إن جاز بدء التوزيع. **جسمها في هذا التغيير `true` ثابت**، ويستبدله 0017 بـ`create or replace` بفحص وسيلة الدفع | نقطة الاختناق الوحيدة للبوابة (D-6) |
| `fn_dispatch_release_hold(task, reason)` | ops | إعفاء مسجَّل من بوابة الدفع ثم بدء التوزيع؛ حدث `payment_gate_waived` | تستدعيها لوحة 0014 |
| `fn_dispatch_assign_direct(task, partner, ack_capacity, reason)` | ops | تعيين مباشر من `scheduled`/`escalated` بإقرار تجاوز السعة؛ يحجز إن وُجد صفّ ويسجّل الإقرار | معاملات تجاوز العمليات في واجهة 0008؛ الواجهة بيد 0014 |
| `fn_dispatch_reserve_slice(partner, task)` / `fn_dispatch_release_slice(task)` | داخلية | §4-ج | |
| `fn_dispatch_slice_label(ts)`، `fn_dispatch_offer_ttl_minutes(slack)`، `fn_dispatch_broadcast_threshold_minutes()` | نقية | النسخة SQL من سياسة TypeScript — محروسة §9 | `immutable` |

**أنواع الأحداث في `task_events`** (نص حر بحكم التصميم القائم): `dispatch_started`،
`offered`، `offer_declined`، `offer_expired`، `offer_superseded`، `offer_withdrawn`،
`dispatch_skipped_capacity`، `auto_assigned`، `accepted`، `rebroadcast`، `escalated`
(`meta.reason`)، `risk_flagged` (`meta.stage`)، `risk_cleared`، `dispatch_start_failed`.
الفاعل `current_app_user()`؛ في الفحص الدوري `cron:dispatch-sla`.

### 3-ب إصلاح مقارنات `NULL` (يسبق أي تفريغ لـ`partner_id`)

`fn_cancel_task` و`fn_assign_worker` تقارنان `v_task.partner_id <> current_app_org()`؛ حين يصير
`partner_id` فارغاً أثناء `offered` تصير النتيجة `NULL` فيمرّ الفحص **مفتوحاً** فيلغي أي شريك
مهمة لا يملكها. الإصلاح `is distinct from` (⟨rev-05⟩) مع رفض صريح لـ`NULL`، ويُنفَّذ ويُختبَر
**قبل** أي تغيير يُفرِّغ العمود. وعلى 030 و`fn_create_manual_task` أن يكتبا `partner_id` فارغاً
عند الإدراج (يصير الشريك المنفِّذ فقط عند القبول). هذان من ملكية 0007/الحارس؛ يُنسَّق التسلسل
(§13).

### مشغّلان

- `trg_task_offers_notify` — `AFTER INSERT ON task_offers`: يدرج إشعار «عرض جديد». **عند
  نقطة الاختناق** (القاعدة 20): أي مسار يُدرج عرضاً (توزيع، `ops`، بذر) يُنتج إشعاره.
- `trg_turnover_tasks_cancel_offers` — `AFTER UPDATE OF status ON turnover_tasks` حين
  `new.status='cancelled'`: العروض المعلّقة → `withdrawn`، إشعار `task_cancelled` لكل
  صاحب عرض معلّق، وتحرير الحجز. يغطي `fn_cancel_task` ومسار المزامنة (0006) معاً.

## 4. قبول العرض والسباق

### 4-أ ترتيب الأقفال (ثابت في كل الدوال)

`المهمة ← العروض (بترتيب id) ← صفوف partner_slots (بترتيب date, slot)`.

الكود القائم يقفل العرض ثم المهمة، والفحص الدوري سيقفل المهمة ثم عروضها؛ الترتيبان
معاً = احتمال جمود (deadlock). لذلك يُعاد ترتيب `fn_accept_offer`: قراءة `task_id` من العرض
بلا قفل، `fn_lock_task`، ثم `select … from task_offers … for update`.

### 4-ب خوارزمية `fn_accept_offer`

1. الدور `partner_admin` أو `ops`؛ ملكية العرض لـ`partner_admin` (⟨rev-05⟩: `is distinct from`)؛ وبعد هبوط 0014: شريك `active = false` ⇒ `raise` بـ`DETAIL=partner_inactive`.
2. اقفل المهمة ثم العرض. أعد قراءة `response` بعد القفل.
3. حسب `response`:
   - `accepted` لنفس الشريك ⇒ **نجاح عاجز (idempotent)** `already_accepted` — نقرتان على شبكة
     ضعيفة لا تُنتجان خطأ.
   - `superseded` `expired` `withdrawn` `declined` ⇒ `raise` (errcode `22023`) و`DETAIL` = الرمز.
   - `pending` ⇒ تابع.
4. المهمة ليست `offered` ⇒ `raise` بـ`DETAIL=withdrawn` إن كانت `cancelled`، وإلا `superseded`.
5. `expires_at <= p_now` ⇒ `raise` بـ`DETAIL=expired` (حدّ شامل: عند لحظة الانتهاء نفسها
   يُرفض). لا ننتظر الفحص.
6. **السعة** `fn_dispatch_reserve_slice`: شرائح النافذة بالترتيب؛ أبكر شريحة بسعة حرّة تُقفل
   وتُزاد. شريحة بلا صفّ = غير محدودة (لا زيادة)؛ صفّ بسعة 0 = مغلقة. لا شريحة متاحة ⇒
   **يُنفَّذ الرفض داخل الدالة** (`response='declined'`, `decline_reason='capacity'`
   + `fn_dispatch_advance`) **وتُعيد** `slice_full` بلا `raise` — لأن `raise` يُلغي المعاملة
   وكان سيُضيّع الرفض.
7. نجاح: العرض `accepted`؛ باقي عروض المهمة المعلّقة `superseded` (بدل `expired` القائمة
   اليوم)؛ تصريح الصف ثم `UPDATE` الحالة والشريك؛ أحداث `accepted` + `offer_superseded`.

**قاعدة الإرجاع/الرفع:** رفض لا يحتاج حفظ شيء ⇒ `raise` (يُلغى كل شيء، وهذا المطلوب).
رفض يجب أن يُحفظ أثره ⇒ إرجاع قيمة. موثّقة في رأس `036`.

### 4-ج السعة بالشريحة

- الشبكة (افتراض A2): ست شرائح بطول 4 ساعات من منتصف الليل بتوقيت الرياض، تسمية
  `"HH:MM-HH:MM"` (الأخيرة `20:00-24:00`)؛ تطابق نمط مثال المواصفة `12:00-16:00`. `slot` في
  `partner_slots` نص حر، فصفّ لا تطابق تسميته الشبكة لا يُعتدّ به (= غير مضبوط).
- شرائح المهمة = كل شريحة تقع فيها لحظة بدء ممكنة في `[max(window_start, now),
  window_end − duration]` (المدة = `fn_execution_minutes(unit_type, kind)`).
- فحص العرض استشاري (لا قفل). الحجز عند القبول بـ`FOR UPDATE` على الصفّ؛ التحرير عند
  `cancelled` وإعادة البثّ و`fn_escalate_task` من مهمة `accepted` (يُعدَّل `020`) باستعمال
  `reserved_*` في `task_dispatch_state`.
- **الشريك الخاص** يُسنَد دون فحص سعة ويُحجز له إن وُجد صفّ (افتراض A3).
- `booked_count` يكتبه `SECURITY DEFINER` وحده. سياسة `partner_slots_partner_all` تتيح للشريك
  `UPDATE` فيستطيع تصفير الحجز، فتُتبَّع **بنمط 011 §6**: `revoke update on partner_slots from
  foumn_app` ثم `grant update (capacity) on partner_slots to foumn_app` (ولا يُمنح `date`/`slot`).
  الملكية: 0008 يكتب الجملتين ويراجعهما الحارس.

### 4-د pgTAP للسباق — حدّه ومكمّله

pgTAP جلسة واحدة ولا يستطيع فتح اتصالين متزامنين. لذا:

- **pgTAP (`082_dispatch_accept_race.sql`):** القبول المتتابع من شريكين على عرض مبثوث ينتهي
  بقابل واحد وبـ`superseded` للثاني؛ محاولة إدراج قبول ثانٍ مباشرةً (بـ`ops`) تفشل
  `23505` من الفهرس الفريد؛ إعادة ضغط الفائز ترجع `already_accepted` بلا حدث ثانٍ؛ ترتيب
  الأقفال مُثبَّت بفحص نصّ الدالة (`prosrc`) أن `fn_lock_task` تسبق `for update` على
  `task_offers` (حارس نصّي — يفشل إن عُكس الترتيب).
- **اختبار تكامل حقيقي** `packages/db/tests/integration/dispatch-race.test.ts`: اتصالان
  منفصلان بدور `foumn_app`، `Promise.all` لقبولين، 25 تكراراً، المطلوب: في كل تكرار قبول
  واحد بالضبط. يعمل في CI (خدمة Postgres نفسها)، و**يفشل** إن غابت البيئة والمتغيّر
  `CI=true` — لا تخطٍّ صامت (القاعدة 19).

## 5. الفحص الدوري `fn_dispatch_sweep`

```
if not pg_try_advisory_xact_lock(hashtext('foumn.dispatch.sweep')) -> {"skipped": true}
أ. سحب:     عروض معلّقة على مهمة status <> 'offered' ........... -> withdrawn   (حزام فوق المشغّل)
ب. بدء:     مهام scheduled بلا صفّ state أو بـphase=awaiting_payment_method، الأقدم نافذةً أولاً،
            FOR UPDATE SKIP LOCKED، حتى p_batch ................ -> fn_dispatch_begin
ج. انتهاء:  عروض pending بـ expires_at <= p_now ................. -> expired -> fn_dispatch_advance
د. ترقية:   مهمة offered/sequential، slack < 1440، عرض معلّق واحد،
            احتياطي مؤهَّل لم يُعرض عليه ........................ -> عرض بثّ للاحتياطي + mode=broadcast للأول
هـ. نبض:    dispatch_heartbeat
```

كل مهمة في كتلة `BEGIN … EXCEPTION` فرعية: فشل مهمة لا يُسقط الفحص. الخطأ يُسجَّل حدث
`dispatch_start_failed`/`dispatch_error` ويزيد `start_attempts`؛ بعد 5 يصعَّد `dispatch_error`.
العدّاد `errors` يظهر في الاستجابة وفي `fn_dispatch_health`.

### 5-أ `fn_dispatch_begin` (شجرة القرار)

1. اقفل المهمة؛ إن لم تكن `scheduled` فانصرف (فحص متأخر عن ردّ يدوي).
2. **البوابة:** `fn_dispatch_payment_gate(property)` تعيد `false` ⇒ اكتب/حدّث الحالة بـ
   `phase='awaiting_payment_method'` وانصرف: المهمة تبقى `scheduled`، لا تصعيد ولا عرض ولا
   إشعار شركاء. يعيد الفحص التالي المحاولة (سبب الانتظار ظاهر عبر 0016/0014).
   `fn_dispatch_release_hold` يتجاوزها بإقرار.
3. اكتب لقطة الشريكين من `properties`.
4. `window_end <= now` أو `fn_dispatch_offer_ttl_minutes(slack) < 1` ⇒ تصعيد `no_slack`.
5. الأساسي `private` ⇒ إن `partner.org_id = property.org_id` أسنِد (`fn_dispatch_assign_private`:
   عامله الوحيد النشط؛ لا عامل ⇒ `no_worker`)، وإلا تصعيد `partner_mismatch`.
6. المؤهَّلون = [الأساسي، الاحتياطي] بعد استبعاد `NULL` والممتلئين (حدث
   `dispatch_skipped_capacity` لكل مستبعَد) والمعطَّلين (`partners.active = false`، بعد 0014).
   لا مؤهَّل ⇒ `capacity_full`.
7. `slack < 1440` ⇒ بثّ لكل المؤهَّلين؛ وإلا تسلسلي للأول.

وانتقال الحالة `scheduled → escalated` (الخطوات 4 و5 و6) غير موجود في `machine.ts` اليوم؛ يُضاف
إلى `transition-vectors.json` (§9).

### 5-ب `fn_dispatch_advance`

يُناديها الفحص (انتهاء) و`fn_decline_offer` (رفض). تنظر إلى عروض **الجولة الحالية**
(`created_at >= round_started_at`): وُجد معلّق ⇒ لا شيء (بثّ). وُجد مؤهَّل لم يُعرض عليه ⇒ عرض
له بـ`ttl = fn_dispatch_offer_ttl_minutes(slack)`. غير ذلك ⇒ تصعيد، والسبب: كل عروض الجولة
`declined` ⇒ `both_declined`؛ وإلا إن استُبعد شريك للسعة ولم يُعرض على أحد ⇒ `capacity_full`؛
وإلا `no_acceptance`.

**السؤال عن «ميزانية الوقت» (H7):** `slack_minutes` خاصية **النافذة** لا الساعة (مدة النافذة −
مدة التنفيذ)، فلا ينقص بمرور الوقت. ولذلك لا يُعاد حساب المهلة عند الاحتياطي من «هامش
متبقٍّ». الحماية من استهلاك الهامش: جولة واحدة فقط قبل أن يقرّر إنسان، والبثّ عند < 24 ساعة.

### 5-ج الفحص لا يعتمد على فتح شاشة

وقت انتهاء العرض ≠ وقت اكتشاف الفحص (حتى 60 ثانية + مدة التشغيل). لذلك القبول يفحص
`expires_at` بنفسه (§4-ب-5). ولأن توقف المسار نفسه كان سيعني عروضاً معلّقة بلا نهاية:
`fn_dispatch_health` + المسار يردّ 5xx عند فشل الدالة (فتظهر `failed` في `net._http_response`
على الأقل) + لوحة 0014 تعرض `overdue_offers` و`last_sweep_at`.

## 6. التنبؤ بالتأخر

```
المسار  ──► fn_dispatch_prediction_candidates(now)      (SQL: يقرأ فقط)
        ──► لكل صفّ: willMissWindowWithCalendar(...)    (TypeScript: نسخة القاعدة الوحيدة)
        ──► fn_dispatch_flag_risk / fn_dispatch_clear_risk  (SQL: يتحقق ويخزّن ويُشعر)
```

- المدخلات من الدالة: `window_end`، `district` (للحيّ)، `expected_duration_minutes =
  fn_execution_minutes(unit_type, kind)` (**المصدر نفسه الذي يُحسب به slack** — لا ثابت جديد)،
  `en_route_at` من `task_events`، و`risk_stage` و`risk_partner_alerted_at`.
- **`prediction.ts` يُمدَّد** (D-15 — المصدر الوحيد، وتصدّره الحزمة): `predictedMarginMinutes(input) =
  workingMinutesBetween(now, windowEnd) − (travel + duration)` (مع `travel = 0` بعد `en_route`)
  و`willMissWindowWithCalendar(input) = predictedMarginMinutes(input) < 0`، فتستثني الجمعة 11:30–13:30 والصلاة كما يفعل slack. اللوحات (0012/0014/0016) تستورد الدالتين ولا تعيد الحساب. `willMissWindow` الخام تبقى
  وتُختبَر كما هي (أساس الحدّ: وصول مطابق للنهاية = لا تأخر).
- التقدير: `dispatch_travel_estimates.minutes` لحيّ الوحدة (`properties.district`)، وإلا
  `DEFAULT_TRAVEL_MINUTES = 30` من `travel.ts` (افتراض A1: تقدير ثابت لوجهة الحيّ؛ لا
  إحداثيات ولا موقع عامل في المخطط. خلف واجهة `TravelEstimator` تُبدَّل بخدمة طرق لاحقاً).
- المراحل في TypeScript: حكم سلبي + `stage=none` ⇒ `flag(partner)`؛ سلبي + `partner_alerted` +
  `now − risk_partner_alerted_at >= RISK_OPS_GRACE_MINUTES (10)` ⇒ `flag(ops)`؛ إيجابي +
  `stage<>none` ⇒ `clear`. الثابت 10 يعيش في `policy.ts` وحده.
- **`fn_dispatch_flag_risk` تعيد التحقق تحت قفل المهمة**: الحالة `accepted`، لا حدث `en_route`،
  المرحلة هي التالية. هذا هو علاج السباق «العامل ضغط في الطريق بين القراءة والكتابة» وعلاج
  تداخل تشغيلين (مرحلة تُسجَّل مرة واحدة لأن الثانية ترى المرحلة الجديدة).
- **كيف يصل التنبؤ إلى اللوحات دون نسخة ثانية:** اللوحتان (0012، 0014) تقرآن `risk_stage` و
  `risk_predicted_finish` المخزَّنين من العرض الذي ننشره — لا تعيدان الحساب. وإن احتاجت لوحة
  حساباً حيّاً بين فحصين فتستورد `willMissWindowWithCalendar` من `@foumn/core` نفسها. لا
  دالة تنبؤ في SQL إطلاقاً (تقويم الصلاة في `sla-calendar.ts` تقريبي وسيُستبدل بمكتبة؛ نسخته
  في plpgsql ستتباعد فوراً).

## 7. رؤية الشريك لعرضه — بلا توسيع سياسات

الشريك صاحب عرض معلّق يجب أن يرى النافذة والحيّ والنوع ونصيبه فقط (متطلب «ما يراه الشريك»).
**لا نوسّع `turnover_tasks_partner_select` ولا `fn_task_partner_share_halalas` ولا سياسات
`task_events`/`task_photos`** (حُذف ما كان مقترحاً هنا: فرع العرض المعلّق وتقييد الجداول
التابعة). السبب: سياسة صفوف تتّسع لتكشف أعمدة وجداول تابعة أكثر مما يلزم (هوية الشريك الآخر
في `meta`، السعر)، بينما دالة إسقاط واحدة تعيد الحقول الأربعة بعينها لا تكشف شيئاً آخر.

- **العقد مع 0012:** `fn_partner_offer_cards()` (ملك 0012، `SECURITY DEFINER` بفحص
  `task_offers.partner_id = current_app_org() and response='pending'`) هي **المسار الوحيد**
  لعروض الشريك؛ تعيد النافذة والحيّ والنوع وموعد انتهاء المهلة ونصيب الشريك بصيغة 0018 (85% من
  الصافي بعد الضريبة، دون الحقيبة). 0008 لا يقرأ هذه الدالة ولا يكتبها.
- **ما يبقى عندي (اختبار سلبي فقط):** pgTAP يثبت أن شريكاً بعرض معلّق **لا** يقرأ
  `turnover_tasks` ولا `task_events` مباشرة (صفر صفوف) — فالمسار الوحيد دالة 0012.
- `011`: لا تعديل من 0008 سوى قيد `partner_slots` (§4-ج).

## 8. الإشعارات (الإدراج فقط)

| الحدث | المستلم | القالب | اللغة | ما يملؤه |
|---|---|---|---|---|
| عرض جديد | `partner:<id>` واتساب | `task_offered` | `ar` | مشغّل `task_offers` |
| إسناد شريك خاص (لعامله الوحيد) | `worker:<id>` واتساب | `task_assigned_private` (جديد) | `workers.lang` | `fn_dispatch_assign_private` |
| تصعيد | `ops` داخل التطبيق | `task_escalated` | `ar` | `fn_dispatch_escalate` (وسبب + ساعات متبقية) |
| تنبّؤ — الشريك | `partner:<id>` واتساب | `task_at_risk` (جديد) | `ar` | `fn_dispatch_flag_risk` |
| تنبّؤ — العمليات | `ops` داخل التطبيق | `task_at_risk` | `ar` | `fn_dispatch_flag_risk` |
| سحب عرض | `partner:<id>` واتساب | `task_cancelled` | `ar` | مشغّل الإلغاء |

- **المحتوى:** معرّفات (`task_id`, `offer_id`)، نافذة، حيّ، موعد انتهاء المهلة بصيغة UTC
  ISO؛ تنسيق الرياض يتم عند الإرسال (0013). لا اسم ضيف ولا رقمه (الثابت 5).
- **`payload.subject`** لكل إشعار: `offer:<offer_id>`، `escalation:<task_id>:<round>`،
  `risk:<task_id>:<episode>:<stage>`. هو «الموضوع» الذي يعتمد عليه تجميع التكرار في 0003؛
  اعتماد العرض كموضوع هو ما يمنع حجب عرض جديد بعد عرض منتهٍ خلال 10 دقائق.
- **`fn_task_status_notify` (في 040):** يُحذف منه `offered` (صار من مشغّل العروض) وفرع `ops`
  عند `escalated` (صار من `fn_dispatch_escalate`، فالتصعيد اليدوي لا يُشعر `ops` نفسه).
  إشعار المضيف عند `escalated` يبقى كما هو — انظر السؤال OQ4.
- **تسجيل القوالب (D-4):** `task_assigned_private` و`task_at_risk` يُسجَّلان في سجل 0013 بوسم
  `notif-emits` في الدالتين المُدرِجتين (`fn_dispatch_assign_private`، `fn_dispatch_flag_risk`)،
  وكذلك المعاد استخدامه (`task_offered` ← مشغّل العروض، `task_escalated` ← `fn_dispatch_escalate`،
  `task_cancelled` ← مشغّل الإلغاء). الاعتماد عند Meta ← 0013؛ و`dispatch/events.ts` مصدر ثوابت
  لا قائمة قوالب موازية.
- **ترتيب `fn_task_status_notify` (040):** 0008 ← 0014 ← 0013؛ مالك القائمة النهائية 0013.

## 9. نسخ الحقيقة المزدوجة وحراسها (القاعدة 21)

| الحقيقة | النسختان | الحارس |
|---|---|---|
| ثوابت السياسة: مهلة `min(30, slack/3)`، عتبة البثّ 1440، حدّ العرض الأدنى 1 دقيقة | `dispatch/policy.ts` ↔ `fn_dispatch_offer_ttl_minutes` و`fn_dispatch_broadcast_threshold_minutes` | **متجهات مشتركة** `packages/core/src/dispatch/parity-vectors.json` (≥ 12 حالة حدّية: 0، 2، 3، 89، 90، 91، 1439، 1440، −30). Vitest يطبّقها على TS؛ مولّد `packages/db/scripts/gen-dispatch-parity.mjs` يكتب `tests/pgtap/081_dispatch_parity.sql` منها؛ CI يعيد التوليد ويفشل عند `git diff` (على نهج `supabase:migrations`) |
| شبكة الشرائح | `capacitySliceOf()` في `policy.ts` ↔ `fn_dispatch_slice_label` | المتجهات نفسها (لحظات ISO ← تسمية، منها 23:59 و00:00 و15:59 و16:00) |
| معرّفات قوالب التوزيع | `dispatch/events.ts` ↔ سلاسل SQL ↔ سجل 0013 | حارس 0013 يفحص أن كل حدث يُدرَج ينتمي للسجل (وسم `notif-emits`)؛ حتى هبوطه: قائمة في المتجهات يتحقق منها pgTAP |
| جدول الانتقالات | `state/machine.ts` ↔ شروط الدوال | **0008 يبدأ `packages/core/src/state/transition-vectors.json`** (الجدول الكامل: من، إلى، الأدوار، `owner`، وحقل اختياري `probe`)؛ كل تغيير لاحق يضيف صفه. Vitest يساوي `TASK_TRANSITIONS` بالمتجهات؛ المولّد نفسه يكتب في `081` تأكيدات pgTAP لصفوف `probe`. صفوف 0008 الجديدة: `scheduled→accepted` (system)، `scheduled→escalated` (system, ops)، `accepted→offered` (partner_admin, ops) |
| مدة التنفيذ | `fn_execution_minutes(unit_type, kind)` (0007) | **مصدر واحد في SQL** يملكه 0007 (يستبدل `fn_expected_execution_minutes`). 0008 يقرؤه في المرشِّحات وحساب الشرائح ولا يضيف ثابتاً |
| قاعدة التنبؤ | TypeScript فقط | لا نسخة SQL (§6) |
| تعداد `offer_response` | Drizzle ↔ نوع القاعدة | `index.test.ts` القائم |

## 10. مسار cron والتداخل

```
POST /api/cron/dispatch-sla      (pg_cron كل دقيقة عبر fn_cron_call، مهلة pg_net 25 ث)
  1. isAuthorizedCronRequest
  2. withOps("cron:dispatch-sla", tx => select fn_dispatch_sweep())      ← معاملة 1
     إن skipped ⇒ يتخطى الخطوة 3 ويردّ skipped:true
  3. withOps(... fn_dispatch_prediction_candidates)                     ← معاملة 2 (قراءة)
     لكل صفّ: حكم TypeScript ثم withOps(... flag|clear)                 ← معاملة لكل مهمة
  4. يردّ { offersExpired, offersReassigned, escalated, predictedLateNotified,
            broadcastUpgraded, withdrawn, started, errors, skipped }
أي استثناء في 2 ⇒ 500 (يظهر فاشلاً في سجل pg_net/pg_cron). فشل مهمة وحدها في 3 ⇒ يُعدّ
في errors ويستمر الباقي.
```

التداخل: القفل الاستشاري يجعل التشغيل الثاني للفحص `skipped`. التنبؤ آمن للتكرار لأن كل
مرحلة تُسجَّل بشرط على المرحلة السابقة تحت قفل المهمة. الدفعات محدودة (100/200) فلا تتجاوز
مهلة 25 ثانية؛ والباقي يؤخذ في الدقيقة التالية ويظهر في `fn_dispatch_health`.

**انحراف عن تعليق المسار القائم:** يقول إن المسار «يُستدعى مرة متزامنة عند إنشاء المهمة». لن
يكون: لا استدعاء متزامن، والبداية بالفحص (§1). يُصحَّح التعليق.

## 11. الافتراضات (قابلة للاستبدال — لا حقائق)

| # | الافتراض | يُستبدل بـ |
|---|---|---|
| A1 | زمن التنقّل ثابت لكل حيّ وجهة، يعبّئه `ops` (Q4: الحيّان والشريكان) | `TravelEstimator` بخدمة طرق |
| A2 | شبكة السعة: شرائح 4 ساعات من منتصف الليل | جدول شرائح قابل للضبط لكل شريك |
| A3 | الشريك الخاص لا يخضع لفحص السعة | فحص سعة اختياري بحسب قرار المضيف |
| A4 | غياب صف سعة = غير محدود (لا نُوقف التجربة بانتظار ضبط يدوي) | غياب = 0 بعد اكتمال لوحة السعة |
| A5 | مهلة تصعيد العمليات 10 دقائق | ثابت في `policy.ts` |
| A6 | يبدأ التوزيع عند أول فحص بعد الإنشاء مهما بعدت النافذة | بدء مؤجَّل إلى `window_start − N يوماً` |
| A7 | رفض الشريك بأسباب بسيطة ثابتة، بلا نص حر | قائمة أسباب من لوحة 0012 |
| A8 | الإشعارات للشريك بالعربية فقط (قرار المنتج) | `partners.lang` لاحقاً |

## 12. البدائل المرفوضة (إضافة إلى جدول §1)

1. **التوزيع بالتقييم** (أعلى شريك متاح): ADR 0004 / H7 — لا تقييمات عند الانطلاق ولا استمرارية
   للمضيف. `partners.score` يبقى ترتيباً ثانوياً غير مستعمل هنا.
2. **المزايدة:** تهبط بالسعر وتُنتج نزاعات (ADR 0004). حتى «أول من يقبل» العام يُلغي معنى
   الشريك الثابت.
3. **Supabase Realtime / WebSocket لدفع العروض:** لم يُتحقق من توفرها على BaaS، ولا تحلّ
   السباق (يحلّه القفل)، وتضيف حالة اتصال تُربك الشبكة الضعيفة. القنوات: واتساب (0013) وإعادة
   جلب اللوحة (0012). إن ثبتت الحاجة تُفتح بتغيير لاحق.
4. **مؤقّت `pg_cron` لكل عرض:** مئات المهام، تنظيف، وانجراف؛ وسيلزم فحص دوري للأمان على أي
   حال فتصير الآليتان بدل واحدة.
5. **مشغّل بدء التوزيع عند الإدراج:** §1.
6. **حجز السعة عند العرض:** §1.
7. **تصعيد آلي بالتنبؤ:** §1.
8. **نسخة SQL من التنبؤ:** §6.
9. **عامل خلفي دائم / Edge Function بمؤقّت:** كرانل Applications بلا أقراص دائمة وبلا ضمان
   بقاء عملية؛ ‏`pg_cron → pg_net → /api/cron/*` هو المسار الموثّق والمُقاس (0003).
10. **جولة ثانية تلقائية:** §1.

## 13. المخاطر والملفات خارج ملكية هذا التغيير

| الملف | التغيير المطلوب | المالك |
|---|---|---|
| `packages/db/sql/010_rls_policies.sql` | سياسات `ops` للقراءة فقط على `task_dispatch_state` و`dispatch_heartbeat`، و`ops` على `dispatch_travel_estimates` — **بلا** توسيع `turnover_tasks_partner_select` | `foumn-rls-guardian` |
| `packages/db/sql/011_column_privileges_and_safe_views.sql` | `revoke update` على `partner_slots` ثم `grant update (capacity)` (نمط §6)؛ لا مسّ لـ`fn_task_partner_share_halalas` (0018) | `foumn-rls-guardian` |
| `packages/db/sql/020_functions_task_transitions.sql` | إعادة كتابة `fn_offer_task`؛ **حذف `fn_accept_offer` وسطر منحها** (تنتقل إلى `036`)؛ تحرير الحجز في `fn_escalate_task`؛ `is distinct from` في `fn_cancel_task` و`fn_assign_worker` (§3-ب) | `foumn-turnover-engineer` + مراجعة الحارس |
| `packages/db/sql/030_triggers_turnover_engine.sql` وجسم `fn_create_manual_task` | كتابة `partner_id` فارغاً عند الإدراج (§3-ب) | 0007 / الحارس — بعد إصلاح `NULL` |
| `035_functions_calendar_sync.sql` | **ملك 0006**؛ ملف 0008 هو `036` | — |
| `packages/db/sql/040_triggers_inventory_and_billing.sql` | تقليص `fn_task_status_notify` (§8) | `foumn-turnover-engineer` |
| `packages/db/tests/pgtap/031_function_hardening.sql` | رفع عدد دوال `SECURITY DEFINER` الجديدة | `foumn-rls-guardian` |
| `packages/db/tests/pgtap/060_fn_write_scope.sql` | تغطية الدوال الجديدة التي تكتب `turnover_tasks` | `foumn-rls-guardian` |
| `.github/workflows/ci.yml` | خطوة إعادة التوليد + `git diff --exit-code` للتكافؤ | **اسأل أولاً** (AGENTS.md) |
| `docs/architecture/02-task-lifecycle.md` | الانتقالان الجديدان؛ تصحيح «تصعيد بالتنبؤ» ليكون تعليماً لا انتقالاً | يُنفَّذ ضمن هذا التغيير |
| `packages/db/src/seed.ts` | لا تغيير متوقع (التوقيعان محفوظان)؛ يُتحقَّق بتشغيله على قاعدة محلية | — |

**مخاطر:**
- *تغيير نوع إرجاع `fn_accept_offer`* يستلزم `drop function` ثم `create` وإعادة `grant`؛ لا
  مستهلك له اليوم غير `seed.ts` الذي يتجاهل الناتج.
- *تغيير دلالة `partner_id` أثناء `offered`* يمسّ كل قارئ لهذا العمود: لوحة الشريك (0012)
  تقرأ عروضه من `task_offers` لا من `turnover_tasks.partner_id`. يُوثَّق في 0012.
- *الإيجابيات الكاذبة للتنبؤ* بسبب التقدير الثابت: لذلك المرحلة الأولى للشريك فقط،
  و`ops` بعد 10 دقائق، ولا تغيير حالة آلي.
- *الاعتماد على تقويم الصلاة التقريبي* (`sla-calendar.ts` TODO(M2)): خطأ دقائق في الصلاة
  يتسرّب إلى الإنذار. يُحل باستبدال المكتبة (خارج النطاق) دون مسّ هذا التصميم.
- *تضاعف دور الإنسان عند التصعيد المبكر* (مهمة بعد 20 يوماً ترفضها شركتان): انظر A6/OQ1.

## 14. أسئلة مفتوحة للمنسّق/المنتج (OQ — لتمييزها عن قرارات الأسبوع صفر Q1–Q7)

| # | السؤال | الافتراض إلى أن يُحسم |
|---|---|---|
| OQ1 | هل نؤجّل بدء التوزيع لمهمة نافذتها بعد أسبوع+؟ | لا — فوراً (A6) |
| OQ2 | هل يُسجَّل `rebroadcast` نقطة سلبية على الشريك؟ | لا — السلوك يُسجَّل في الأحداث فقط |
| OQ3 | غياب صف السعة = غير محدود؟ | نعم (A4) |
| OQ4 | هل يتلقى المضيف واتساب «متعثرة» عندما يكون سبب التصعيد رفض الشريكين قبل النافذة بيوم+؟ | يبقى السلوك القائم (يتلقى) — مزعج على الأرجح؛ يُحسم في 0014/0015 |
| OQ5 | هل يخضع الشريك الخاص للسعة؟ | لا (A3) |
| OQ7 | (محسوم) مدة التنفيذ = `fn_execution_minutes` لدى 0007 | — |
| OQ8 | توجيه `reclean` إلى الشريك المتسبّب؟ | 0016؛ حتى حينها يُوزَّع كأي مهمة |
