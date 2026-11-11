# tasks — 0018 تحويلات الشركاء والحقائب والدفتر

> **ترتيب TDD:** كل بند تنفيذ يسبقه بند يكتب اختباره الفاشل ويُشغَّل لإثبات فشله لسبب صحيح.
> **المرجع الملزم:** `docs/product/05-mvp-change-review.md` (D-1…D-17، جدول الملكية §2).
> **التبعيات (الترتيب 0011 ← 0018 ← 0017):** 0011 (عملية `confirm_kit`)، 0012 (لوحة الشريك)،
> 0007 (`fn_task_price_components`، `price_basis`)، 0009 (`KitBadge`، `Banner`، `StatusPill`،
> `Dialog`، `DataTable`)، 0014 (`ops/partners`، `fn_ops_update_partner`)، 0017 (واجهة
> `PaymentProvider`، الصندوق الدائم، سطر الفاتورة، `fn_cancellation_fee`) تُدمَج قبل `/opsx:apply`.
> **اسأل أولاً (`AGENTS.md`):** لا تبعية جديدة (المحوّل الوهمي بلا SDK) · لا كتابة على النسخة
> الحيّة (المنسّق يطبّق ويقيس — القاعدة 23) · تعديل `.github/workflows/` إن لزم حارس جديد.
> **الملفات المخصَّصة لهذا التغيير:** `packages/db/sql/082_partner_payouts_and_share.sql` ·
> `083_kit_stock_ledger.sql` · pgTAP `094` و`095` و`096` و`097`.

## 0. اعتماد التصميم (قبل أي كود شاشة)

- [ ] 0.1 `design/stitch/partner/inventory/spec.md` من `_TEMPLATE/spec.md` — كل الحقول، الحالات
  (فارغة/تحميل/خطأ/منخفض/لا استهلاك/تسليم متنازع/360px/داكن)، إجراء أساسي واحد («تأكيد الاستلام»
  داخل `Banner`)، أسئلة مفتوحة، مصدر كل حقل (`design.md` §9). الحالة `draft`.
- [ ] 0.2 `design/stitch/partner/payouts/spec.md` — حالات الكشف بـ`StatusPill` (نغمات §9) + الأسبوع
  الجاري بالأعداد فقط + التصدير + إخفاء الأساس والنسبة والضريبة. الحالة `draft`.
- [ ] 0.3 `design/stitch/ops/kits/spec.md` — `DataTable` والحوارات ولسان المتابعة والرفض بالرسالة
  (سبب ناقص / أكبر من الرصيد) و360px. الحالة `draft`.
- [ ] 0.4 مراجعة الشخصية (`design-persona-walkthrough`: «أحمد» للشاشتين الأوليين، وفريق العمليات
  للثالثة) ثم `design-ui-finish-gate-reviewer`؛ تُنقل كل شاشة إلى `approved` بعد
  `design/handoff/CHECKLIST.md` ناجحة (يقبل V-7 `spec.md` عكسياً بلقطات معاينة حيّة). **القسم 7 لا
  يبدأ قبل ذلك.**
- [ ] 0.5 تأكيد القاعدة V-1: `kit` و`needs-attention` متطابقان لوناً فيُميَّزان **بالأيقونة والنص
  دائماً** (`PackageCheck` + «حقيبة» مقابل `AlertTriangle` + «مخزون منخفض»)؛ التركوازي لإجراء واحد
  لكل بطاقة/صف.

## 1. نواة نقية في `@foumn/core` (اختبار أولاً)

- [ ] 1.1 **اختبار فاشل:** `pricing/partner-share.test.ts` — المتجهات من `design.md` §1 على الأسعار
  الحيّة: `(7000, 85) ⇒ vat 913 · net 6087 · share 5174 · margin 913`؛ `(10000, 85) ⇒ vat 1304 · net 8696 ·
  share 7392`؛ `(11000, 85) ⇒ 8130` (لا 8131)؛ انتظار `1000 ⇒ 740`؛ إلغاء `2500 ⇒ 1848`؛ نصف
  مكسور صريح؛ نسبة 0 و100؛ مدخل غير صحيح/سالب يرمي؛ **خاصية شاملة**: `share + margin + vat ===
  gross` لكل مدخل من 0 إلى 20000.
