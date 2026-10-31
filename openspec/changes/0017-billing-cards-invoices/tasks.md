# Tasks — 0017 الفوترة والبطاقات والفواتير

**الترتيب مقصود:** (أ) بوابة التصميم والأسئلة التي تحجب البناء، (ب) الحراسة والتسعير (أساس لا
يُبنى فوقه شيء قبل أن يُثبَت)، (ج) المنفذ والمحوّل الوهمي، (د) البطاقات والخصم والحظر، (هـ) الفاتورة
والإشعار الدائن، (و) الإلغاء والضمان، (ز) الواجهة، (ح) المطابقة والمحاكاة الشاملة، ثم التحقق والإغلاق.
**كل بند تنفيذ يسبقه بند يكتب اختباره الفاشل** (TDD). لا `npm install` من وكيل فرعي؛ المنسّق
وحده يثبّت. كل أمر يكتب على **النسخة الحيّة** «اسأل أولاً» (`AGENTS.md`).

`⟨…⟩` = رقم القسم في `design.md`. **المرجع الملزم للقرارات والملكية:** `docs/product/05-mvp-change-review.md`
(D-1…D-17 وجدول §2). pgTAP لهذا التغيير **056–059** (056 طرق الدفع والبوابة والرصيد · 057 الخصم والمحاولات
والحظر والـwebhook · 058 الترقيم والـQR والإشعار الدائن وعدم التعديل وعدم الحضور والانجراف · 059 **مولَّد**
من `*.vectors.json`). ملفات SQL: `045_payments_and_prepaid.sql` لي، وتعديلات `030`/`040` بالترتيب
0007 ← 0017 ← 0018 (و0011 قبلي في `040`). كل ملف يمنح كائناته هو؛ `011` لا يذكر ما يُعرَّف بعده؛ كل تغيير
توقيع = `drop function if exists <القديم>` + تعديل سطر المنح في مكانه + تأكيد `to_regprocedure(<القديم>) is null`.

## 0 — ما يسبق الكود

- [ ] **أسئلة تحجب البناء** تُرسَل للمؤسس والمحاسب (القائمة A1–A11 في ⟨§1.2⟩ من `design.md`).
      الأسئلة التي لا يُبنى قبل جوابها: **A6** (ضريبة الدفعات المقدَّمة)، **هوية البائع** (اسم قانوني،
      رقم ضريبي — بدونها لا إصدار)، **A5** (خصم لكل مهمة أم مجمَّع). الباقي افتراضات قابلة للاستبدال.
- [ ] تحديث `docs/decisions/0005-vat-inclusive-pricing-and-foumn-as-principal.md` (البديل 3 منجرف
      عن العقد: الفاتورة الأسبوعية قائمة في العقد وM4) — مهمة صغيرة بقرار المؤسس.
- [ ] **اسأل أولاً:** إضافة تبعيتين لـ`apps/web` فقط — (1) مكتبة PDF (حسب نتيجة التجربة ⟨§9.2⟩)،
      (2) مكتبة مصفوفة QR صغيرة. المنسّق يثبّتهما بعد موافقة صريحة؛ لا شيء في `packages/*`.
- [ ] تأكيد التواقيع مع المالكين قبل الكتابة: `fn_recompute_task_for_booking` (0007 — **الاسم الفعلي**، لا
      `fn_upsert_turnover_task`) و`fn_create_manual_task` لحارس الحظر ⟨§7.3⟩؛ `fn_dispatch_begin` (0008) لبوابة الدفع
      وحالة `awaiting_payment_method` ومعامل التجاوز؛ `fn_ensure_task_invoice_line` و`fn_task_price_components`
      (0007) و`fn_task_kit_charged_halalas` (0018)؛ حدثا `guest_present`/`guest_left_after_wait` (0011، D-14).
- [ ] **إحالات لا بناء هنا:** خطوة البطاقة الاختيارية في نهاية الإعداد = 0015 (تحيل إلى قسم الدفع)؛ شريط «بانتظار
      وسيلة دفع» في «اليوم» = 0016؛ زر «تجاوز بوابة الدفع» في لوحة العمليات = 0014. يُبلَّغ كلٌّ منها بالتواقيع.
- [ ] **تسجيل قوالبي في سجل 0013** (D-4) بوسم `notif-emits` في الدالة المُدرِجة: `charge_failed` `billing_blocked`
      `invoice_issued` `no_show_credit` ⟨§10⟩؛ وما عداها لا يُرسل للمضيف (حالات ظاهرة على الشاشة).

## 1 — اعتماد التصميم (بوابة Stitch)

> `design/stitch/host/invoices/` فارغ اليوم: لا `spec.md` ولا شاشة `approved`.

- [ ] `design-persona-walkthrough`: جولة أبو فهد (4 وحدات، بطاقة وفاتورة واحدة) وأم سعود (25 وحدة،
      رقم ضريبي، تصدير) على: قائمة الفواتير، تفصيل فاتورة، قسم الدفع (بطاقة/رصيد/لافتة الحظر)، تأكيد
      الإلغاء بالرسم، التصدير.
