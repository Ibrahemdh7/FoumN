# Design — 0014 لوحة العمليات الحيّة

> هذا الملف مكان الأسماء (دوال، جداول، أعمدة، ملفات). `specs/ops-console/spec.md` لا يذكرها.
> الكاتب: Workflow Architect. **لا شيء هنا نُفِّذ** — كل ما يخص الكود وصفٌ لما يجب أن يُبنى.
> **المرجع الملزم للقرارات وجدول الملكية:** `docs/product/05-mvp-change-review.md` (يُحال إليه برقم
> القرار D-n، ولا يُكرَّر نصّه هنا). حيث يخالف هذا الملف ذلك المرجع فالمرجع يغلب.

## 0. ملخص القرارات

| # | القرار | لماذا |
|---|---|---|
| D1 | لوحة SLA تقرأ **حقائق خام + `risk_stage` المخزَّن** من عرض آمن، والترتيب في `@foumn/core/ops` **بـ`predictedMarginMinutes` من 0008** (لا تعريف ثانٍ) | D-15؛ صيغة التنبؤ نسخة واحدة (القاعدة 21) |
| D2 | كل تجاوز = دالة `fn_ops_*` (SECURITY DEFINER) تكتب `audit_log` **من داخلها** عبر نقطة اختناق واحدة `fn_audit_override` | القاعدة 20: الحارس عند الاختناق المشترك |
| D3 | `audit_log` إلحاقي فعلاً: مشغّل UPDATE/DELETE/TRUNCATE + سحب الكتابة + سياسة قراءة فقط | اليوم قابل للتعديل (§1 F2) |
| D4 | قرارات الاعتراض الثلاثة تمرّ من `fn_resolve_dispute` القائمة بعد تعديلها (لا دالة موازية) | دالة واحدة لكل قرار؛ الترتيب 0007 ← 0014 ← 0017 |
| D5 | المهلة غير المحسومة (24 ساعة) **تُعلَّم ولا تُحسم آلياً** | قرار مالي |
| D6 | تعديل السعر بدالة قبل الفاتورة المُصدَرة فقط، ويعيد `partner_basis_halalas` عبر `fn_task_price_components` (0007) | D-2؛ «لا تعديل بأثر رجعي» |
| D7 | إعادة التوزيع عبر واجهة 0008 (`fn_rebroadcast_task` / `fn_offer_task` / تعيين مباشر): **لا `escalated` وسيطة ولا كتابة مباشرة على `task_offers`** | D-7؛ `fn_dispatch_create_offer` الوحيدة المُدرِجة |
| D8 | الحجب: تغليف `fn_booking_decide_block` (0006) — النتيجتان `confirmed` أو `blocked` | D-10 |
| D9 | سلّم الإلغاء ملك 0017: `fn_cancellation_fee` + `cancellationFee()`؛ لا نسخة هنا | D-3 |
| D10 | `partners.active` `smallint` افتراضي `1` للقائم، والجديد يُنشأ `0` | نمط المستودع (`workers.active`) ؛ لا يُوقف شريكاً قائماً |
| D11 | `fn_audit_system_event`: إدراج تدقيق ضيّق للنظام/التطبيق بقائمة سماح لأنواع الأحداث والجداول (تستهلكه 0011) | C6 |
| D12 | الإعفاء من حارس `turnover_tasks` لـ`ops` **مؤقت ويُغلق في 0017**؛ لا تعديل لفحص `060` ④ | D-16 |
| D13 | الواجهة: مكوّنات ملحق 0009 (`DataTable`, `Dialog variant="drawer"`, `Banner`, `StatusPill`, `Money`) ومنسّقات `@foumn/i18n`؛ لا مكوّن موازٍ | V-3, V-5 |
| D14 | تحديث اللوحة بـ`usePolling` (0012) كل 30 ثانية، لا Realtime | القيمة الموحَّدة §2.4 |

## 1. ما هو قائم فعلاً — ما قرأته في الكود وما يخالف الوثائق

| # | الواقع | الدليل | أثره على هذا التغيير |
|---|---|---|---|
| F1 | الشاشات السبع على `dev-data.ts`، وأفعال `decideDispute`/`decideBlock` تُرجع `ok:true` بلا كتابة | `apps/web/src/lib/actions/ops-actions.ts` | تُستبدل؛ حارس G1 |
| F2 | `audit_log_ops_all` سياسة `for all` + دور التطبيق يملك DML على كل الجداول + لا مشغّل منع | `010` ~1021، `011` سطر 157 | `081` يغلق الثلاثة (D3) |
| F3 | `fn_resolve_dispute` تنفّذ الفروع الثلاثة بلا `audit_log` ولا إشعار عمليات ولا علامة «على حساب» | `020` ~471 | تعديلها (D4) |
| F4 | لا مهلة في `fn_resolve_dispute` | نفسه | المهلة للعرض والتنبيه ولا تمنع (D5) |
| F5 | حارس `turnover_tasks` يُعفي `ops` من حماية الحالة والسعر | `010` ~608 | مؤقت، يُغلق في 0017 (D12) |
| F6 | لا `partners.active`؛ حارس `partners` يحمي `score,type,org_id,cr_number` فقط | `partner.ts`، `010` ~262 | D10 + توسيع الحارس |
| F7 | `060` ④: «لا دالة تمنح تصريح كتابة على `partners`/`workers`» | `060_fn_write_scope.sql` | **يبقى صحيحاً**: `fn_ops_*` تعمل بدور `ops` والحارس يمرّها بلا تصريح (الفرع `current_app_role() is distinct from 'partner_admin'`) — اختبار جديد يثبّت غياب `fn_grant_row_write('partners'` من أجسامها |
| F8 | مشغّل الإشعار يُشعر الشريك والمضيف عند `disputed` ولا يُشعر العمليات | `040` `fn_task_status_notify` | إضافة صف `in_app` للعمليات (الترتيب 0008 ← 0014 ← 0013) |
| F9 | `willMissWindow` تُرجع `boolean` | `core/src/dispatch/prediction.ts` | 0008 تمدّدها بـ`predictedMarginMinutes` (D-15)؛ 0014 تستهلك |
| F10 | `fn_reveal_access_code` تسمح لـ`ops` ضمن شروطها، و`foumn_app` بلا امتياز على `access_secret_encrypted` | `021`، `011` | الكونسول لا ينادي الدالة؛ يرى `ops` حدث `access_code_read` فقط |
| F11 | `reclean` الابنة تُنشأ `scheduled` بنافذة `now()…now()+4h` وسعر صفر وشريك الأصل | `020` | تبقى؛ نضيف علامة الشريك المخطئ |
| F12 | الهيكل `max-w-4xl` + شريط تنقل سفلي لكل الأدوار | `(ops)/layout.tsx`، `RoleNav` | قشرة جانبية لـ`ops` ≥1024px |
| F13 | `fn_resolve_active_role` لا تُعيد `partner_admin` (لا جدول ربط) | `022` | الربط في 0010؛ تفعيل الشريك لا يمنحه دخولاً |