- [ ] 1.2 تنفيذ `pricing/partner-share.ts`: `partnerShareHalalas({ basisGrossHalalas, sharePct })`
  بأعداد صحيحة (`floor((net×pct+50)/100)`)، تعيد `{ vat, net, share, margin }`؛ ودالة
  `linenPartnerShareHalalas()` الثابتة من الإعداد.
- [ ] 1.3 **اختبار فاشل:** `quote.test.ts` — سطر `kit` نصيبه 0؛ نصيب مهمة `(7000 + 3000 عاجل + 2500
  حقيبة)` = 7392؛ نصيب الملاءات 1200 ثابت لا 85%.
- [ ] 1.4 تعديل `quote.ts` ليشتق نصيب الشريك من `partnerShareHalalas` على (تنظيف+عاجل+موسم)؛
  الحقيبة خارج الأساس؛ `PARTNER_SHARE_RATE` قيمة بذر فقط (تعليق يشير إلى `design.md` §1). **ولا
  يمسّ أسعار core الأخرى (ملك 0007)**؛ ويُحدَّث `KIT_GROSS_HALALAS` إلى `{ basic: 2500, extended:
  3500 }` فقط (D-1).
- [ ] 1.5 **اختبار فاشل:** `payouts/week.test.ts` — حدود الأسبوع عبر `time/riyadh.ts`: الأحد
  23:59:59 يتبع الأسبوع المنتهي، الاثنين 00:00:00 يبدأ التالي؛ إغلاق الاثنين 08:00 ينتج الاثنين
  السابق؛ تاريخ ليس اثنين يُرفض.
- [ ] 1.6 تنفيذ `payouts/week.ts` فوق `time/riyadh.ts` (ثابت 4).
- [ ] 1.7 **اختبار فاشل:** `payouts/export-csv.test.ts` — BOM، مبلغ `3280.00` من `328000` هللة
  بأعداد صحيحة، لا أعمدة أساس/نسبة/ضريبة، تهريب الفاصلة والاقتباس.
- [ ] 1.8 تنفيذ `payouts/export-csv.ts` (نقي، بلا I/O).
- [ ] 1.9 **اختبار تكافؤ:** vitest في core يقرأ كتلة `-- VECTORS:BEGIN … END` من ملف pgTAP `094`
  ويقارن كل صف بمخرج `partnerShareHalalas` (الحارس في `design.md` §1).

## 2. نصيب الشريك والكشف في القاعدة (pgTAP بدور `foumn_app` أولاً)

اختبارات تُكتب وتفشل قبل ملف SQL: `094_partner_share_and_statements.sql`،
`095_payout_run_and_transfers.sql`.

- [ ] 2.1 **اختبار فاشل (094):** `fn_partner_share_halalas` على كتلة المتجهات المعلَّمة نفسها
  المذكورة في 1.1؛ و`fn_task_partner_share_halalas` تساويها؛ وأعمدة `basis_*` و`share_pct` في
  `partner_payout_lines` غير مقروءة بدور الشريك (`permission denied`) والعرض
  `partner_statement_lines` لا يحملها.
- [ ] 2.2 **اختبار كتالوجي (094):** أي عمود في `turnover_tasks` يطابق `price_%` أو `%basis%` أو
  `partner_share%`، و`price_book.partner_share_pct` و`price_book.linen_partner_share_halalas`، لا
  يقرؤه `foumn_app` بدور `partner_admin` ولا `worker` ولا `host_owner` (ويقرؤه `ops` عبر
  العروض/الدوال)؛ يُنسَّق مع Guardian ليكون جزءاً من الاختبار الكتالوجي المشترك لا نسخة ثانية.
- [ ] 2.3 **اختبار فاشل (094):** تثبيت النسبة عند الإنشاء — بقاء مهمة قديمة على 85 بعد نشر 80؛ رفض
  إنشاء مهمة بلا نسبة منشورة برسالة تسمّي الإعداد؛ قيد المشغّل المؤجَّل لـ`partner_basis_halalas`
  يفشل عند أي تحديث سعر لا يعيد كتابته، ويمرّ على مسارات 0007 (`reprice`) و0014
  (`fn_ops_set_task_price`) و`fn_create_manual_task`؛ مهمة `price_basis='private_partner'` أساسها 0.