- [ ] كتابة `design/stitch/host/invoices/spec.md` (والشاشات الفرعية: `payment-method` وتأكيد الإلغاء إن
      لزم) من `_TEMPLATE`، وربط كل hex بتوكن `--fn-*`، وحالات: فارغة، تحميل (`Skeleton` بشكل البيانات)،
      موقوف، «جارٍ تجهيز الملف»، فشل 3DS.
- [ ] `design-ui-finish-gate-reviewer` ثم `design/handoff/CHECKLIST.md`؛ الحالة `approved`. **لا
      يُنفَّذ قسم 11 قبلها** (`foumn-stitch-implementer` يرفض).

## 2 — المنفذ والمحوّل الوهمي (`packages/core`، بلا قاعدة بيانات)

- [ ] اختبارات vitest الفاشلة `core/payments/keys.test.ts`: مفاتيح ⟨§3⟩ حتمية (نفس المدخل = نفس
      المفتاح)، لا توقيت ولا عشوائية، تتغيّر بتغيّر `cycle`/`attempt`. + `keys.vectors.json`.
- [ ] تنفيذ `core/payments/{provider.ts,keys.ts}` (الأنواع بـ zod، `Halalas` عدد صحيح فقط).
- [ ] اختبارات `fake-provider.test.ts` فاشلة تغطي **كتالوج الفشل** ⟨§3⟩: نجاح، رفض رصيد، رفض بطاقة
      مسروقة، تحدي 3DS على خصم دون حضور، مهلة ثم نجاح (الخصم سُجّل رغم الخطأ — `getCharge` يجده)، مهلة دائمة،
      خصمان بالمفتاح نفسه ⇒ خصم واحد، webhook مكرر ×3، webhook بترتيب معكوس، توقيع مُحرَّف.
- [ ] تنفيذ `FakePaymentProvider` (ساعة تُحقَن، مخزن بمرجع التاجر، لا شبكة).
- [ ] اختبار فاشل: `parseWebhook` الوهمي يرفض توقيعاً خاطئاً بـ`InvalidSignatureError` ويُطبِّع الأنواع.

## 3 — التسعير (مصدر واحد)

- [ ] **تحديث العقود اللازم أولاً:** اختبارات `core/pricing/quote.test.ts` تفشل بعد تحويل الثوابت لمعاملات
      (تُكتب أولاً بالتوقيع الجديد `quoteTask(input, rates)`).
- [ ] اختبار فاشل لـ`published_rates` (pgTAP): يعيد صفوف `price_book` مع `plans.overage/deep` دون نسخ،
      ولا يُظهر سعراً لنوع وحدة بلا صفّ.
- [ ] اختبارات pgTAP فاشلة لـ`fn_price_turnover_task`: موسم مرة واحدة على الأساس فقط (استوديو 7,000 ⇒
      1,400؛ باقة ⇒ 0؛ خارج الموسم ⇒ 0؛ فترتا موسم متداخلتان ⇒ مرة واحدة)، ملاءات 1,500 لـ`partner_laundry`
      وصفر لغيره، ثابت `price_total = base+kit+urgent+season+linen+waiting`، تثبيت السعر بعد نشر موسم لاحق،
      مجموع استوديو+ملاءات = 8,500.
- [ ] هجرة: أعمدة `price_book` الجديدة (ملاءات، انتظار، دقائق عدم الحضور) بزرع لا يدهس سعراً معدَّلاً؛
      ترحيل `cancellation_ladder` إلى الكائن الجديد (idempotent) + دالة التحقق؛ جدول `price_seasons`؛ عمودا
      `price_season_halalas`/`price_linen_halalas`/`price_waiting_halalas` على المهام وحارس الأعمدة `011`
      و`fn_task_host_prices`. **اختبار كتالوجي:** أي عمود `price_%` جديد لا يقرؤه `foumn_app`.
- [ ] pgTAP فاشل: `to_regprocedure('fn_price_turnover_task(properties,task_kind,integer)') is null` بعد التعديل،
      والدالة الجديدة `SECURITY DEFINER` بـ`search_path = public, pg_temp`، و`fn_task_price_components`
      (توقيعها الجديد بأعمدة `season/linen/waiting`) تُرجع مكوّنات مجموعها `price_total`.
- [ ] تعديل `fn_price_turnover_task` بـ`drop function if exists` ثم `create` (موسم + ملاءات + سريان
      `valid_from <= p_now`) وسطر المنح في مكانه، وتوسيع `fn_task_price_components` (بعد 0007، قبل 0018) —
      **بعد** أن يفشل ما سبق.
- [ ] pgTAP فاشل ثم تنفيذ: **أعمدة `price_book` الحسّاسة** (`partner_share_pct` وما يضيفه 0018) تُسحب عن غير `ops`؛
      الجدول `ops` فقط، والآخرون يقرؤون `published_rates` (عرض `security definer` بأعمدة صريحة) — اختبار كتالوجي أن
      host/partner/worker لا يقرؤون `partner_share_pct` من أيٍّ منهما. العرض والمنحة في `045`.
- [ ] تحويل `core/pricing/price-book.ts` إلى fixtures + `PublishedRates` (zod) + قاعدة ESLint
      `no-restricted-imports` تمنع استيراده من غير الاختبارات.