## 2. مصدر لوحة SLA — استعلام واحد وتنبؤ بلا نسخة ثانية

### القرار

**عرض آمن** `ops_sla_facts` (`security_invoker = true`، فلتر `current_app_role() = 'ops'` داخله كـ`host_ops_tasks`)
يعيد **حقائق** لا أحكاماً، ويصنّف `@foumn/core/ops` ويرتّب في عملية الخادم.

أعمدة العرض (مهام بحالة `scheduled|offered|accepted|en_route|in_progress|escalated`، أو `completed`
مع `pending_upload`): `task_id, kind, status, window_start, window_end, slack_minutes, pending_upload,`
`unit_label (properties.label), district, partner_id, partner_name, assigned_worker_id, worker_name,`
`worker_partner_name, en_route_at, arrived_at, started_at, completed_at, pending_offer_expires_at,`
`escalated_at, escalation_reason, previous_offer_summary, risk_stage, risk_predicted_finish`.
(`partner_id` فارغ حتى القبول — 0008؛ الشريك المعروض عليه يُحلّ من `task_offers`.) لا أعمدة سعر ولا كود
دخول ولا هاتف عامل (الهاتف في نافذة التفاصيل فقط).

### عروض القراءة للشاشات الأخرى (نفس الاصطلاح: `security_invoker` + فلتر `ops` داخلها)

- **التصعيدات:** صفوف `ops_sla_facts` ذات الحالة `escalated` — لا عرض ثانٍ. المرشحون (شركاء مفعّلون
  `active = 1` يغطّون حيّ الوحدة، درجتهم، سعة الشريحة `capacity − booked_count`) يُستعلمون عند فتح نافذة
  إعادة التوزيع لا لكل صف.
- **الاعتراضات:** `ops_dispute_queue`: `task_id, unit_label, partner_id, partner_name, opened_at` (زمن آخر
  حدث `disputed` — مصدر وحيد، لا عمود مهلة)، `host_reason`، مرجع صورة المضيف (0016)، `billed_halalas` و
  `invoice_status` (الحد الأقصى للخصم وتعطيله)، ومراجع صور قبل/بعد وملخص قائمة التحقق.
- **الحجوبات:** `ops_pending_blocks`: `booking_id, unit_label, source, checkin_date, checkout_date,
  pending_since, host_org_id` مفلترة بـ`PENDING_BLOCK_STALE_HOURS` في الاستعلام.
- **صحة التوزيع:** `fn_dispatch_health()` من 0008 (تغذّي لوحتنا بنصّها) — شريط `Banner` في أعلى لوحة SLA.
- **التدقيق:** استعلام مباشر على `audit_log` (`ops` فقط بالسياسة).

### التصنيف والترتيب (`packages/core/src/ops/sla-board.ts`)

```
classifySlaRow(facts, now, params) -> { state, severity, marginMinutes | null, ageMinutes | null }
rankSlaBoard(rows) -> rows مرتبة
```

- `marginMinutes` من **`predictedMarginMinutes`** المستوردة من `@foumn/core` (0008): هامش بالدقائق
  **العاملة** (`workingMinutesBetween` — يستثني الجمعة والصلاة) بعد زمن الطريق ومدة التنفيذ؛
  `willMissWindowWithCalendar = margin < 0`. **لا تعريف ولا تعديل لـ`prediction.ts` هنا.** ومدخلاتها
  (زمن الطريق، المدة `fn_execution_minutes`) من مصدر 0008/0007 نفسه (A2).
- `risk_stage` المخزَّن (`partner_alerted`/`ops_alerted`) يُعرض وسماً؛ ويرفع الصف إلى `predicted_miss` إن
  كان ≠ `none` حتى لو تأخر حساب الهامش الحيّ.
- الحالة (`state`): `no_acceptance` (`scheduled|offered`) · `no_en_route` (`accepted` بلا `en_route`) ·
  `not_started` (`en_route`، أو `accepted` وقد بدأت النافذة، ولم يُسجَّل `in_progress`) · `pending_upload`؛
  و`escalated` شارة لا حالة خامسة.
- الشدّة تنازلياً: `late` ≻ `escalated` ≻ `predicted_miss` ≻ `stuck_upload` (> `PENDING_UPLOAD_STUCK_MINUTES`) ≻
  `watch` (0 ≤ هامش ≤ `SLA_BOARD_LEAD_MINUTES`) ≻ `upload_ok`. داخل الشدّة: الهامش تصاعدياً (وللرفع العالق
  العمر تنازلياً)، ثم `window_end` ثم `task_id` (ثبات الترتيب).