- [ ] 2.4 **اختبار فاشل (095) — الأهلية:** لكل حالة مهمة (`scheduled … completed`، `disputed`،
  `cancelled` بلا رسم، `escalated`) لا يدخل `task_share`؛ `verified` و`billed` يدخلان؛ **مهمة
  `verified` بـ`price_basis='unpriced'` لا تدخل** وتدخل كشف أسبوع تسعيرها؛ **مهمة `verified` بلا سطر
  فاتورة لا تدخل**؛ حدود الأسبوع (الأحد 23:59:59 داخل، الاثنين 00:00:00 خارج بتوقيت الرياض) وتكافؤها
  مع أسبوع `fn_get_or_create_weekly_invoice`؛ `verified → disputed → verified` قبل الإغلاق تظهر مرة؛
  مدفوعة ثم نوزعت ثم اعتُمدت لا تدخل ثانية؛ **مجموع الأسطر − shortfall = مبلغ الكشف** على أمثلة
  متعددة، ومحاولة التزام كشف بمجموع مختلف تُرفض (القيد المؤجَّل).
- [ ] 2.5 **اختبار فاشل (095) — الأسطر الأخرى:** `linen_share` ثابت 1200 حين
  `price_linen_halalas>0`؛ `waiting_share` 740 لرسم 1000؛ `cancellation_share` 1848 لرسم 2500،
  و5174 لإلغاء كامل بعد «في الطريق»، ولا سطر لمُلغاة قبل القبول (`partner_id` فارغ) أو بلا رسم أو
  بلا سطر فاتورة للرسم؛ الخصم الجزئي (`partial_credit`) لا يغيّر أي سطر للشريك.
- [ ] 2.6 **اختبار فاشل (095) — الشريك الخاص:** مهمة `verified` لشريك `private` بأساس > 0 لا
  تنتج سطراً ولا كشفاً؛ وسطر حقيبتها المؤكّدة يبقى قابلاً للفوترة (`fn_task_kit_charged_halalas`).
- [ ] 2.7 **اختبار فاشل (095) — reclean:** منفِّذ ≠ مقصّر (+5174 و−5174)، منفِّذ = مقصّر (يتعادلان في
  كشف واحد)، لا سطر فاتورة للمضيف على `reclean`، الخصم الأكبر من دخل الأسبوع ⇒ كشف مبلغه 0 و
  `shortfall = 2174` يُرحَّل مرة واحدة فقط (`unique (source_payout_id)`).
- [ ] 2.8 **اختبار فاشل (095) — الكشف الصفري/السالب/المحجوز:** لا تحويل (`transfer_required =
  false`، بلا `provider_ref`)؛ شريك بلا `provider_account_ref` ⇒ `pending` + `no_payout_account` ويُدرج
  تنبيه `ops`؛ **`fn_payout_refresh_holds()` تُفرج عن الكشف حين يُكتب الحساب عبر `fn_ops_update_partner`
  (يُحاكى بتحديث `partners` بدور `ops` في الحامل) دون أن تكتب 0018 جدول `partners`** (اختبار أن
  الدالة لا تحوي `update partners`).
- [ ] 2.9 **اختبار فاشل (095) — الثبات والتعديل:** `UPDATE/DELETE` على الأسطر مرفوضان لكل دور بما فيه
  `ops`؛ `manual_adjustment` بلا سبب أو فاعل مرفوض؛ التعديل المعلّق يظهر في الكشف التالي فقط؛
  الكشف السابق لم يتغيّر.
- [ ] 2.10 **اختبار فاشل (095) — إعادة التشغيل والهوية:** تشغيل `fn_close_partner_payout_week` مرتين
  لا يضيف سطراً ولا كشفاً؛ غير الاثنين مرفوض؛ بدور غير `ops` مرفوض؛ أسبوع قديم يكتب `audit_log`؛
  فاعل التشغيل الآلي `system:cron:payouts-close` يظهر في `audit_log`/الأحداث؛ الجسم يُستدعى
  مباشرةً بدور التطبيق (غلاف الجدولة رقيق).
