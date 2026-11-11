# Tasks — 0014 لوحة العمليات الحيّة

**الترتيب مقصود:** (0) بوابة التصميم ← (1) جاهزية الاعتماديات ← (2) النقي في `core` ← (3–5) قاعدة
البيانات ← (6–9) التطبيق ← (10) الإثبات ← (11–12) الإغلاق. **كل بند تنفيذ يسبقه بند اختبار يفشل أولاً**
(TDD). لا `npm install` من وكيل فرعي. أي أمر يكتب على النسخة الحيّة يطلبه المنسّق وحده **بعد إذن** ويقيس بعد
الموجة (القاعدة 23). `⟨Gn⟩` = حارس في `design.md` §10. الترقيم وفق `docs/product/05-mvp-change-review.md` §2:
SQL `080/081`، pgTAP `090–093`.

## 0 — اعتماد التصميم (يسبق أي شاشة)

> الوكيل يكتب `spec.md` مكتملاً من `design/stitch/_TEMPLATE/spec.md`، والمؤسس يعتمد. بوابة
> `design/handoff/CHECKLIST.md` إلزامية (يُقبل `spec.md` عكسي مع لقطات حيّة عند غياب تصدير Stitch — V-7).
> لا تُنفَّذ شاشة قبل `approved`. قاعدة العمل مع المؤسس: اختر خياراً واحداً ووثّقه.

- [ ] `design/stitch/ops/sla-board/spec.md` (`/ops`) — الحالات الأربع، الشدّات (`needs-attention` للتنبؤ، `failed` للمتعثر)، الهامش، `Banner` صحة التوزيع، التحديث الدوري، فارغ/تحميل/خطأ/قديم، **وقشرة سطح المكتب** (`lg`) — `draft`
- [ ] `design/stitch/ops/escalations/spec.md` — الطابور + نافذة إعادة التوزيع بثلاثة أوضاع والإقرارات الثلاثة (زر `primary` للتعافي)
- [ ] `design/stitch/ops/disputes/spec.md` — ترتيب الأدلة، المؤقت، القرارات الثلاثة، مبلغ ريال→هللات
- [ ] `design/stitch/ops/partners/spec.md` — الجدول، إضافة شريك، شبكة السعة 7 أيام × الشرائح، نافذة الدرجة، تأكيد الإيقاف، موضع قسم «تحويلات متعثرة» (0018)
- [ ] `design/stitch/ops/blocks/spec.md` — قائمة > 24 ساعة، قرار بسبب (تأكيد كإقامة / إبقاء حجباً)، معاينة الأثر
- [ ] `design/stitch/ops/audit/spec.md` — المرشحات الخمسة، فرق قبل/بعد مطوي، keyset
- [ ] لكل شاشة: `design-persona-walkthrough` (شخصية العمليات من `DESIGN.md` بعد 0009)، ثم `design-ui-finish-gate-reviewer` على `CHECKLIST.md` (RTL، 360px، داكن، AA، الحالات، التوكنز — **لا `kit` ولا hex** خارج شاشة الحقائب)، ثم اللقطة والرابط و`approved`
- [ ] التنفيذ (§7) يتوقف على اعتماد الشاشة المعنية؛ الأقسام 2–6 و8 لا تتوقف عليه

## 1 — جاهزية الاعتماديات (بوابة قبل التنفيذ)

> إن غاب مخرج أدناه يُحسم في تغيير ذلك المالك لا هنا.

- [ ] 0008: `predictedMarginMinutes` و`willMissWindowWithCalendar` و`risk_stage` و`fn_dispatch_health()` مُصدَّرة (D-15)
- [ ] 0008: واجهة التوزيع تقبل من `ops`: شريكاً محدداً، إقرار السعة، تعيين مباشر، أرضية مهلة النافذة المنتهية (15 دقيقة)؛ وكل إدراج في `task_offers` عبر `fn_dispatch_create_offer` (D-7) — **طلب إضافة إلى 0008**
- [ ] 0006: `fn_booking_decide_block` و`blocked` (D-10)؛ 0007: `trg_bookings_turnover_engine` يعالج `blocked`/`confirmed` (A11)؛ `fn_task_price_components` (D-2)؛ `partner_fault` في `fn_resolve_dispute`
- [ ] 0009: ملحق V-3 (`DataTable` بـ`cardsBelow density stickyHeader rowAction`، `Dialog variant="drawer"`, `Banner`, `StatusPill`, `Money`) ومنسّقات V-5 (`formatSar` `formatDate` `formatTime` `formatDateTime`) وشخصية العمليات في `DESIGN.md`
- [ ] 0010: دور `ops` و`withOps(actorId)` واسم عرض المستخدم (A10)؛ 0011: `signReadUrl` بدور `ops` (A13) وكونه المستهلك الوحيد لـ`fn_audit_system_event`
- [ ] 0012: `usePolling(interval)`
- [ ] 0017: `fn_cancellation_fee` و`cancellationFee()` و`fn_apply_no_show_guarantee` (قابلة للنداء من ops) ومعامل إعفاء الرسم لـ`ops_error` (A15)؛ **إغلاق إعفاء `ops` من الحارس (D-16)**
- [ ] 0013: تسجيل `ops_override_notice` و`dispute_resolved` بوسم `notif-emits` (Q6) وسجل الجدولة الموحَّد (060)
- [ ] `openspec validate --all --strict` أخضر قبل البدء