- الثوابت في `packages/core/src/ops/thresholds.ts`: `SLA_BOARD_LEAD_MINUTES = 180` (A3)،
  `PENDING_UPLOAD_STUCK_MINUTES = 120`، `DISPUTE_DECISION_WINDOW_HOURS = 24`، `DISPUTE_APPROACHING_HOURS = 4`،
  `PENDING_BLOCK_STALE_HOURS = 24`، `OVERRIDE_REASON_MIN_LENGTH = 3`، `PRICE_OVERRIDE_CEILING_HALALAS = 100000`
  (مقبول — Q5)، `DISPATCH_HEALTH_STALE_MINUTES = 5` (A14). كل زمن عبر `time/riyadh.ts`.
- **ألوان الشدّة (V-2):** `predicted_miss`/`watch` بنغمة `needs-attention` عبر `StatusPill`؛ `late`/`escalated`
  بنغمة `failed` (متعثر فعلاً)؛ إجراء التعافي («إعادة توزيع») زر `primary` تركوازي؛ `danger` للهدّام فقط.

### ما رُفض

| البديل | سبب الرفض |
|---|---|
| عرض/دالة SQL تحسب الهامش والترتيب | نسخة ثانية من صيغة التنبؤ؛ 0008 تمنعها صراحة (لا دالة تنبؤ في SQL) |
| إعادة تعريف `predictedMarginMinutes` هنا | D-15: مصدر واحد في 0008 |
| Realtime | RLS على القنوات + توفّر غير مُقاس؛ 30 ثانية تكفي (A9) |

## 3. دوال التجاوز (`packages/db/sql/080_functions_ops_overrides.sql`)

### الاصطلاح المشترك

كل دالة: `security definer set search_path = public, pg_temp` · `revoke execute … from public; grant execute … to foumn_app` ·
أول سطر `fn_require_role(array['ops'])` · ثم `fn_require_override_reason(p_reason)` · قفل الصف · فحص
`p_expected_status` (خطأ `FN409`) · الكتابة · `fn_audit_override(...)` · `fn_append_task_event` حيث ينطبق ·
الإشعار. أي خطأ يُرجع المعاملة كلها — **التدقيق ذرّي مع التجاوز**.

**لا `fn_grant_row_write('partners', …)` في أي `fn_ops_*` (D12):** الحارس يمرّر دور `ops` بلا تصريح؛ ما
تكتبه الدوال على `turnover_tasks` يمرّ بتصريح الصف كالمعتاد حيث يلزم (`fn_grant_row_write('turnover_tasks', id)`).

مساعدان داخليان (لا `execute` لدور التطبيق):

```
fn_require_override_reason(p_reason text) returns text   -- btrim؛ يرفض الفارغ وأقل من 3 محارف: 22023 hint OVERRIDE_REASON_REQUIRED
fn_audit_override(p_table text, p_row_id uuid, p_action text, p_before jsonb, p_after jsonb, p_reason text) returns uuid
                                                         -- المُدرِج الوحيد من مسار ops؛ actor = current_app_user() ويرفض NULL
```

**`fn_audit_system_event` (C6)** — إدراج ضيّق لأحداث النظام/التطبيق التي لا يملك فاعلها دور `ops` (تستهلكه 0011
لرفض الرفع ورفض كشف الكود، لأن الرفض يُرجع المعاملة فلا يستطيع تسجيل نفسه — راجع رأس `021`):

```
fn_audit_system_event(p_event_type text, p_table text, p_row_id uuid, p_detail jsonb default '{}') returns uuid
```
- `EXECUTE` لـ`foumn_app` (تُنادى من مسار التطبيق بمعاملة مستقلة).
- **قائمة سماح** لأنواع الأحداث (`upload_rejected`, `access_code_reveal_denied`) وللجداول
  (`task_photos`, `turnover_tasks`, `properties`) وحجم `p_detail` ≤ 2KB ومفاتيح `p_detail` من قائمة سماح
  (`code`, `reason_code`, `task_id`, `phase`)؛ خارجها `22023`.
- الفاعل من `current_app_user()` فقط (يُرفض NULL)، و`action = 'system.' || p_event_type`، والسبب = نوع الحدث؛
  البادئة `system.` محجوزة فلا تُنتج مدخلة تشبه تجاوز `ops`.
- pgTAP: نوع/جدول/مفتاح خارج القائمة يُرفض · فاعل مزوَّر لا يُقبل · لا يستطيع تزييف `ops.*`.

### الدوال (الأسماء والتواقيع)