- [ ] 2.11 **اختبار فاشل (095) — الحالات:** انتقالات `fn_payout_*` المسموحة فقط؛ لا تراجع من
  `succeeded`؛ `fn_payout_apply_provider_event` idempotent (الحدث مرتين لا يغيّر `paid_at` ولا
  يكرّر إشعاراً)، نجاح يصل والكشف `pending`، `failed` متأخر بعد `succeeded` يُتجاهل ويُنبَّه عليه،
  `confirmed_amount` ≠ المبلغ ⇒ إشعار انحراف؛ إعادة محاولة كشف `succeeded` مرفوضة.
- [ ] 2.12 **اختبار فاشل (095) — سياسات H5:** لكل سياسة مُستبدَلة (`partner_payouts_ops_all`،
  `inventory_ledger_ops_all`، `kit_deliveries_ops_all`، `task_kit_usage_ops_all`) تأكيدان:
  **(أ) بقاء الحالات** — `ops` تقرأ كل الصفوف وتستدعي الـRPC المقابلة بنجاح، والشريك يقرأ صفوفه فقط؛
  **(ب) الإغلاق** — INSERT/UPDATE/DELETE مباشر من `ops` يفشل؛ ولكل سياسة تعليق `COMMENT` بالسبب. شريك
  آخر والمضيف لا يريان شيئاً.
- [ ] 2.13 تنفيذ `packages/db/sql/082_partner_payouts_and_share.sql` (idempotent، يمنح كائناته هو):
  الأعمدة والجداول والقيود (`design.md` §2)، `fn_partner_share_halalas`، `fn_riyadh_week_start`، إعادة
  كتابة `fn_task_partner_share_halalas` لتستدعي الجديدة (مع `drop function if exists` عند تغيير
  التوقيع وتعديل سطر المنح في مكانه + تأكيد `to_regprocedure(<القديم>) is null`)، تعديل سطر مصدر النسبة
  في `fn_price_turnover_task` **فوق نسخة 0007**، القيد المؤجَّل لـ`partner_basis_halalas`، الأسطر
  والكشف `fn_close_partner_payout_week` والدوال `fn_payout_*` و`fn_add_payout_adjustment`، العروض
  والامتيازات (سحب الأعمدة بنمط 011 §6 ويُنقل ما يُعرَّف بعد 011 إلى هذا الملف لا إلى 011)،
  تشديد السياسات، وإدراج الإشعارات بوسم `notif-emits`.
- [ ] 2.14 تحديث `packages/db/src/schema/{billing,partner,task}.ts` بالأعمدة والجداول والقيود **بنفس
  الاسم والشرط** (درس ⟨w3-04⟩)، ثم `npm run generate --workspace=@foumn/db` ومراجعة الهجرة
  المولَّدة، ثم `npm run supabase:migrations --workspace=@foumn/db`.
- [ ] 2.15 تسجيل `payouts-close` (`0 5 * * 1` UTC) و`payouts-submit` (`*/15 * * * *`) في **سجل
  الجدولة** `(name, schedule, kind http|sql, target)` الذي يملكه Guardian (060) — لا بعدّ رقم في
  اختبار 050 — + تأكيد أن المسار يطابق `^/api/cron/[a-z0-9-]+$`.

## 3. مزوّد التحويل والمسارات (vitest أولاً)

- [ ] 3.1 **اختبار فاشل:** عقد `PaymentProvider.createPartnerTransfer/getTransfer/parseTransferWebhook`
  على `MockPaymentProvider`: نجاح، رفض فوري، نجاح متأخر، **نفس مفتاح العملية ⇒ نفس `providerRef`
  بلا تحويل ثانٍ**، مبلغ غير صحيح/سالب يُرفض، عملة غير `SAR` تُرفض.
- [ ] 3.2 تنفيذ توسعة الواجهة والمحوّل الوهمي (بلا تبعية جديدة؛ نمط 0017) + متغيّر بيئة اختبار لعنوان
  المزوّد الأساسي (مقبس 0019).