## 2 — `@foumn/core/ops` (نقي، بلا قاعدة بيانات)

- [ ] اختبار `thresholds.test.ts`: الثوابت الثمانية بقيمها (180، 120، 24، 4، 24، 3، 100000، 5)
- [ ] تنفيذ `src/ops/thresholds.ts`
- [ ] اختبار `sla-board.test.ts`: الحالات الأربع · الشدّات الست بترتيبها · `risk_stage` يرفع إلى `predicted_miss` · كسر التعادل الثابت · رفع عالق عند 119/121 دقيقة · `escalated` مثبَّت · مهمة آمنة تخرج · الترتيب idempotent · الجمعة/الصلاة عبر تقويم SLA (الهامش من 0008 لا من هنا)
- [ ] تنفيذ `src/ops/sla-board.ts` (`classifySlaRow`, `rankSlaBoard`) **مستورداً** `predictedMarginMinutes`
- [ ] اختبار حارس: لا `cancellation-tier` ولا `workingMinutesBetween(` ولا ثابت `2500` تحت `core/src/ops`
- [ ] اختبار `override-input.test.ts`: السبب (فراغ/مسافات/حرفان/ثلاثة/عربي) · ريال→هللة (`70.50`→`7050`، `70.505` يُرفض، سالب، `1000.01` فوق السقف)
- [ ] تنفيذ `src/ops/override-input.ts` (تُصدَّر منه وإلى `formatSar` تُحيل الواجهة للعرض)
- [ ] تصدير من `src/index.ts`؛ `npm run test --workspace=@foumn/core` أخضر

## 3 — قاعدة البيانات: `audit_log` إلحاقي ونقطة الاختناق

> المالك: `foumn-rls-guardian`. كل ملف pgTAP بدور `foumn_app` ويستعمل `test_as`.

- [ ] pgTAP `090_audit_log_append_only.sql` (يفشل أولاً) ⟨G2⟩:
  - [ ] `ops` UPDATE ⇒ `42501` والصف لم يتغير · DELETE ⇒ `42501` · TRUNCATE ⇒ مرفوض · INSERT مباشر ⇒ مرفوض
  - [ ] مضيف/شريك/عامل SELECT ⇒ صفر صفوف
  - [ ] **بنود H5 — بقاء الحالات المشروعة:** `ops` يقرأ الصفوف الأقدم · كشف الكود `021` يكتب · إدراج `fn_audit_override` و`fn_audit_system_event` ينجح · إدراج دور المالك (محاكاة `040`) ينجح
  - [ ] صف بسبب فارغ ⇒ يرفضه القيد
  - [ ] اختبار كود الخروج للمرفاع (القاعدة 19): تأكيد مقصود الفشل يُسقط `test:rls`
- [ ] `081_audit_log_append_only.sql`: مشغّلان، استبدال السياسة بقراءة فقط مع `comment on policy` بالسبب (H5)، `audit_log.action`، قيد السبب `NOT VALID` ثم `VALIDATE`، مؤشر `(action, at)`
- [ ] `011`: `revoke insert, update, delete, truncate on audit_log from foumn_app` **بعد** الحلقة العامة
- [ ] مرآة Drizzle: `auditLog.action` + المؤشر؛ `index.test.ts` أخضر
- [ ] `provision:verify`: فحص مشغّل `audit_log` مفعّلاً بكود خروج غير صفري ⟨G8⟩

## 4 — قاعدة البيانات: دوال التجاوز