| الدالة | التوقيع | مسموح من | الإجراء في `audit_log.action` | الأخطاء (`hint`) |
|---|---|---|---|---|
| `fn_ops_redispatch_task` | `(p_task_id uuid, p_mode text, p_partner_id uuid default null, p_reason text, p_expected_status task_status default null, p_ack_window_elapsed boolean default false, p_ack_capacity_full boolean default false, p_ack_partner_confirmed boolean default false)` ← `p_mode ∈ rebroadcast\|offer_partner\|assign_partner` | `scheduled, offered, accepted, escalated` | `task.redispatch.<mode>` | `REDISPATCH_STATE_INVALID` · `PARTNER_INACTIVE` · `WINDOW_ELAPSED_ACK_REQUIRED` · `CAPACITY_ACK_REQUIRED` · `PARTNER_CONFIRMATION_REQUIRED` · `FN409` |
| `fn_resolve_dispute` (معدّلة) | `(p_task_id uuid, p_decision text, p_reason text, p_credit_halalas integer default 0)` — التوقيع القائم | `disputed` | `dispute.approve` · `.partial_credit` · `.reclean` | `CREDIT_EXCEEDS_BILLED` … + `OVERRIDE_REASON_REQUIRED` |
| `fn_ops_set_task_price` | `(p_task_id uuid, p_new_total_halalas integer, p_reason text, p_expected_status task_status default null)` | قبل الفاتورة المُصدَرة | `task.price_override` | `PRICE_ABOVE_CEILING` · `PRICE_BELOW_COMPONENTS` · `INVOICE_ISSUED` · `FN409` |
| `fn_ops_cancel_task` | `(p_task_id uuid, p_cause text, p_reason text, p_expected_status task_status default null)` ← `host_request\|partner_no_show\|ops_error` | غير النهائية | `task.cancel.<cause>` | الأخطاء القائمة + `FN409` |
| `fn_ops_decide_block` | `(p_booking_id uuid, p_decision text, p_reason text)` ← `confirm_as_stay\|dismiss_as_block` | `block_pending` | `booking.block_confirm` · `booking.block_keep` | `BLOCK_NOT_PENDING` |
| `fn_ops_waive_missing_photos` | `(p_task_id uuid, p_reason text, p_expected_status task_status default null)` | `completed` و`pending_upload = true` | `task.photos_waived` | `NOT_PENDING_UPLOAD` · `FN409` |
| `fn_ops_create_partner` | `(p_type partner_type, p_org_id uuid, p_name text, p_cr_number text, p_districts text[], p_phone text, p_reason text)` — `active = 0` | — | `partner.create` | `PARTNER_PRIVATE_REQUIRES_ORG` |
| `fn_ops_update_partner` | `(p_partner_id uuid, p_name text, p_cr_number text, p_districts text[], p_phone text, p_reason text)` | — | `partner.update` | — |
| `fn_ops_set_partner_active` | `(p_partner_id uuid, p_active smallint, p_reason text)` | — | `partner.activate` · `partner.deactivate` | `PARTNER_CR_REQUIRED` |
| `fn_ops_set_partner_slot_capacity` | `(p_partner_id uuid, p_date date, p_slot text, p_capacity integer, p_reason text)` upsert | — | `partner.capacity` | `CAPACITY_BELOW_BOOKED` · `SLOT_INVALID` |
| `fn_ops_set_partner_score` | `(p_partner_id uuid, p_new_score numeric, p_reason text)` | — | `partner.score` | `SCORE_OUT_OF_RANGE` |

0018 توسّع توقيع `fn_ops_update_partner` بـ`p_provider_account_ref` (`drop` ثم `create`) حين تضيف العمود — لا نضيفه الآن.

### تفاصيل الدوال غير البديهية

**`fn_ops_redispatch_task` (D7)** — غلاف رقيق فوق واجهة 0008، لا منطق بث/عرض هنا:
1. قفل المهمة، `p_expected_status`، الحالة المسموحة.
2. `rebroadcast`: إن كانت `accepted` ⇒ `fn_rebroadcast_task(task, reason)` (تسحبها فوراً `accepted → offered` للشريك الآخر من اللقطة وتحرّر الحجز والعامل — **لا `fn_escalate_task`**)؛ وإن كانت `scheduled|escalated` ⇒ `fn_offer_task` ببثّ الأساسي والاحتياطي؛ وإن كانت `offered` ⇒ تُغلق عروضها المعلّقة ثم يُعاد العرض.
3. `offer_partner`: `fn_offer_task(task, partner, …)`؛ الشريك `active = 1` وإلا `PARTNER_INACTIVE`؛ شريحة ممتلئة ⇒ `p_ack_capacity_full`.
4. `assign_partner`: تعيين مباشر عبر معامل تجاوز العمليات في واجهة 0008 (قبول فوري) ويشترط `p_ack_partner_confirmed`.
5. `window_end <= now()` ⇒ `p_ack_window_elapsed`، والمهلة من أرضية 0008 (A4: 15 دقيقة).
6. كل إدراج في `task_offers` يتم **داخل 0008 حصراً** (`fn_dispatch_create_offer`). ولأن 0008 لا تعرض اليوم معاملاً لشريك محدد/تجاوز السعة/التعيين المباشر على `fn_rebroadcast_task`، فهذه **إضافات مطلوبة من 0008** (مهمة جاهزية §1 في `tasks.md`؛ جدول الملكية: «معاملات تجاوز العمليات تُضاف إلى واجهة 0008»).
7. `audit_log.before = {status, partner_id, assigned_worker_id}`، `after` = الجديد + `{mode, acks, capacity_override}`.

**`fn_resolve_dispute` (تعديل `020`، الترتيب 0007 ← 0014 ← 0017)** — يُضاف فقط، والمنطق المالي لا يتغيّر:
- `fn_require_override_reason`؛ `fn_audit_override('turnover_tasks', task, 'dispute.<decision>', before, after, reason)` حيث `after` = `{decision, credit_halalas, invoice_id, child_task_id, at_fault_partner_id, opened_at, decided_after_minutes, overdue}`.
- `overdue` = `now() > opened_at + fn_dispute_decision_window()` و`opened_at` من آخر حدث `disputed`؛ **لا يمنع القرار** (D5).
- فرع `reclean`: `at_fault_partner_id = v_task.partner_id` في حدثي الأب والابن (أو القيمة التي تضعها 0007 في `partner_fault` — يتّسق معها).
- إشعاران: للشريك (القرار+**السبب**) وللمضيف (القرار + المبلغ، بلا السبب).
- اختبار `partial_credit` **يتبع صيغة 0017**: مجموع الفاتورة = مجموع بنودها وتسوياتها (لا اشتقاق ثانٍ هنا).

**`fn_ops_set_task_price` (D6)**: يقرأ المكوّنات من `fn_task_price_components` (0007)، `base' = new_total − (kit + urgent + season + linen + waiting)` (≥ 0 وإلا `PRICE_BELOW_COMPONENTS`)؛ يحدّث `price_base_halalas` و`price_total_halalas` بتصريح صف واحد؛ ويُعيد كتابة `partner_basis_halalas = base' + urgent + season` عبر الدالة نفسها (D-2: كل دالة تغيّر `price_base` تعيد كتابته). سطر المسوّدة: `fn_rederive_invoice_totals` القائمة؛ فاتورة غير `draft` ⇒ `INVOICE_ISSUED`. نصيب الشريك (85% من الصافي) يُحسب عند التسوية في 0018 بصيغتها الوحيدة — لا يُخزَّن هنا.