- [ ] `quote.vectors.json` + اختبار core يقرؤه + سكربت توليد pgTAP التكافؤ + CI `git diff --exit-code`
      ⟨§12⟩. تكافؤ VAT: `splitVatInclusive` ≡ `round(total*15/115)` على 1…200,000 هللة.
- [ ] اختبار فاشل ثم `fn_publish_price`: ops وحدها، لا `valid_from` ماضٍ، سجل `audit_log`، لا أثر على
      مهام قائمة، المهمة اللاحقة تأخذ السعر الجديد، `host_owner` يُرفض.

## 4 — الحراسة البنيوية (يملكها `foumn-rls-guardian`)

- [ ] اختبارات pgTAP فاشلة (دور `foumn_app`، وكل دور): ops تحاول `DELETE` فاتورة مُرقَّمة ⇒ مرفوض؛
      `UPDATE` إجمالي/رقم/`qr`/`issued_at` ⇒ مرفوض؛ بند أو إشعار دائن مُرقَّم لا يُعدَّل ولا يُحذف؛
      `prepaid_ledger` و`task_cancellation_charges` و`payment_gate_waivers` append-only؛ لا `UPDATE` لـ`status` الفاتورة خارج
      `fn_refresh_invoice_settlement`؛ إدراج بند في فاتورة غير مسوّدة مرفوض (سباق الإصدار)؛ لا سياسة كتابة
      لأي دور على الجداول المالية؛ فحص آلي أن كل جدول مالي له مشغّلات الحراسة ⟨§8.4⟩.
- [ ] **بنود H5 لسياسات الفواتير** (مراجعة 05): كل سياسة تُستبدل أو تُحذف (`invoices_ops_all` وأخواتها) لها (أ) سبب
      مكتوب في تعليق السياسة الجديدة، (ب) اختبار pgTAP يثبت بقاء المسارات المشروعة (ops تقرأ، المضيف يقرأ مؤسسته
      فقط، الدوال `SECURITY DEFINER` تكتب).
- [ ] تنفيذ: استبدال `*_ops_all` بـ`*_ops_select`، سحب منح الكتابة **في `045`** (لا `011`)، المشغّلات، وقيد
      `invoices_number_iff_issued`.
- [ ] pgTAP: عرض `host_payment_methods` و`host_payment_history` بلا `provider_token`/`provider_ref`؛
      المضيف يرى مستندات مؤسسته فقط (وأخرى ⇒ صفر صفوف)؛ الشريك والعامل صفر صفوف مالية.
- [ ] مراجعة `041_invoice_integrity.sql` §7 (إلغاء وإعادة إصدار w3-01 و`partial_credit` w3-05) **أولاً** بما
      يطابق ⟨§8.3⟩ و⟨§8.4⟩ (المجموع = البنود فقط؛ `void` للمسوّدات) — يفشل ثم يُعدَّل الكود.

## 5 — طرق الدفع وحفظ البطاقة بـ3DS

- [ ] pgTAP فاشل: `payment_methods` — بطاقة فعّالة واحدة لكل مؤسسة (الفهرس الجزئي)، التفعيل يستبدل
      السابقة ذرّياً، فشل التحقق لا يمسّ الفعّالة القديمة، لا `provider_token` في العرض الآمن.
- [ ] تنفيذ الجدول والمخطط والدوال `fn_begin_payment_method` / `fn_activate_payment_method` /
      `fn_fail_payment_method`، وحذف `organizations.payment_token` **بعد** فحص فراغه على النسخة (اسأل أولاً).
- [ ] اختبار تكامل (vitest + `FakePaymentProvider`) فاشل: جلسة حفظ ⇒ webhook `card.setup.succeeded` ⇒ البطاقة
      فعّالة؛ تحدي لم يكتمل ⇒ لا بطاقة؛ رفض ⇒ سبب مفهوم؛ استبدال بطاقة بطاقتان في سباق ⇒ واحدة فعّالة.
- [ ] إجراء خادم `startCardSetup` (يعيد جلسة المزوّد فقط) + معالجة العودة (الصفحة تنتظر الـwebhook ولا
      تثق بالعودة ⇒ «جارٍ التحقق»).
- [ ] **بوابة التوزيع (D-6)** — pgTAP فاشل ثم `fn_task_payment_gate(task)`: مهمة مضيف بلا بطاقة ولا رصيد ولا إقرار ⇒
      `fn_dispatch_begin` تعيد `awaiting_payment_method`، تبقى `scheduled` (لا `escalated`، لا زيادة في
      `start_attempts`)، حدث `dispatch_awaiting_payment_method` **مرة واحدة**؛ رصيد يغطي السعر أو بطاقة فعّالة أو
      إقرار ⇒ تبدأ بالكنس التالي بلا تدخل؛ `fn_ops_waive_payment_gate(task, reason)` ops وحدها وسبب إلزامي،
      و`host_owner`/`partner_admin`/`worker` مرفوضون؛ **لا بوابة في `fn_accept_offer`** (اختبار أن الدالة لا تذكر
      الدفع). الاستدعاء داخل `fn_dispatch_begin` يُنسَّق مع 0008 (المالك).