> الاختبار الفاشل في `091`/`092` أولاً ثم التنفيذ في `080`. كل اختبار: دور غير `ops` ⇒ `42501` · **بلا سبب/مسافات/حرفين ⇒ `OVERRIDE_REASON_REQUIRED` والسجل بلا تغيير** ⟨G3⟩ · سطر تدقيق واحد بقبل/بعد وإجراء صحيح ⟨G4⟩ · فشل التدقيق (يُحاكى) يُرجع التجاوز ⟨G4⟩ · `FN409` عند حالة قديمة · `search_path` فيه `pg_temp` ⟨G9⟩ · لا كود دخول/بيان ضيف في `before/after`.

- [ ] المساعدان `fn_require_override_reason` و`fn_audit_override` (EXECUTE لا لـ`foumn_app`) + تكافؤ الحد 3 مع الثابت ⟨design.md §9⟩
- [ ] `fn_audit_system_event` (C6): اختبار — يرفض نوع حدث/جدول/مفتاح `p_detail` خارج القائمة، حجماً > 2KB، فاعلاً NULL، ولا ينتج `action` يبدأ بغير `system.` ⟨G10⟩؛ ثم تنفيذ وعلاقته بـ`EXECUTE` لـ`foumn_app`
- [ ] `fn_resolve_dispute` (تعديل `020` بعد 0007 وقبل 0017):
  - [ ] اختبار: الفروع الثلاثة تكتب `dispute.<decision>` بـ`overdue` و`decided_after_minutes`؛ قرار بعد 27 ساعة يُقبل و`overdue` صحيح، وقبل 24 `false`
  - [ ] اختبار `partial_credit` (8,500 مفوتر، خصم 2,000): تسوية −2000، صافي 6,500، المُصدَرة لا تُمسّ، المسوّدة تُعاد مجاميعها، **والمجموع = مجموع البنود والتسويات بصيغة اختبار 0017**
  - [ ] اختبار: خصم > المفوتر ⇒ `CREDIT_EXCEEDS_BILLED`؛ `reclean` ⇒ ابنة بسعر 0، `at_fault_partner_id` في الحدثين، الأصل `verified`؛ قرار ثانٍ ⇒ رفض بلا إشعار دائن/ابنة ثانية؛ إشعاران صحيحان ⟨design.md §5⟩
  - [ ] تنفيذ + `fn_dispute_decision_window()` + اختبار تكافؤها مع `DISPUTE_DECISION_WINDOW_HOURS`
- [ ] `fn_ops_redispatch_task` (غلاف فوق واجهة 0008):
  - [ ] اختبارات: الأوضاع الثلاثة · مرفوضة `in_progress`/`completed` · غلق العروض المفتوحة وفشل قبول الشريك الأول · **`accepted` ⇒ `offered` مباشرة بلا `escalated` وسيطة (لا حدث `escalated` في سجل المهمة)** · **لا `INSERT` على `task_offers` في جسم الدالة (فحص `prosrc`)** · نافذة منقضية بلا إقرار ⇒ `WINDOW_ELAPSED_ACK_REQUIRED` · شريحة ممتلئة · شريك `active = 0` · تعيين مباشر بلا تأكيد خارجي
  - [ ] اختبار تزامن: جلستان ⇒ عرض واحد والثانية `FN409`
  - [ ] تنفيذ