**`fn_ops_cancel_task` (D9)**: غلاف فوق `fn_cancel_task` (0017 تحسب الرسم وتُدرج `task_extra_charges(cancellation_fee)` بالسلّم نفسه). `host_request` ⇒ السلّم كما تحسبه `fn_cancellation_fee`؛ `partner_no_show` ⇒ `fn_apply_no_show_guarantee` (0017: لا رسم على المضيف + رصيد الضمان)؛ `ops_error` ⇒ إلغاء بإعفاء الرسم (معامل إعفاء تضيفه 0017 — مطلوب في §1). الحدث يحمل `{cause, fee_halalas, hours_before}` كما تكتبها 0017. معاينة الواجهة: `cancellationFee()` من `core/pricing/cancellation.ts` (0017) — لا نسخة هنا؛ حارس 0017 للمتجهات هو الحارس.

**`fn_ops_decide_block` (D8)**: يغلّف `fn_booking_decide_block(booking, 'confirm_as_stay'|'dismiss_as_block')` (0006) ويضيف السبب والتدقيق وإشعار المضيف. `confirm_as_stay` ⇒ `confirmed` فيولّد مشغّل 0007 المهمة؛ `dismiss_as_block` ⇒ **`blocked`** (لا `cancelled`، لا مهمة).

**`fn_ops_waive_missing_photos` (D-11)**: تقفل المهمة؛ تشترط `completed` و`pending_upload`؛ `fn_grant_row_write('turnover_tasks', id)` ثم `pending_upload = false`؛ حدث `photos_waived` بعدد الصور الناقصة (من `task_photos` مقابل قائمة التحقق)؛ **لا تعتمد ولا تفوتر** — الاعتماد التلقائي يتولاه 0016 بعد الإعفاء.

**`fn_ops_set_partner_*`**: بلا `fn_grant_row_write('partners')`. `fn_ops_set_partner_active` ينقل `0/1`؛ `fn_ops_create_partner` يُدرج `active = 0`. `partners.active` عمود `smallint not null default 1` فيبقى كل شريك قائم مفعَّلاً؛ وحارس 010 يُوسَّع ليحمي `active` من `partner_admin` (تعديل الشريك لنفسه). 0008 و0015 يفلتران بـ`active = 1`، و`fn_accept_offer` يفحصه.

### رموز الأخطاء → تجربة

| SQLSTATE | hint | يُعرض |
|---|---|---|
| 22023 | `OVERRIDE_REASON_REQUIRED` | حقل السبب أحمر + «اكتب سبباً (3 أحرف على الأقل)» |
| 22023 | `REDISPATCH_STATE_INVALID` / غيرها | «حالة المهمة الآن X — لا يُسمح بهذا الإجراء» + تحديث |
| FN409 | `TASK_STATE_STALE` | «تغيّرت المهمة منذ فتحتها (الآن X)» + تحديث الصف |
| 42501 | — | «غير مسموح» |
| P0002 | — | «العنصر لم يعد موجوداً» |
| غير ذلك | — | خطأ عام + إعادة محاولة (لا نجاح صامت) |

## 4. `audit_log`: الإلحاق فقط عند نقطة الاختناق (`081`)

1. **مشغّل** `fn_forbid_audit_log_mutation` على `BEFORE UPDATE OR DELETE` (صفّي) و`BEFORE TRUNCATE` (جملة) يرفع `42501`، كـ`fn_forbid_task_events_mutation`.
2. **سياسة**: تُستبدل `audit_log_ops_all` بسياسة `for select` لـ`ops` وحدها؛ لا سياسة `insert` لأي دور ⇒ الإدراج الوحيد من دوال المالك SECURITY DEFINER.
3. **صلاحيات** (`011`): `revoke insert, update, delete, truncate on audit_log from foumn_app` **بعد** الحلقة العامة (سطر 157).
4. **قيد**: `check (btrim(reason) <> '')` `NOT VALID` ثم `VALIDATE`؛ عمود `action text` (فارغ للمُدرجين القدامى).

**سياسة `audit_log` — بنود H5 (سبب + إثبات بقاء الحالات):** (أ) تعليق `comment on policy` يذكر **السبب** (لماذا قراءة فقط، ومن يُدرج وكيف)؛ (ب) pgTAP `090` يثبت **بقاء كل حالة مشروعة** بعد التقييد: `ops` يقرأ الصفوف الأقدم، كشف الكود في `021` يظل يكتب، إدراجات دوال `fn_ops_*` و`fn_audit_system_event` تنجح، ومحاكاة إدراج `040` (دور المالك) ينجح؛ و(ج) إثبات الحالات السلبية (تعديل/حذف/إفراغ/إدراج مباشر ⇒ رفض) بدور `foumn_app`. (ملاحظة تفسير: وثيقة المراجعة تحيل إلى «بنود H5» دون تعريفها؛ فسّرتها بهذين الشرطين وأُبلغ المنسّق.)

**حدّ معروف:** مالك المخطط يملك تعطيل المشغّل (نفس حدّ `task_events`)؛ يُقبل لأن حارس الإقلاع يمنع اتصال المالك في مسار الطلبات، و`provision:verify` يفحص وجود المشغّل مفعّلاً (بكود خروج — القاعدة 19).

**الاستعلام:** مؤشرات `(table,row_id)` و`actor_id` و`at` قائمة، ويُضاف `(action, at)`؛ keyset على `(at desc, id desc)`؛ المدى الزمني بحدود يوم الرياض.

## 5. تدفق القرارات الثلاثة ومن يُشعَر

```
host_owner يفتح اعتراضاً (0016) ──► fn_dispute_task: status = disputed
     │ حدث 'disputed' (opened_at) ─► مشغّل الإشعار: الشريك + المضيف (قائم) + ops in_app (جديد)
     ▼
ops تفتح البطاقة: صور قبل/بعد ← قائمة التحقق ← ملاءات/حقيبة ← ملاحظات ← سبب المضيف
     │ المؤقت: opened_at + 24h → approaching (≥20h) → overdue (>24h) [لا حسم آلي]
     ▼
القرار + السبب (+ مبلغ بالهللة للخصم) ──► fn_resolve_dispute (ذرّي)
```