- [ ] 3.3 **اختبار فاشل:** مسار `payouts-submit` — `fn_payout_refresh_holds` أولاً؛ كشف `pending`
  غير محجوز يُرسَل بمفتاح `payout:<id>:a1` ويُسجَّل `processing`؛ فشل شبكة ⇒ يبقى `pending` والتشغيل
  التالي بنفس المفتاح؛ كشف محجوز أو `transfer_required=false` لا يُرسَل أبداً؛ `processing` أقدم من 6
  ساعات يُستعلَم عنه؛ أقدم من 72 ساعة ينبّه `ops`؛ بلا `CRON_SECRET` صحيح ⇒ 401.
- [ ] 3.4 تنفيذ `apps/web/app/api/cron/payouts-close/route.ts` و`payouts-submit/route.ts` (غلاف رقيق
  بهوية `ops` ومعرّف فاعل `system:cron:payouts-*` ثم RPC فقط).
- [ ] 3.5 **اختبار فاشل:** ويبهوك `transfer.*` عبر `api/webhooks/payments` — توقيع فاشل 400، تخزين
  فاشل 503، حدث مكرّر لا يعيد التطبيق، `succeeded` قبل تسجيل الإرسال، `failed` بعد `succeeded`، إعادة
  جلب `getTransfer` قبل الفعل، عدم تطابق المبلغ ⇒ انحراف.
- [ ] 3.6 تنفيذ معالجة أحداث التحويل فوق الصندوق الدائم من 0017 (لا صندوق ثانٍ).
- [ ] 3.7 **اختبار فاشل ثم تنفيذ:** `fn_payout_retry` عبر إجراء خادم: مفتاح `a2`، رفض إن كان
  `getTransfer(a1)` ناجحاً (يُعلَّم مدفوعاً بدل الإرسال)، سبب مطلوب وفاعل في `audit_log`.

## 4. دفتر المخزون (pgTAP أولاً)

اختبارات: `096_kit_ledger.sql`، `097_kit_consumption_and_low_stock.sql`.

- [ ] 4.1 **اختبار فاشل (096):** إلحاقية — `UPDATE/DELETE` على `inventory_ledger` يفشلان لـ`ops` وغيره؛
  لا حذف تعاقبي؛ `ops_all` استُبدل (يغطيه 2.12).
- [ ] 4.2 **اختبار فاشل (096):** الرصيد = مجموع الدفتر عبر `partner_kit_balances` و`fn_kit_balance`
  بعد تسليم ثم استهلاك ثم تعديل؛ لا عمود رصيد؛ إدراج يجعل الرصيد سالباً يُرفض من أي مسار (القيد
  المؤجَّل)؛ التعديل السالب الأكبر من الرصيد يُرفض برسالة تذكر الرصيد؛ بلا سبب/فاعل يُرفض؛ التصحيح
  بتعديل معاكس يُبقي القيدين.
- [ ] 4.3 **اختبار فاشل (096):** التسليم — `fn_record_kit_delivery` بدور `ops` فقط، الرصيد يرتفع
  فوراً، `awaiting` ثم `received` عند التأكيد بنفس الكمية، `contested` عند كمية مختلفة بلا تغيير
  الرصيد، وسم «غير مؤكَّد» بعد 72 ساعة (بتقديم الساعة)، وإغلاق المتابعة بسبب؛ شريك آخر لا يؤكد
  تسليم غيره.
- [ ] 4.4 **اختبار فاشل (097) — الاستهلاك:** إكمال مهمة بلا تأكيد لا يكتب سطراً؛
  `to_regprocedure('fn_task_kit_consumption()') is null` والمشغّل القديم غير موجود؛ `fn_consume_task_kit`
  مرتين ⇒ سطر واحد (`unique (task_id) where reason='task'` و`unique (task_id)` على الاستخدام)؛ رصيد
  0 ⇒ `unavailable` بلا سطر دفتر وبلا حجب إكمال؛ `fn_task_kit_charged_halalas` = سعر الحقيبة عند
  `placed` و0 عند `unavailable` (12500 ⇒ 10000)؛ عاملان على الحقيبة الأخيرة ⇒ واحد `placed` وواحد
  `unavailable` والرصيد 0؛ عامل غير معيَّن يُرفض.