- [ ] `fn_ops_set_task_price`: اختبارات — 8,500→7,000 يحافظ على `total = base+kit+urgent+season+linen+waiting` · **`partner_basis_halalas` يُعاد كتابته** · مسوّدة تُعاد مجاميعها عبر `fn_rederive_invoice_totals` · مُصدَرة ⇒ `INVOICE_ISSUED` · فوق 100000 ⇒ `PRICE_ABOVE_CEILING` · دون المكوّنات ⇒ `PRICE_BELOW_COMPONENTS` · الضريبة داخل المجموع؛ ثم تنفيذ عبر `fn_task_price_components`
- [ ] `fn_ops_cancel_task`: اختبارات — الأسباب الثلاثة · `host_request` يطابق `fn_cancellation_fee` (متجهات 0017) · `partner_no_show` ينادي `fn_apply_no_show_guarantee` بلا رسم · `ops_error` بإعفاء · الحالات النهائية مرفوضة؛ ثم تنفيذ فوق `fn_cancel_task`
- [ ] `fn_ops_decide_block`: اختبارات (`confirm_as_stay` ⇒ `confirmed` ومهمة · `dismiss_as_block` ⇒ **`blocked` لا `cancelled`** ولا مهمة · غير `block_pending` ⇒ `BLOCK_NOT_PENDING` · إشعار المضيف)؛ ثم تنفيذ يغلّف `fn_booking_decide_block`
- [ ] `fn_ops_waive_missing_photos`: اختبارات — يتطلب `completed` + `pending_upload` · يمسح العلامة ويسجّل `photos_waived` بعدد الناقص · لا يغيّر الحالة ولا يفوتر · بلا سبب ⇒ رفض؛ ثم تنفيذ
- [ ] شركاء `092_ops_partner_admin.sql`:
  - [ ] عمود `partners.active smallint not null default 1` + مرآة Drizzle؛ اختبار: الشركاء القائمون `active = 1` بعد التطبيق
  - [ ] اختبار: `partner_admin` لا يغيّر `active` ولا `score` لنفسه ثم توسيع حارس 010
  - [ ] اختبارات الدوال الخمس (خاص يتطلب مؤسسة · الجديد `active = 0` · شبكة بلا CR ⇒ `PARTNER_CR_REQUIRED` · upsert السعة وتحت المحجوز ⇒ `CAPACITY_BELOW_BOOKED` · شريحة غير صالحة · الدرجة 0–100) ثم تنفيذها
  - [ ] **اختبار ⟨G7⟩: لا `fn_grant_row_write('partners'` في أجسام `fn_ops_*`، و`060` ④ يمرّ دون تعديل** (لا تعديل لـ`060` — D-16)
- [ ] `031_function_hardening` يشمل كل `fn_ops_*` و`fn_audit_*` ⟨G9⟩
- [ ] `npm run supabase:migrations --workspace=@foumn/db`؛ `git diff --exit-code supabase/migrations` نظيف

## 5 — قاعدة البيانات: العروض والإشعارات

- [ ] pgTAP `093_ops_views_and_notifications.sql` (يفشل أولاً):
  - [ ] `ops_sla_facts`: ops يرى مهام مضيفين مختلفين، غير ops صفر، لا أعمدة سعر/كود، يستبعد `verified/billed/cancelled/disputed`، يحمل `risk_stage`
  - [ ] `ops_dispute_queue` (`opened_at` من آخر حدث `disputed`، المفوتر وحالة الفاتورة) و`ops_pending_blocks` — ops فقط
  - [ ] مشغّل الإشعار: اعتراض جديد ⇒ صف `in_app` للعمليات مرة واحدة
  - [ ] `ops_override_notice` بلا حقل سبب إلا `dispute_resolved` للشريك؛ المعلّق بلا قالب معتمد يبقى ولا يُفقد ويظهر لـ`ops`
- [ ] تنفيذ العروض الثلاثة (`security_invoker`، فلتر الدور داخلها) في `080` ومنحها في الملف نفسه (قاعدة «كل ملف يمنح كائناته»)؛ حارس 011 §8 يمرّ
- [ ] تعديل `fn_task_status_notify` (040) بصف العمليات للاعتراض (الترتيب 0008 ← 0014 ← 0013)

## 6 — التطبيق: الإجراءات

- [ ] اختبار `ops-actions.test.ts`: كل إجراء Zod ← `requireRole("ops")` ← دالة `fn_ops_*` المسماة، **ولا `ok:true` دون نجاح الدالة**؛ خريطة SQLSTATE/hint؛ غير `ops` مرفوض
- [ ] اختبار `ops-actions-no-raw-dml.test.ts` ⟨G5⟩
- [ ] تنفيذ: توسيع `schemas/ops.ts` (الحد الأدنى للسبب من `core`) و`ops-actions.ts`
- [ ] اختبار `ops-no-dev-data.test.ts` ⟨G1⟩ ثم حذف كل استيراد `dev-data` من `(ops)` و`components/ops`
- [ ] طبقة القراءة `ops-queries.ts` (`withOps`) للعروض + `partners/partner_slots` + `audit_log` keyset؛ اختبار: الترتيب من `rankSlaBoard` لا الواجهة

## 7 — التطبيق: الشاشات (بعد اعتماد كل شاشة — `foumn-stitch-implementer`)

> لكل شاشة: اختبار المكوّن أولاً ثم التنفيذ. مكوّنات `@foumn/ui` وملحق 0009 حصراً؛ خصائص منطقية؛ توكنز؛ نصوص من `@foumn/i18n`؛ التنسيق عبر `formatSar`/`formatDate`/`formatTime`/`formatDateTime` (لا `Intl` مباشر).