| القرار | الأثر | يُشعَر | بعده |
|---|---|---|---|
| `approve` | `disputed → verified`؛ مشغّل `040` ينشئ سطر الفاتورة؛ تستأنف الفوترة بلا خطوة | الشريك (القرار+السبب)، المضيف (القرار) | 0016 تطلب تقييم المهمة |
| `partial_credit` (> 0 ≤ المفوتر) | تسوية سالبة بتسلسلها؛ مسوّدة تُعاد مجاميعها، و`issued` لا تُمسّ | الشريك (+السبب)، المضيف (+المبلغ) | الإشعار الدائن = آلية 0017 |
| `reclean` | الأصل `verified` بلا خصم على المضيف؛ ابنة `reclean` سعر 0 `scheduled`؛ `at_fault_partner_id` | الشريك المخطئ (+السبب+أنه على حسابه)، المضيف (إعادة تنظيف قادمة) | تدخل التوزيع العادي؛ للعمليات إعادة توزيعها والخصم يبقى على المخطئ (توجيهها إلى المقصّر بتجاوز `primary_partner` بند مفتوح) |

حالات حدّية: قرار على اعتراض محسوم ⇒ `22023`/`FN409`؛ خصم > المفوتر ⇒ `CREDIT_EXCEEDS_BILLED`؛ اعتراض بلا سطر فاتورة مع `partial_credit` ⇒ رفض والواجهة تعطّل الخيار وتشرح.

## 6. الإشعارات والتنبيهات

- **إشعار التجاوز (U13):** صف `notifications` بقالب `ops_override_notice` يحمل `{task_id, action}` فقط، والسبب الداخلي لا يُرسل (استثناء: قرار الاعتراض للشريك بقالب `dispute_resolved`). **القالبان يُسجَّلان في سجل 0013 بوسم `notif-emits` في الدالة المُدرِجة** (D-4: السجل قابل للتوسع)، ويحتاجان اعتماد Meta (🔴) — طلب مُدرَج في مهمة الجاهزية. **لا صندوق وارد للمضيف/الشريك في الـMVP (D-4):** فإلى أن يُعتمد القالب يبقى الصف معلّقاً ويظهر لـ`ops` كإشعار خارجي غير مُسلَّم (A7) ليتصل بالطرف مباشرة كما يوجّه الدليل التشغيلي. وحين يقترن التجاوز بتغيّر حالة له قالب دورة حياة قائم (`task_cancelled`, `task_offered`, `task_disputed`) فالمشغّل القائم يُرسله ولا نكرره.
- **تنبيهات العمليات نفسها (قناة `in_app` للعمليات فقط — D-4):** مسار `apps/web/app/api/cron/ops-attention/route.ts` (TypeScript، ثوابت `@foumn/core/ops`) كل 15 دقيقة من `pg_cron`+`pg_net` بترويسة `CRON_SECRET`، ويُسجَّل في **سجل الجدولة الموحَّد (060)** `(name, schedule, kind http, target)`. صف `in_app` واحد لكل (اعتراض، عتبة) و(مهمة رفع عالق). التكرار بمفتاح الإرسال القائم وجمع المتطابق (0003). صفر عناصر ⇒ «نجح (0)»، وتعذّر التشغيل يفشل بصوت (القاعدة 19).

## 7. الشاشات وحالاتها

نمط مشترك: عنوان ← شريط تصفية ← `DataTable` ← **`Dialog variant="drawer"`** للتفاصيل (خط زمني `task_events` + صفوف `audit_log` للصف نفسه، فيها حدث كشف الكود من/متى بلا الكود) — لا `TaskDrawer` مستقل (V-3؛ المحتوى مكوّن عرض `TaskHistory` داخل `Dialog`). الإجراء الأساسي واحد لكل صف/بطاقة بزر `primary`. كل شاشة: `Skeleton` بشكل الجدول، `EmptyState`، `Banner` للأخطاء/التقادم مع إعادة محاولة، فاتح+داكن، RTL، 360px.

| الشاشة (`design/stitch/ops/…`) | الأسطر | الإجراء الأساسي | الحالات الخاصة |
|---|---|---|---|
| `sla-board` `/ops` | `StatusPill` الشدّة + `StatusBadge` + هامش بالدقائق العاملة (`Money`/`Numeric` للأرقام) + وحدة/حي + شريك/عامل | «إعادة توزيع» لصفوف `late/escalated/predicted_miss`؛ بلا زر للبقية | شريط صحة التوزيع (`Banner`)؛ فارغ: «مغادرات اليوم مغطاة»؛ «آخر تحديث» + `Banner` بعد فشلين |
| `escalations` `/ops/escalations` | وحدة، حي، سبب، منذ متى، من رُفض/انتهى، المرشحون | «بثّ للأساسي والاحتياطي» (الافتراضي)؛ ثانويان «عرض على شريك…» «تعيين مباشر…» | مسبقات الأسباب؛ إقرارات النافذة والسعة والموافقة الخارجية |
| `disputes` `/ops/disputes` | وحدة، شريك، فُتح، **المهلة** (`StatusPill`: عادي/تقترب/متجاوز)، سبب المضيف، صورته | «اعتماد» + «خصم جزئي…» + «إعادة تنظيف» | أدلة بالترتيب؛ مبلغ بالريال→هللات بـ`formatSar` ومنسّق الإدخال ويظهر الأقصى؛ تعطيل الخصم بلا سطر فاتورة |
| `partners` `/ops/partners` | اسم، نوع، أحياء، درجة، عمّال نشطون، **مفعّل؟**، سعة الشرائح | «إضافة شريك» | شبكة 7 أيام × الشرائح؛ نافذة الدرجة؛ تأكيد الإيقاف بعدد المهام الجارية؛ قسم «تحويلات متعثرة» تضيفه 0018 |
| `blocks` `/ops/blocks` | وحدة، المصدر، المدى، **منذ** | «تأكيد كإقامة» + «إبقاء حجباً» | سبب إلزامي؛ معاينة أثر التأكيد (ستُنشأ مهمة) |
| `audit` `/ops/audit` | الزمن (`formatDateTime`)، الفاعل، الإجراء، الجدول/الصف (رابط للنافذة)، السبب، فرق قبل/بعد مطوي | «تطبيق التصفية» | مرشحات: جدول · صف · فاعل · إجراء · مدى؛ keyset |