- [ ] 4.5 **اختبار فاشل (097) — التنبيه:** العتبة من `fn_kit_weekly_consumption`: 72 استخداماً في 28
  يوماً ⇒ 18، أقل من 14 يوماً ⇒ 7، استهلاك صفر ⇒ 7؛ تنبيه عند **العبور** مرة وصمت عند البقاء تحت
  العتبة (يحفظ ⟨inv-01⟩ وكبح 0003 — لا يُكرَّر تعريفهما).
- [ ] 4.6 تنفيذ `packages/db/sql/083_kit_stock_ledger.sql`: الأعمدة والقيود (`design.md` §2)،
  مشغّلات الإلحاقية والرصيد غير السالب، دوال §7، `fn_kit_weekly_consumption`، تعديل
  `fn_inventory_low_stock_check`، `drop trigger if exists trg_turnover_tasks_kit_consumption` و
  `drop function if exists fn_task_kit_consumption()` (idempotent مع حذف 0011)، العروض والسياسات. +
  تحديث `schema/kit.ts` بنفس الأسماء، وتوليد الهجرات.
- [ ] 4.7 **اختبار فاشل ثم تنفيذ (بذر):** صفوف `kits`/`kit_items` الثمانية (فئتان × أربعة أنواع)
  ببذر idempotent؛ اختبار يقارن الأسعار (2500/3500) بـ`KIT_GROSS_HALALAS` ويفشل عند أي انحراف؛ إلغاء
  الحقيبة العائلية 4500 وتحديث تأكيدات `040_pricing.sql` التي تذكرها.

## 5. التكامل مع 0011 و0014 و0017 و0013

- [ ] 5.1 **اختبار تكامل بعد دمج 0011:** عملية `confirm_kit` (0011) تستدعي `fn_consume_task_kit`؛
  نتيجة `unavailable` تُرجع للعامل «لا حقيبة — تابع» دون حجب. 0018 لا يبني الخطوة (ملك 0011).
- [ ] 5.2 **اختبار تكامل بعد دمج 0017:** سطر الفاتورة يستهلك `fn_task_kit_charged_halalas`؛ مهمة
  بحقيبة `unavailable` = 10000 والضريبة 1304 داخلها (`net 8696 + vat 1304 = 10000`).
- [ ] 5.3 **طلبات تنسيق (لا كتابة في ملفاتهم):** 0014 — معامل `p_provider_account_ref` في
  `fn_ops_update_partner` وقسم «تحويلات متعثرة» في `ops/partners` وبند `partner_basis_halalas` في
  `fn_ops_set_task_price`؛ 0007 — إعادة كتابة `partner_basis_halalas` من `fn_reprice_unpriced_task`؛
  0017 — استهلاك الدالتين. تُسجَّل في تقرير التسليم وتُدرَج بـ`/opsx:update` في تغييراتهم.
- [ ] 5.4 **سجل القوالب (0013، D-4):** تسجيل أحداث 0018 بوسم `notif-emits` على الدوال المُدرِجة —
  واتساب: `payout_sent`، `payout_failed`، `kit_delivery_recorded`؛ `in_app` للعمليات: `payout_held`،
  `payout_discrepancy`، `kit_delivery_contested`، `kit_delivery_unconfirmed` — وطلب إدراجها في سجل
  0013 (القوالب غير المعتمدة عند Meta تُسجَّل بحالة اعتماد).

## 6. بيانات التطوير والكتالوج

- [ ] 6.1 تحديث `apps/web/src/lib/dev-data.ts` ليطابق أشكال الاستعلامات الحقيقية خلال الانتقال؛ تُحذف
  الدوال عند ربط القاعدة (القسم 7).
- [ ] 6.2 بذر تطويري في `db:seed` عبر دوال الانتقال لا بإدراج مباشر: شريكان (أحدهما بلا
  `provider_account_ref`)، مهام `verified` على أسابيع بأسعار حيّة، تسليم، استهلاك، نزاع، `reclean`،
  وإلغاء برسم.

## 7. الشاشات (بعد اعتماد القسم 0 فقط)