## 6 — الخصم والمحاولات والرصيد والحظر

- [ ] pgTAP فاشل — الإنشاء **داخل `fn_ensure_task_invoice_line`** (لا في المشغّل): اعتماد مهمة يُنشئ `payments`
      **قبل** أي نداء (مرجع `task:<id>`)؛ طريق إعادة تسعير مهمة `unpriced` معتمَدة ينتج دفعة واحدة ببند واحد؛ مهمة
      `unpriced` ⇒ لا بند ولا دفعة؛ إعادة الاعتماد بعد النزاع لا تُنشئ ثانياً ولا بنداً؛ المبلغ = مجموع
      `fn_task_price_components` مع الحقيبة من `fn_task_kit_charged_halalas`؛ انتظار 45 دقيقة ⇒ دفعة 8,500 وبند
      `waiting_fee` واحد و`price_waiting_halalas = 1500`؛ 30 دقيقة بالضبط ⇒ بلا رسم.
- [ ] تنفيذ: امتداد `fn_ensure_task_invoice_line` (ملف `040`، بعد 0011 وقبل 0018)، `fn_task_wait_minutes`،
      `price_waiting_halalas`، `payment_attempts`، ومصدر الرصيد.
- [ ] pgTAP فاشل — **قفل السعر بعد التحصيل (R13)**: رفع وخفض سعر مهمة بدفعة `succeeded` عبر `fn_reprice_unpriced_task`
      وإعادة تسعير المحرك و`fn_ops_set_task_price` (0014) ⇒ مرفوضة برسالة تذكر الإشعار الدائن؛ تغيير قبل
      التحصيل ⇒ يُحدَّث مبلغ الدفعة `pending` ويُحصَّل الجديد؛ دفعة عليها محاولة ⇒ مرفوض. ثم `fn_assert_price_mutable`.
- [ ] pgTAP فاشل — الرصيد: رصيد 20,000 يغطي 7,000 ⇒ 13,000 وبلا بطاقة؛ 5,000 لا يغطي ⇒ بطاقة 7,000 كاملة
      والرصيد 5,000؛ لا هبوط تحت الصفر؛ إنفاقان متزامنان (قفل المؤسسة) لا يتجاوزان الرصيد (يُبرهَن بجلستين
      في اختبار تكامل لا pgTAP وحده).
- [ ] تنفيذ `fn_spend_prepaid`, `fn_prepaid_balance`, `fn_topup_succeeded`.
- [ ] pgTAP فاشل — آلة الحالات: `fn_claim_due_payments` (SKIP LOCKED، إيجار، لا مطالبة مزدوجة)،
      `fn_record_charge_result` (idempotent على `(payment, cycle, attempt)`، نجاح لا يُعكس بفشل متأخر)،
      `fn_next_attempt_at` بالتواريخ: فشل الثلاثاء 10:00 ⇒ الأربعاء 10:00 ⇒ الجمعة 10:00 (من الأولى).
- [ ] تنفيذ الدوال و`/api/cron/charges` (يستعمل `PaymentProvider` المحقون) وتسجيل الوظيفة في `060`.
- [ ] اختبار تكامل فاشل بـ`FakePaymentProvider`: مهلة بعد خصم مسجَّل عند المزوّد ⇒ لا خصم ثانٍ (`getCharge`
      يحسم)، انهيار العامل بعد النداء وقبل التسجيل ⇒ يحسم الإيجار المنتهي، عاملان متزامنان ⇒ خصم واحد.
- [ ] pgTAP فاشل — الحظر: الفشل الثالث يفتح حظراً واحداً؛ `fn_org_billing_blocked` يمنع مهمة جديدة من
      المصدرين فقط (`fn_recompute_task_for_booking` و`fn_create_manual_task`) وتُسجَّل `billing_block_skips`؛ مهمة مقبولة وجارية لا تتأثر؛ فحص آلي أن لا
      `insert into turnover_tasks` خارج الدوال المصرَّح بها.
- [ ] تنفيذ الحظر ورفعه: بطاقة جديدة تحصّل المستحق ⇒ رفع؛ تفشل ⇒ يبقى؛ شحن يغطي ⇒ تسديد ورفع، أقل ⇒ يبقى؛
      `fn_ops_settle_payment_manually` (ops فقط، سبب إلزامي، `host_owner`/`partner_admin` مرفوضان)؛ استئناف
      الحجوزات المتخطّاة بعد الرفع عبر دالة 0007.
- [ ] **محاكاة «فشل خصم حتى الحظر بلا تدخل»** (اختبار تكامل على Postgres محلي `db:up`): مضيف ببطاقة
      `tok_decline_insufficient`، يُعتمد مهمة، تُشغَّل الدالة والعامل بساعة مُقفَزة (`p_now`) عبر t₀، +24س، +72س:
      يظهر `failed` وحظر مفتوح وإشعارات المضيف الثلاثة وتنبيه ops، ثم بطاقة `tok_ok` ⇒ يُحصَّل ويرتفع الحظر
      وتُنشأ المهام المتخطّاة — **دون أي استدعاء يدوي بين الخطوات**.

## 7 — الـwebhook