- [ ] قشرة `(ops)/layout.tsx`: شريط جانبي ≥1024px، سفلي أقل، `max-w-7xl`، و`TaskHistory` داخل `Dialog variant="drawer"` (لا `TaskDrawer`)
- [ ] SLA: `DataTable` + `StatusPill` (`needs-attention` للتنبؤ، `failed` للمتعثر) + `Banner` صحة التوزيع + `usePolling(30_000)` ولافتة «قديم» بعد فشلين
- [ ] التصعيدات: طابور + `RedispatchDialog` (الأوضاع الثلاثة، المسبقات، الإقرارات، السعة والدرجة) وزر `primary`
- [ ] الاعتراضات: الأدلة بالترتيب، مؤقت المهلة، `DisputeDecision` (ريال→هللات، تعطيل الخصم، الأقصى)
- [ ] الشركاء: جدول + `PartnerForm` + شبكة السعة + نافذة الدرجة + تأكيد الإيقاف بالمهام الجارية
- [ ] الحجوبات: قائمة > 24 ساعة + قرار بسبب (تأكيد كإقامة / إبقاء حجباً) + معاينة الأثر
- [ ] التدقيق: المرشحات الخمسة + keyset + فرق مطوي + رابط يفتح `Dialog drawer`
- [ ] الحقائب: `EmptyState` صريح بلا بيانات (A8)
- [ ] **هدف اللمس 48px تحت `lg`** (اختبار مكوّن + Playwright) ؛ مراجعة Lucide فقط، ESLint للخصائص الفيزيائية، **فحص أن لا `kit` ولا `KitBadge` في أي شاشة غير الحقائب**

## 8 — مسار التنبيهات

- [ ] اختبار `cron/ops-attention/route.test.ts`: يرفض بلا `CRON_SECRET`؛ تنبيه واحد لكل (اعتراض، عتبة) عند 20 ثم 24؛ لا تكرار؛ رفع عالق > 120 مرة واحدة؛ **صفر ⇒ نجاح بعدد 0؛ تعذّر التشغيل ⇒ خطأ**
- [ ] تنفيذ المسار بثوابت `core` وتسجيله في سجل الجدولة الموحَّد (060) `(name, schedule, kind http, target)` بهوية `system:cron:ops-attention`

## 9 — i18n

- [ ] اختبار تغطية المفاتيح ar/en/ur لكل ما في `(ops)`
- [ ] مفاتيح `ops.*` الجديدة: الشدّات، الحالات، أوضاع إعادة التوزيع، المسبقات، الإقرارات، رموز الأخطاء، المرشحات، تسميات `audit.action`، الرسوم، تسمية الفاعل
- [ ] مراجعة `engineering-i18n-engineer` (الأرقام والتواريخ بالمنسّقات الموحَّدة)

## 10 — الإثبات من الطرف إلى الطرف

- [ ] Playwright `e2e/ops-console.spec.ts` (بذر عبر دوال الانتقال، دور `ops`):
  - [ ] تصعيد ⇒ بثّ بضغطة ⇒ الصف يختفي، عرضان، سطر تدقيق واحد
  - [ ] مهمة `accepted` ⇒ إعادة بثّ ⇒ `offered` مباشرة (لا `escalated` في خطّها الزمني)
  - [ ] عرض على شريك بشريحة ممتلئة ⇒ الإقرار مطلوب
  - [ ] اعتراض: الفروع الثلاثة حتى استئناف الفوترة
  - [ ] قرار بلا سبب ⇒ رفض بلا أثر ولا تدقيق؛ مستخدمان على المهمة نفسها ⇒ الثاني يرى الحالة
  - [ ] تعديل سعر 8,500→7,000 على مسوّدة ثم رفضه على مُصدَرة
  - [ ] إلغاء بثلاث شرائح (بتحريك الساعة) يطابق معاينة `cancellationFee()`
  - [ ] حجب > 24 ساعة ⇒ تأكيد كإقامة ⇒ مهمة؛ وإبقاؤه حجباً ⇒ `blocked`
  - [ ] إعفاء صور عالقة ⇒ تخرج من اللوحة
  - [ ] التدقيق: تصفية فاعل/جدول/صف/مدى؛ غير `ops` يُحوَّل؛ لا كود دخول في أي لقطة نصية
- [ ] فحوص بصرية: RTL، الداكن، 360px، 1280px (لقطات في مجلد الشاشة)؛ `testing-accessibility-auditor`: Tab، التركيز، `aria-live`، التباين، 48px
- [ ] `engineering-database-optimizer`: `EXPLAIN` لـ`ops_sla_facts` و`audit_log` على بذر 10× — < 200ms