- [ ] 7.1 **اختبارات فاشلة** (Vitest + Playwright للمسارات الحرجة) لكل شاشة: `partner/inventory`
  (حالة منخفض، تأكيد استلام بكمية مختلفة)، `partner/payouts` (حالات الكشف، التصدير، غياب
  الأساس/النسبة/الضريبة من الصفحة والملف)، `ops/kits` (رفض بلا سبب، رفض أكبر من الرصيد بذكر
  الرصيد، تسليم يرفع الرصيد)؛ مع `data-testid` للإجراءات الحرجة بأسماء يطلبها 0019.
- [ ] 7.2 `/stitch partner/inventory` — `foumn-stitch-implementer`؛ ربط `getPartnerInventory` بالاستعلام
  الحقيقي (`withRole`)؛ **`KitBadge` و`Banner` من 0009 كما هما — لا استخراج من `TaskCard`**؛ ثم الحالة
  `implemented`.
- [ ] 7.3 `/stitch partner/payouts` — كشف + تفصيل + تصدير (إجراء خادم يستدعي `export-csv.ts`)، حالات
  الكشف بـ`StatusPill`.
- [ ] 7.4 `/stitch ops/kits` — `DataTable` + حوارات `Dialog` + لسان المتابعة.
- [ ] 7.5 قسم «تحويلات متعثرة» في `ops/partners` — تنسيق مع مالك 0014 (يُبنى هناك على استعلامات
  0018 وعمليتَي إعادة المحاولة؛ لا شاشة رابعة).
- [ ] 7.6 مفاتيح `@foumn/i18n` (عربي فقط للمضيف/الشريك/العمليات): `partner.inventory.*`،
  `partner.payouts.*` (حالات الكشف وأسباب الحجز والفشل بعربية بسيطة)، `ops.kits.*`، رسائل الرفض؛
  التنسيق عبر `formatSar`/`formatDate` من `@foumn/i18n` فقط (V-5). لا عربي مُضمَّن في `.tsx`.
- [ ] 7.7 فحص ما قبل التسليم (`ui-ux-pro-max` للوصولية فقط، `foumn-arabic-ui` للـRTL والأرقام):
  خصائص منطقية، توكنز، تباين AA فاتح/داكن، 360px، `prefers-reduced-motion`، أرقام Plex Mono،
  لا hex خام، هدف لمس 48px تحت `lg`.

## 8. التحقق (الدليل قبل الادّعاء)

- [ ] 8.1 `npm run typecheck` ← **المتوقع:** 7 حزم بلا أخطاء.
- [ ] 8.2 `npm run lint` ← **المتوقع:** 7 حزم نظيفة (يشمل منع الخصائص الفيزيائية).
- [ ] 8.3 `npm run test` ← **المتوقع:** أخضر؛ يشمل متجهات `partner-share` وتكافؤها مع كتلة `094` وعقد
  المحوّل الوهمي ومسارات الـcron والويبهوك.
- [ ] 8.4 `npm run test:rls --workspace=@foumn/db` ← **المتوقع:** أخضر؛ ملفات 094–097 تمرّ **بدور
  `foumn_app`** مع الأساس القائم (لا تأكيد يُحذف أو يُخفَّف ليمرّ البناء).
- [ ] 8.5 `npm run build` ← **المتوقع:** نجاح التطبيقين.
- [ ] 8.6 `npm run supabase:migrations --workspace=@foumn/db` ثم `git diff --exit-code
  supabase/migrations` ← **المتوقع:** لا انجراف.
- [ ] 8.7 `openspec validate 0018-partner-payouts-kits-ledger --strict` و`openspec validate --all
  --strict` ← **المتوقع:** valid.
- [ ] 8.8 **على الشجرة المحلية فقط** (`db:up` + `db:seed`): تشغيل `fn_close_partner_payout_week` على
  أسبوع بذر ← مطابقة يدوية لكشف شريك واحد: مجموع الأسطر = المبلغ = المحوَّل في المحوّل الوهمي. الطبقة
  الحيّة: يطبّق المنسّق بعد إذن ويشغّل `provision:verify` فقط (قراءة).
- [ ] 8.9 لقطات الشاشات الثلاث (فاتح/داكن، 360px) مرفقة بحالة `implemented`.