- [ ] اختبارات وحدة/تكامل فاشلة على `route.ts`: بلا توقيع أو بتوقيع خاطئ ⇒ 401 ولا تغيير، JSON فاسد ⇒ 400،
      رسالة مكررة ×3 (حتى بعد «إعادة تشغيل» العملية) ⇒ أثر واحد، نجاح ثم فشل متأخر ⇒ يبقى النجاح بعد
      `getCharge`، رسالة لخصم مجهول ⇒ 200 + تنبيه ops بلا أثر مالي، استثناء في التطبيق ⇒ 500 ولا يبقى تسجيل
      للحدث (المعاملة كلها تتراجع).
- [ ] pgTAP: `payment_webhook_events` فريد `(provider, event_id)`، لا عمود لجسم الرسالة الخام.
- [ ] تنفيذ المسار: `parseWebhook` ← معاملة `withOps("webhook:payments")` ← `fn_apply_payment_event`؛
      حذف `seenEventIds` وتعليق `TODO(M1)`.

## 8 — الفاتورة الأسبوعية والإشعار الدائن وQR

- [ ] pgTAP فاشل — الترقيم: إصدار فاتورتين متتاليتين ⇒ أرقام متتالية؛ فشل إصدار في منتصف المعاملة لا يترك
      فجوة (محاكاة استثناء بعد الحجز)؛ مسوّدة بلا بنود لا تُصدَر ولا تستهلك رقماً؛ إعادة تشغيل الوظيفة
      لا تكرّر فاتورة ولا تحرق رقماً.
- [ ] pgTAP فاشل — هوية البائع: لا صفّ/لا رقم ضريبي ⇒ لا إصدار ولا استهلاك رقم + تنبيه ops؛ شكل الرقم الضريبي.
- [ ] pgTAP فاشل — الجدول الزمني: اعتماد الأحد 23:50 ⇒ فاتورة ذلك الأسبوع؛ الاثنين 06:00 ⇒ التالي؛ تشغيل
      بـ`p_now` = الاثنين 05:00 بتوقيت الرياض يغلق الأسبوع المنتهي فقط.
- [ ] اختبارات QR: pgTAP على `fn_zatca_qr` (24,000 ⇒ `240.00`/`31.30` وطابع `2026-11-02T02:00:00Z`؛
      إشعار 2,500 ⇒ `25.00`/`3.26`؛ **لا `\n`** في الناتج؛ حقل > 255 بايت ⇒ استثناء؛ اسم بائع عربي)
      + اختبار core يفكّ المتجه المرجعي من دليل ZATCA (يُطابَق مع المصدر قبل نسخه) ويطابق مخرج SQL.
- [ ] pgTAP فاشل — اللقطة والإشعار الدائن: `document` يطابق البنود والمجاميع والـQR؛ إشعار على مسوّدة
      يُصدَر بعد الفاتورة مباشرة والفاتورة بكامل بنودها؛ على صادرة يُرقَّم فوراً؛ الخصم الأكبر من المفوتَر
      مرفوض؛ ضريبة الإشعار `round(c*15/115)`؛ مجموع الفاتورة لا يتغيّر أبداً.
- [ ] pgTAP فاشل — **هوية الجدولة (C4/D-16)**: `fn_issue_weekly_invoices(p_now)` جسم يشترط `ops` فيعمل بدور
      `foumn_app` عبر `test_as_ops()` ويكتب الفاعل `system:cron:billing-weekly` عبر الغلاف؛ الغلاف
      `fn_cron_issue_weekly_invoices` لا تستدعيه `foumn_app`؛ الوظيفة في **سجل الجدولة** (`kind = 'sql'`) لا عدّ رقم في 050.
- [ ] pgTAP فاشل — **إغلاق إعفاء `ops` (D-16)**: بعد إعادة كتابة `fn_bill_invoice` بـ`fn_grant_row_write` لكل صف،
      تنجح بدور `ops` وتنقل المهام إلى `billed` **دون** إعفاء في حارس الأعمدة؛ `update turnover_tasks set status`
      مباشر من `ops` مرفوض؛ ولا تعديل للفحص ④ في 060.
- [ ] تنفيذ: `invoice_counters`، `fn_vat_split` وحيدة (يعيد `fn_rederive_invoice_totals` استعمالها)،
      `fn_zatca_qr`، `fn_build_invoice_document`، `fn_issue_weekly_invoices` + غلافها + تسجيلها في سجل الجدولة
      `0 2 * * 1` وإعادة كتابة `fn_bill_invoice` على الجسم نفسه بمنح لكل صف، `fn_issue_credit_note`،
      تعديل `fn_resolve_dispute` (**بعد دمج 0014** — ترتيب 0007 ← 0014 ← 0017) و`fn_rederive_invoice_totals`،
      والهجرة (ترقيم المُصدَر سابقاً، حذف `credit_note_seq` — اسأل أولاً).
- [ ] **قوالب الإشعارات المالية في سجل 0013:** كل دالة تُدرج `charge_failed`/`billing_blocked`/`invoice_issued`/
      `no_show_credit` تحمل تعليق `-- notif-emits: <template>`، واختبار الحارس عند 0013 يمرّ (القالب منتمٍ للسجل).