`/ops/kits`: `EmptyState` صريح «تُبنى في التغيير التالي» بلا بيانات وهمية (A8) — شاشة الحقائب (0018) هي الوحيدة التي تستعمل لون/شارة `kit`.

**`ops-actions.ts`** طبقة رقيقة: Zod ← `requireRole("ops")` ← `withOps(...)` ← `select fn_ops_…` ← خريطة الأخطاء §3. ممنوع أي DML مباشر (G5).

## 8. الكثافة على سطح المكتب بالمكوّنات نفسها

- نقاط الكسر (V-8): `md=768` (بطاقات ↔ جدول عبر `DataTable cardsBelow="md"`)، `lg=1024` (قشرة سطح المكتب)، `xl=1280`. ≥1024px: شريط جانبي عند `start` بالتنقل السبعة بدل `RoleNav` السفلي، حاوية `max-w-7xl`، `DataTable density="compact" stickyHeader rowAction`. 768–1023: جدول + شريط سفلي. <768: بطاقات مكدّسة بالإجراءات نفسها.
- **هدف اللمس 48px تحت `lg`** (قاعدة موحَّدة بالشاشات الهاتفية)، وحلقة تركيز ظاهرة، و`aria-live` لنتيجة كل إجراء.
- الأرقام والتاريخ والمبالغ: `formatSar`, `formatDate`, `formatTime`, `formatDateTime` من `@foumn/i18n`؛ **ممنوع `Intl` مباشر** (V-5)؛ الأرقام المالية بـ`Money` (Plex Mono).
- الألوان: `needs-attention` للتنبؤ/اقتراب الاعتراض، `failed` للمتعثر فعلاً، `primary` للتعافي، **لا `kit` خارج شاشة الحقائب**.
- `prefers-reduced-motion`: لا حركة غير انتقال الشارة (≤200ms). الاستطلاع `usePolling(30_000)` من 0012 (يتوقف والتبويب مخفي).
- شخصية العمليات («نورة، متدربة العمليات») تضيفها 0009 إلى `DESIGN.md` (V-8)؛ بطاقات `spec.md` الست تحيل إليها.

## 9. الحقيقة المُكرَّرة وحرّاسها (القاعدة 21)

| النسخة الثانية | الحارس |
|---|---|
| صيغة التنبؤ | **لا نسخة هنا**: نستورد `predictedMarginMinutes`؛ اختبار يفشل إن ظهر `workingMinutesBetween(` أو `travel +` خارج 0008 في `core/src/ops` |
| سلّم الإلغاء | **لا نسخة هنا**: اختبار يفشل إن وُجد `cancellation-tier` أو ثابت 2500 في `ops/` ؛ حارس المتجهات ملك 0017 |
| `OVERRIDE_REASON_MIN_LENGTH` (TS) ↔ 3 في `fn_require_override_reason` | اختبار Vitest يقرأ `080_*.sql` ويقارن |
| مهلة الاعتراض: `DISPUTE_DECISION_WINDOW_HOURS` ↔ `fn_dispute_decision_window()` | اختبار يقارن القيمتين |
| مخطط Drizzle ↔ SQL (`partners.active`، `audit_log.action`، القيد) | `index.test.ts` + `npm run supabase:migrations` + `git diff --exit-code` |
| ترتيب اللوحة المعروض ↔ `rankSlaBoard` | الواجهة لا تُرتّب؛ اختبار مكوّن بصفوف غير مرتبة |
| الأقصى المسموح للخصم ↔ مبلغ الواجهة | الدالة المرجع؛ e2e بمبلغ أكبر |
| قائمة سماح `fn_audit_system_event` ↔ ما تستدعيه 0011 | اختبار 0011 يستورد الأنواع من ثابت واحد، وpgTAP يرفض غيرها |

## 10. الحراس الجديدة (G)

| # | الحارس | يفشل عندما | كود الخروج |
|---|---|---|---|
| G1 | `ops-no-dev-data.test.ts` | ملف تحت `(ops)` أو `components/ops` يستورد `dev-data` | Vitest |
| G2 | pgTAP `090`: `audit_log` إلحاقي + بقاء الحالات المشروعة | تعديل/حذف/إفراغ/إدراج مباشر ينجح، أو مسار مشروع يفشل | pgTAP |
| G3 | pgTAP `091`: «بلا سبب يُرفض» لكل دالة | قبول سبب فارغ/مسافات/حرفين | pgTAP |
| G4 | pgTAP `091`: سطر تدقيق واحد بقبل/بعد، وتراجع المعاملة عند فشله | تجاوز بلا سطر | pgTAP |
| G5 | `ops-actions-no-raw-dml.test.ts` | DML مباشر أو `fn_` خارج قائمة السماح | Vitest |
| G7 | pgTAP `092`: لا `fn_grant_row_write('partners'` في جسم أي `fn_ops_*`، و`060` ④ يمرّ كما هو | وجود المنح | pgTAP |
| G8 | `provision:verify`: مشغّل `audit_log` موجود ومفعَّل | غائب | سكربت |
| G9 | `031`: كل `fn_ops_*` و`fn_audit_*` فيها `pg_temp` | غائب | pgTAP |
| G10 | pgTAP `091`: `fn_audit_system_event` ترفض أنواعاً/جداول/مفاتيح خارج القائمة وتفرض الفاعل | قبول خارجها | pgTAP |