## 9. التوثيق والإغلاق

- [ ] 9.1 تحديث `PROGRESS.md`: تأشير البندين 3 و4 من M4 **فقط بعد** 8.1–8.7؛ سطر في «سجل
  التحديثات»؛ المحوّل الحقيقي للمزوّد مذكور معلّقاً لا مؤشَّراً.
- [ ] 9.2 `LESSONS.md`: مُدخل **«ثلاث صيغ لرقم واحد: نصيب الشريك»** (`design.md` §1 — نسخ core وSQL
  والثابت الحرفي 70 تباعدت ولم يكتشفها اختبار لأن كل نسخة كانت صحيحة داخل ملفها) + سطر في «القواعد
  المستخلصة»؛ ومُدخل ثانٍ إن فاجأ شيء (مثل `ops_all` الذي أبطل «إلحاقي فقط»).
- [ ] 9.3 تحديث `docs/product/02-pricing.md` سطراً: أساس نصيب الشريك (تنظيف+عاجل+موسم بلا الحقيبة)،
  قاعدة التقريب، ملاءات 1200 ثابتة، 85% على رسم الإلغاء، وأسعار الحقيبة 2500/3500 (D-1).
- [ ] 9.4 **مراجعة شاملة للفرع** (القاعدة 22): `specialized-codebase-archaeologist` بقائمة الملفات
  المتغيّرة صراحةً وتنبيه أن ما عداها قد يكون عمل وكلاء شقيقة؛ تُعالَج الملاحظات في الفرع نفسه.
- [ ] 9.5 الأرشفة `/opsx:archive` فقط بعد النشر والتحقق (الدمج ينشر — القاعدة 30)، ثم `openspec
  validate --specs --strict` وسطر «سجل التحديثات».

## توجيه الوكلاء

| القسم | الوكيل | ملاحظة |
|---|---|---|
| 0 (اعتماد التصميم) | `design-persona-walkthrough` ← `design-ui-finish-gate-reviewer` | الأخير بوابة `approved` |
| 1 (core النقي) · 3 (المزوّد والمسارات) | `engineering-payments-billing-engineer` | المالك الرئيسي لمنطق المال والويبهوك والمحوّل |
| 2 (نصيب الشريك والكشف) | `foumn-rls-guardian` + `engineering-payments-billing-engineer` | الأول يملك السياسات وpgTAP والاختبار الكتالوجي؛ الثاني صيغ المال |
| 2 (مطابقة الكشف والانحراف والترحيل) | `finance-bookkeeper-controller` | يراجع القيد المؤجَّل وعرض المطابقة والكشف الصفري/السالب |
| 4 (دفتر المخزون) · 6 (البذر) | `foumn-rls-guardian` | الإلحاقية والرصيد غير السالب والصلاحيات |
| 4 (سلوك المخزون: العتبة، الأيام المتبقية، المحتويات، التسليم) | `supply-chain-strategist` | يراجع الافتراضات التشغيلية (سؤال 3) قبل التثبيت |
| 5 (التكامل والقوالب) | `engineering-payments-billing-engineer` + `foumn-worker-ux-agent` | خطّاف الحقيبة في تطبيق العامل |
| 7 (الشاشات) | `foumn-stitch-implementer` (التنفيذ) + `engineering-frontend-developer` (الاستعلامات والإجراءات والتصدير والـi18n) | لا تنفيذ قبل `approved` |
| 8–9 (تحقق، توثيق) | المنسّق | الأوامر ومخرجها في الرد |
| 9.4 (مراجعة ما قبل الدمج) | `specialized-codebase-archaeologist` | قراءة فقط |

قواعد الإطلاق (`AGENTS.md`): Sonnet بجهد High لوكلاء البناء · مالك واحد لكل مسار · وكلاء يكتبون
ملفات مصدرية بالتوازي ⇒ `isolation: worktree` (القسمان 2 و4 يلمسان ملفي SQL مختلفين `082`/`083`
فيمكن توازيهما؛ الأول يسبق الثاني في الدمج) · لا `npm install` من وكيل فرعي · لا اتصال بالنسخة
الحيّة من أي وكيل.