- [ ] pgTAP فاشل ثم تنفيذ `fn_refresh_invoice_settlement` (اشتقاق ⟨§6⟩: issued → partially_paid → paid، overdue بعد
      7 أيام، الاسترجاع يخفض المُحصَّل) والمشغّل الذي يمنع تغيير الحالة بغيرها.
- [ ] اختبار فاشل ثم `fn_enqueue_refund`: بطاقة ⇒ `provider.refund` بمفتاح `refund:<adjustment>`؛ رصيد ⇒ قيد
      فوري؛ فشل الاسترجاع لا يوقف الإشعار ويُعاد ثم يُنبَّه ops.
- [ ] pgTAP: إصدار الفاتورة يُدرج `invoice_issued`، والفشل الثالث `billing_blocked`، وضمان عدم الحضور
      `no_show_credit` (صفوف `notifications` بالقالب والمرجع؛ التسجيل عند Meta ملك 0013). والإشعار الدائن والشحن ورفع
      الإيقاف **لا** تُدرج رسالة للمضيف (حالات ظاهرة على الشاشة).

## 9 — PDF

- [ ] **تجربة (spike) بمعيار مكتوب قبل أي اختيار** ⟨§9.2⟩: مستند اختبار (نص عربي طويل، رقم ضريبي، مبالغ
      Plex Mono، QR) بمرشحَي A (Chromium/Playwright) وB (`@react-pdf/renderer`)؛ لقطة لكلٍّ؛ المعيار حروف
      متصلة + اتجاه أرقام صحيح + لا مربعات. القرار يُسجَّل في `design.md` §9.2 (تحديث التغيير) و`LESSONS.md` إن
      فاجأ شيء. **اسأل أولاً** قبل تثبيت أي تبعية.
- [ ] اختبار فاشل لـ`InvoiceRenderer` (من لقطة ثابتة ⇒ بايتات تبدأ بـ`%PDF`، تحوي رقم المستند، حجم معقول)،
      وPDF الإشعار الدائن.
- [ ] تنفيذ المولِّد خلف الواجهة + `/api/cron/invoice-documents`: يرفع لحاوية خاصة، يسجّل `document_path` و
      `sha256` مرة واحدة (المشغّل يسمح بـ`null → قيمة` فقط)، idempotent (نفس المستند لا يُولَّد مرتين).
- [ ] اختبار فاشل ثم إجراء خادم `getDocumentDownloadUrl`: ملكية المؤسسة بـRLS، رابط قصير الأمد، تنزيلان
      متطابقان بايتاً، «جارٍ التجهيز» حين لا ملف، مستند مؤسسة أخرى ⇒ رفض لا يكشف الوجود.

## 10 — سلّم الإلغاء وعدم الحضور

- [ ] `cancellation.vectors.json` (24h+1min ⇒ 0؛ 24:00 بالضبط ⇒ 2,500؛ 10h ⇒ 2,500؛ 2:01 ⇒ 2,500؛ 2:00
      بالضبط ⇒ كامل؛ 90 دقيقة ⇒ كامل؛ `en_route` ولو قبل 20 ساعة ⇒ كامل؛ سعر 2,000 ⇒ min = 2,000؛
      سعر 0 ⇒ 0؛ إلغاء ops بالسلّم نفسه) + اختبار core فاشل ثم `cancellationFee()` + سكربت توليد pgTAP إلى
      `059_generated_vectors.sql` + CI diff.
- [ ] **ملكية السلّم (D-3):** تحديث اختبارات 0014 المتعلقة بالسلّم لتقرأ `cancellation.vectors.json` و
      `fn_cancellation_fee`/`cancellationFee()` وتخلو من أرقام خاصة بها؛ والتنسيق مع 0014 على حذف
      `ops/cancellation-tier.ts`؛ ونصيب الشريك من الرسم 85% عند 0018 (مدخل لهم: `task_cancellation_charges`).
- [ ] pgTAP فاشل ثم `fn_cancellation_fee` و`fn_cancel_task`: الرسم في الحدث وفي `task_cancellation_charges`، بند
      `cancellation_fee`، دفعة `cancellation_fee` بالسلّم 24/72 نفسه، المضيف يُلغي مهمة غيره ⇒ مرفوض.
- [ ] pgTAP فاشل ثم `fn_apply_no_show_guarantee` و`fn_sweep_no_shows`: بلا `arrived` عند +120 دقيقة ⇒ `cancelled`
      بسبب الضمان وقيد رصيد +7,000 وإشعاران؛ وصول عند +90 أو +120 بالضبط ⇒ لا ضمان؛ استدعاء ثانٍ لا يضاعف
      الرصيد؛ جسم `fn_sweep_no_shows` يعمل بدور `ops` وغلافه `fn_cron_sweep_no_shows` بهوية
      `system:cron:no-show-sweep` لا تستدعيه `foumn_app`؛ ops تستدعي الدالة المفردة.
- [ ] تسجيل `no-show-sweep` (`*/5 * * * *`) في **سجل الجدولة** (`kind = 'sql'`) وفحص أنه يفشل بصوت عند غياب الإعداد.

## 11 — الواجهة (بعد `approved` فقط)