## 11 — التحقق (انقل المخرج حرفياً)

```bash
openspec validate 0014-ops-console --strict          # Change '0014-ops-console' is valid
openspec validate --all --strict                     # كل العناصر صالحة
npm run typecheck                                    # 7 حزم، 0 أخطاء
npm run lint                                         # 7 حزم، 0 أخطاء
npm run test                                         # كل الحزم خضراء
npm run test:rls --workspace=@foumn/db               # 090–093 خضراء مع الباقية بدور foumn_app
npm run supabase:migrations --workspace=@foumn/db    # ثم: git diff --exit-code supabase/migrations
npm run test:e2e --workspace=@foumn/web              # ops-console.spec.ts أخضر
npm run build
npm run provision:verify                             # (قراءة فقط) + فحص مشغّل audit_log
```

- [ ] تطبيق `080` و`081` وتعديلات `010/011/020/040` على الحيّة (المنسّق، بعد إذن) ثم `provision:verify`
- [ ] قياس حيّ: المشغّل موجود؛ `foumn_app` بلا DML على `audit_log`؛ `partners.active` موجود وكل القائم `1`؛ العروض بصلاحيات المستدعي

## 12 — الإغلاق

- [ ] `PROGRESS.md`: تأشير M2 البند 5، اللوحة السريعة، سطر في «سجل التحديثات»؛ وتسجيل البند المفتوح «توجيه `reclean` إلى الشريك المقصّر» (مالكه 0014)
- [ ] `LESSONS.md`: (أ) `audit_log` كان قابلاً للتعديل رغم «إلحاقي» (سياسة `for all` + منح DML)، (ب) أفعال الواجهة تُرجع `ok:true` بلا كتابة، (ج) الخطر المتبقي لإعفاء `ops` حتى يُغلق في 0017 — مع سطر في «القواعد المستخلصة»
- [ ] `docs/operations/00-runbook-first-month.md`: تحديث (المهلة، الإقرارات، الأسباب المسبقة، إعفاء الصور، متابعة الإشعار غير المُسلَّم)
- [ ] `design/stitch/ops/*/spec.md` ⇒ `implemented` بعد `design-ui-finish-gate-reviewer`
- [ ] **مراجعة شاملة للفرع** بـ`specialized-codebase-archaeologist` (قراءة فقط، القاعدة 22) — ملفات **خارج النطاق** (`010/011/020/040`، `RoleNav`) · **أدوات التحقق** (هل G1–G10 تفشل فعلاً؟ جرّب كسر كلٍّ منها) · **الحالة المشتركة** (تصريحات الكتابة، ثوابت العتبات، حدّ السبب TS/SQL، قائمة سماح `fn_audit_system_event` مع 0011)
- [ ] `openspec validate 0014-ops-console --strict` قبل الأرشفة؛ ثم `/opsx:archive` (التغيير كاملاً)

## توجيه الوكلاء

| القسم | الوكيل | ملاحظات |
|---|---|---|
| مراجعة الشجرة والانحراف عن المواصفة | `specialized-workflow-architect` | كاتب هذا التغيير |
| 0 (التصميم) | `design-ux-architect` + `design-persona-walkthrough` ← `design-ui-finish-gate-reviewer` | الاعتماد للمؤسس |
| 1 (الجاهزية) · 12 (دليل التشغيل) | `operations-manager` | يحدّث الدليل |
| 2 (core) | `foumn-turnover-engineer` | يملك `dispatch/`؛ `ops/` الجديد |
| 3 · 4 · 5 (SQL و pgTAP) | `foumn-rls-guardian` + `engineering-database-reliability-engineer` | يملك `010/011/020/021/tests/pgtap` |
| 4 (`fn_resolve_dispute` والسعر والإلغاء) | `engineering-payments-billing-engineer` يراجع الأثر المالي | لا يغيّر الإشعار الدائن |
| 6 · 8 · 9 | `engineering-frontend-developer` + `engineering-i18n-engineer` | لا `npm install` |
| 7 (الشاشات) | `foumn-stitch-implementer` (بعد `approved`) ثم `engineering-frontend-developer` | مالك لكل شاشة؛ شجرات معزولة إن تزامنوا |
| 10 (E2E) | `testing-test-automation-engineer` + `testing-accessibility-auditor` | |
| 11 · الدمج | المنسّق وحده | يطبّق على الحيّة ويقيس |
| 12 (مراجعة شاملة) | `specialized-codebase-archaeologist` | قراءة فقط |