## 11. الافتراضات (قابلة للاستبدال)

| # | الافتراض | إن كان خاطئاً |
|---|---|---|
| A1 | 0008 تضيف إلى واجهتها: شريك محدد وتجاوز السعة وتعيين مباشر لـ`ops` (D-7 وجدول الملكية) | غلاف أرفع فوق `fn_offer_task`/`fn_rebroadcast_task` وتسجَّل الازدواجية في `LESSONS.md` |
| A2 | مدخلات التنبؤ (طريق، مدة) من 0008/0007 | يُحسم قبل البدء |
| A3 | `SLA_BOARD_LEAD_MINUTES = 180` | ثابت واحد يُعدَّل بعد أسبوع |
| A4 | مهلة عرض النافذة المنتهية 15 دقيقة من أرضية 0008 | ثابت 0008 |
| A5 | 0009 توفّر ملحق V-3 (`DataTable`, `Dialog drawer`, `Banner`, `StatusPill`, `Money`) ومنسّقات V-5 | مهمة جاهزية |
| A6 | سبب قرار الاعتراض للشريك فقط (محسوم — Q2) | تعديل الإشعار |
| A7 | قالبا `ops_override_notice` و`dispute_resolved` لم يُعتمدا بعد؛ المعلّق ظاهر للعمليات | يتغير عند اعتماد 0013 |
| A8 | الحقائب `EmptyState` حتى 0018 | قرار المؤسس |
| A9 | استطلاع 30 ثانية يكفي (20 وحدة) | يُراجع عند 200 وحدة |
| A10 | اسم الفاعل من ملف المستخدم (0010) وإلا آخر 6 من المعرّف + الدور | عرض المعرّف |
| A11 | `fn_booking_decide_block` (0006) و`trg_bookings_turnover_engine` (0007) يتعاملان مع `blocked`/`confirmed` | تُحسم مع 0006/0007 |
| A12 | أحياء الشريك نصوص حرة تطابق `properties.district` | قائمة مرجعية (خارج النطاق) |
| A13 | روابط الصور الموقّعة (`signReadUrl`، 0011) تعمل بدور `ops` | تتوقف شاشة الاعتراضات |
| A14 | `DISPATCH_HEALTH_STALE_MINUTES = 5` (أكبر من دورة 0008) | ثابت واحد |
| A15 | 0017 تضيف معامل إعفاء الرسم لـ`ops_error` ودالة `fn_apply_no_show_guarantee` تُنادى من الكونسول (سطر الخطة في 0017 يقول ذلك) | إلغاء `ops_error` يُعامَل كطلب مضيف ويُحذف السبب |

## 12. البدائل المرفوضة

| البديل | الرفض |
|---|---|
| لوحة إدارة عامة جاهزة (Retool/Refine/AdminJS) فوق الجداول | تتجاوز دوال الانتقال؛ تكتب بلا سبب ولا تدقيق؛ لا RTL/هوية؛ تبعية جديدة |
| تعديل مباشر عبر Supabase Studio | يتجاوز RLS والتدقيق (دور مالك) ولا فاعل منسوب |
| مشغّل `AFTER UPDATE` عام يكتب `audit_log` لأي تغيير من ops | لا يعرف السبب، ويضيف ضجيجاً من كتابات النظام بدور ops |
| حسم الاعتراض آلياً عند 24 ساعة | قرار مالي يظلم أحد الطرفين (D5) |
| دالة موازية `fn_ops_resolve_dispute` | مدخلان لقرار مالي واحد (D4) |
| تعديل فحص `060` ④ إلى قائمة سماح | مرفوض (D-16): `fn_ops_*` لا تحتاج التصريح |
| تعريف `predictedMarginMinutes` أو سلّم الإلغاء محلياً | نسخ ثانية (D-15, D-3) |
| `TaskDrawer`/`Sheet` مستقل | ملحق 0009: `Dialog variant="drawer"` وحده |
| منح الشريك كتابة `active` | يفعّل الموقوف نفسه |
| Realtime | §2 |
| عمود `deadline` للاعتراض | نسخة ثانية من «فُتح + 24 ساعة» |
| تعديل سعر على فاتورة مُصدَرة | يكسر التصحيح بإشعار دائن |

## 13. الأسئلة والمخاطر

**محسومة بمراجعة 2026-10-30 (`05-mvp-change-review.md`):**
- **Q1** إعفاء `ops` من حارس `turnover_tasks`: مؤقت ويُغلق في 0017 (D-16). الخطر المتبقي حتى ذلك الحين: كاتب SQL حرّ بدور `ops` يتجاوز السبب والتدقيق — يُسجَّل في `LESSONS.md` ويخفّفه G5 وإلحاقية السجل.
- **Q2** سبب قرار الاعتراض للشريك فقط. **Q3** سلّم الإلغاء ملك 0017 (D-3). **Q5** سقف 100000 هللة مقبول.

**ما زال مفتوحاً:**
- **Q4** صيغة خصم `reclean` من الشريك المخطئ (0018 مع المؤسس)، وتوجيه `reclean` إلى المقصّر بتجاوز `primary_partner` (بند مفتوح مالكه 0014 عند توفر واجهة 0008).
- **Q6** اعتماد قالبَي Meta الإضافيين (`ops_override_notice`, `dispute_resolved`) — يضعان عدد القوالب 18 بدل 16 في سجل 0013؛ قرار المؤسس أو الاكتفاء بقوالب دورة الحياة.

**مخاطر:** R1 تزاحم المستخدمين (قفل + `FN409`)؛ R2 نمو السجل (مؤشرات + keyset)؛ R3 الاعتماد على 0006/0007/0008/0009/0010/0011/0017 — مهمة الجاهزية (`tasks.md` §1) توقف البدء إن غابت المخرجات.