- [ ] مفاتيح i18n (`billing`, `host.invoices`) بالعربية فقط للمضيف: حالات الفاتورة، بنود، لافتة الحظر،
      رسائل 3DS، «جارٍ تجهيز الملف»، الرسم قبل تأكيد الإلغاء. `engineering-i18n-engineer` يفحص أن لا عربي مُضمَّن.
- [ ] اختبارات مكوّن/تكامل فاشلة: القائمة (ثلاثة مستندات مرتبة)، الصافي+الضريبة=المجموع، الإشعار الدائن
      تحت فاتورته والمجموع الأصلي ثابت، قسم الدفع بحالاته الأربع، لافتة الحظر بالمبلغ، الحالة الفارغة،
      التصدير (BOM، صف لكل مستند، مجموع يطابق الشاشة، فترة فارغة = رسالة لا ملف).
- [ ] تنفيذ الشاشة عبر `foumn-stitch-implementer` على بيانات حقيقية (حذف `getHostInvoices` من `dev-data.ts`
      للفواتير): خصائص منطقية، `@foumn/ui` أولاً، زر أساسي واحد، عدّاد حيّ لرسم الإلغاء بـ`cancellationFee()`.
      **مكوّنات 0009 (ملحق V-3):** القائمة وبنود الفاتورة بـ`DataTable` (`cardsBelow` تحت `md=768`، `rowAction`
      لتنزيل PDF)؛ كل مبلغ بمكوّن `Money` (`numeric-lg` للمجموع) بدل `toFixed` (V-5)؛ لافتة الحظر بـ`Banner` بنغمة
      `needs-attention` وزر `primary`؛ حالات الفاتورة بـ`StatusPill`؛ تأكيد الإلغاء بـ`Dialog variant="drawer"`.
      تغيير حالة `spec.md` إلى `implemented`.
- [ ] **شعارات البطاقات نصاً:** نوع البطاقة نص («مدى»/«فيزا»…) + أيقونة `CreditCard` من Lucide؛ لا شعارات شبكات؛
      اختبار مكوّن يثبت غياب أي `<img>` لشعار.
- [ ] **مواصفة طباعة PDF** تُكتب في `spec.md` الشاشة (بوابة Stitch) وتُنفَّذ في قالب المولِّد ⟨§14⟩: A4، فاتح فقط
      بحبر داكن، Readex Pro للعناوين (16/24)، Plex Sans Arabic للنص (10/16)، Plex Mono للمبالغ (الإجمالي 14/600)،
      QR 30mm بهامش صامت 3mm، تواريخ `ca-gregory` بتوقيت الرياض، تذييل «صفحة x من y»؛ لقطة PDF للمراجعة البصرية.
- [ ] `testing-accessibility-auditor`: تباين فاتح/داكن للافتات، قارئ الشاشة لجدول المبالغ، لا لون وحده للحالة.

## 12 — المطابقة والمراقبة

- [ ] pgTAP فاشل ثم `v_billing_drift` بالفحوص التسعة ⟨§9.3⟩ (الأخير `payment_amount_vs_components`: مبلغ الدفعة = مجموع المكوّنات = مجموع البنود) (كل فحص بحقنة فرق مقصودة بهللة واحدة ⇒ صف
      يسمّي الفاتورة)، وحالة «لا اختلاف ⇒ صفر صفوف»، و`fn_billing_reconcile` تكتب نجاح الفحص في `audit_log`.
- [ ] تسجيل `billing-reconcile` (`0 1 * * *`) وإشعارات ops.
- [ ] تحديث `infra`/`docs/operations`: **دليل تشغيل المال**: نشر سعر، تسوية يدوية لمضيف موقوف، استرجاع يدوي،
      إعادة إصدار بعد خطأ (إشعار دائن لا حذف)، ما يفعله ops حين تتأخر webhooks، وإجراء ضبط هوية البائع.

## 13 — التحقق والإغلاق

- [ ] `openspec validate 0017-billing-cards-invoices --strict` ⇒ `Change '0017-billing-cards-invoices' is valid`.
- [ ] `npm run typecheck` ⇒ يمرّ في 7 حزم. `npm run lint` ⇒ بلا أخطاء (يفرض الخصائص المنطقية).
- [ ] `npm run test` ⇒ أخضر (core: التسعير والسلّم وQR والمنفذ والمحوّل الوهمي؛ web: الـwebhook والعامل
      والشاشة). **انقل مخرج الأمر نفسه** في تقرير التنفيذ.
- [ ] `npm run test:rls --workspace=@foumn/db` ⇒ أخضر بدور `foumn_app` بعدد تأكيدات أعلى من 297 (مع الملفات
      الجديدة `056`…`059`)، ولا `continue-on-error`.
- [ ] `npm run supabase:migrations --workspace=@foumn/db` ثم `git diff --exit-code supabase/migrations`
      بعد التوليد (لا انجراف) و`npm run generate --workspace=@foumn/db` لا يُنتج فرقاً في الفهارس المعلنة مرتين.
- [ ] **اسأل أولاً ثم** `npm run provision:verify` (قراءة) على النسخة الحيّة؛ وأي تطبيق للـSQL على الحيّة
      (القاعدة 23: بعد كل موجة) يقوم به المنسّق وحده، مع فحص الهجرات الهدّامة (حذف `credit_note_seq`,
      `organizations.payment_token`) بالقياس لا بالافتراض.
- [ ] محاكاة قسم 6 «فشل خصم حتى الحظر» خضراء من الصفر على قاعدة محلية نظيفة (`db:up` + `db:seed`).
- [ ] تأشير **M4 البنود 1 و2 و5** في `PROGRESS.md` (واللوحة السريعة) مع مخرج التحقق؛ البند 3 (تسوية
      الشركاء) والبند 4 (دفتر الحقائب) يبقيان لـ0018. + سطر في «سجل التحديثات».
- [ ] **D-17:** تحقّق أن كل كتل `MODIFIED` مُعرَّبة (عناوين `### Requirement:` و`#### Scenario:` وSHALL/WHEN/THEN/AND
      بالإنجليزية فقط)، وأن المطابقة مع الأساس سليمة عند الأرشفة.
- [ ] `LESSONS.md`: مُدخل + سطر في «القواعد المستخلصة» لما فاجأ — مرشّحات: تناقض ثلاثي المصادر للأرقام،
      `ops_all FOR ALL` على مستندات «لا تُحذف»، `base64` في Postgres يُدخل أسطراً، الحرق في `sequence`،
      الشاشة الفارغة لـ`host/invoices` في Stitch.
- [ ] **مراجعة شاملة للفرع كلّه** بـ`specialized-codebase-archaeologist` (القاعدة 22 — التغيير بأكثر من موجة):
      يُعطى قائمة الملفات المتغيّرة وتنبيه أن ما عداها قد يكون عمل وكيل شقيق، ويُكلَّف صراحةً بثلاثة:
      ملفات **خارج النطاق** يمسّها المتطلَّب (`fn_dispatch_begin`, `fn_recompute_task_for_booking`, `fn_create_manual_task`, `fn_ensure_task_invoice_line`,
      `fn_task_host_prices`, `011`)، **أدوات التحقق** نفسها (توليد pgTAP من المتجهات، فحص الجداول المالية،
      محاكاة الفشل)، **الحالة المشتركة عبر حدود المهام** (العدّاد، قفل المؤسسة، سباق الإصدار والاعتماد).
- [ ] `security-ai-generated-code-auditor` + `security-compliance-auditor` على المنفذ والمحوّل والـwebhook وسجلات
      الإنتاج (لا رمز بطاقة ولا `provider_token` في اللوغ، CSP لصفحة الحفظ).
- [ ] الأرشفة بـ`/opsx:archive` (بعد النشر والتحقق)؛ ثم `openspec validate --specs --strict`؛ وتحويل المتطلبات
      `MODIFIED` يطابق الأساس بلا تكرار مع `ADDED` من 0003 (انظر `openspec/changes/README.md`).

## توجيه الوكلاء

| القسم | الوكيل | ملاحظة |
|---|---|---|
| 0 (أسئلة المحاسب/الضريبة) | `finance-tax-strategist` + `support-legal-compliance-checker` | A6، A7، A8، الاحتفاظ بالمستندات |
| 1 | `design-persona-walkthrough` ← `design-ui-finish-gate-reviewer` | بوابة Stitch |
| 2 · 3 (core) · 6 (العامل) · 7 · 8 (QR) · 9 | `engineering-payments-billing-engineer` | المنفذ، المحوّل، الخصم، الـwebhook، الفوترة |
| 3 (SQL التسعير) · 4 · 5 (جداول وسياسات) · 8 (SQL) · 10 (SQL) · 12 | `foumn-rls-guardian` | يرفض أي تغيير سياسة/دالة بلا pgTAP بدور `foumn_app`؛ يملك `010`/`011`/`020`/`tests/pgtap/` |
| 5–6 (هجرات هدّامة، pg_cron، Storage) | `engineering-database-reliability-engineer` | الهجرات على بيانات حيّة، الجدولة |
| 8–9 (مراجعة الضريبة، شكل المستند، QR) | `finance-tax-strategist` | يراجع الأرقام والمستند قبل الدمج |
| 11 | `engineering-frontend-developer` + `foumn-stitch-implementer` + `engineering-i18n-engineer` | الشاشة بعد `approved` |
| 11 | `testing-accessibility-auditor` | بعد التنفيذ |
| 13 (الأمن) | `security-compliance-auditor` + `security-ai-generated-code-auditor` | PCI SAQ A، السجلات |
| 13 (المراجعة الشاملة) | `specialized-codebase-archaeologist` | **قراءة فقط**، قبل الدمج |

**قواعد الإطلاق (AGENTS.md):** النموذج Sonnet والجهد High لوكلاء البناء؛ مالك واحد لكل مسار؛ وكلاء
يكتبون ملفات مصدرية بالتوازي ⇒ `isolation: worktree` لكلٍّ (أقسام 2/3/4 مستقلة نسبياً؛ 5 و6 و8 تعتمد على 4)؛
لا `npm install` من وكيل؛ لا اتصال بالنسخة الحيّة من وكيل — المنسّق يطبّق ويقيس بعد كل موجة.
