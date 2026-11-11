# Tasks — 0007 محرك الدوران وتقويم SLA

**الترتيب مقصود (TDD):** كل بند تنفيذ يسبقه البند الذي يكتب اختباره الفاشل. الحارس (القسم 2)
يسبق أي منطق جديد: بلا حسابٍ معياري مثبّت يُقارَن به الطرفان، كل تطابق يُكتب بعده يمرّ فراغياً.

`⟨x⟩` = الإشارة إلى قسم في `design.md`. «يفشل أولاً» = شغّله وانقل مخرج الفشل قبل التنفيذ.
القرارات `D-n` من `docs/product/05-mvp-change-review.md`. أرقام pgTAP المخصّصة لي: **043–049 و054–055** (الجدول 2.3).

**شروط ما قبل البدء (المنسّق):**
- [ ] 0003 مُؤرشَف في الموجة 0 **قبل** هذا التغيير: بندا القسم 3 المفتوحان (`price-01` لنوع المهمة، وإنذار غياب السعر
      عند التحقق) موسومان «منقول إلى 0007» في `0003/tasks.md` — فلا دائرية: أرشفتي لا تتوقف على تعديل ملفه، ولا
      أرشفته على إنجازي
- [ ] إصلاح `is distinct from` في `fn_cancel_task`/`fn_assign_worker` (الحارس مع 0008) مدموج قبل تعديلي لـ
      `fn_cancel_task` و`fn_create_manual_task` ⟨12⟩
- [ ] قرار تبعية: `adhan` كـ`devDependency` في `@foumn/core` للمولِّد فقط ⟨3⟩ (**اسأل أولاً**؛ المنسّق
      وحده يثبّت — لا `npm install` من وكيل فرعي)
- [ ] قرار تعديل `.github/workflows/ci.yml` لإضافة `turnover-data:check` و`test:parity` (**اسأل أولاً**)
- [ ] طلبان إلى 0013: إضافة `task_window_changed` و`guest_left_declared` إلى سجل القوالب ⟨15 س4⟩؛ وأن المُدرِجات
      الأخرى هنا `in_app` للعمليات

## 1 — بيانات تقويم SLA ومدد التنفيذ (core + المولِّد)

- [ ] اختبار Vitest يفشل أولاً: `time/sla-calendar` تقرأ **بيانات يومية** لا ثوابت: يوم جمعة (استراحة 11:30–13:30
      تبتلع الظهر)، يوم عادي، يوم داخل رمضان (نافذة المغرب 60 د)، يوم خارج التغطية يرجع إلى `TEMPLATE`،
      عبور حدّ رمضان في نافذة واحدة (مثال المواصفة الأخير)
- [ ] اختبار الأمثلة العددية للمواصفة تماماً: جمعة 155 دقيقة عمل/slack 55 · خميس 250/150 · بداية داخل
      الاستراحة 125/25 · رمضان 405/305 مقابل 440/340 · نافذة 14:00–15:30 ⇒ −25
- [ ] ملفات المصدر: `packages/core/data/sla-calendar/2026.json` (نوفمبر–ديسمبر) و`2027.json` كاملة، و
      `packages/core/data/execution-minutes.json` (جدول ⟨4⟩)
- [ ] `packages/core/scripts/turnover-data.mjs`: `build` يولّد `time/sla-calendar.data.ts` و
      `turnover/execution-minutes.data.ts` و`packages/db/sql/027_sla_calendar_data.sql`؛ `check` يعيد التوليد
      في مجلد مؤقت ويقارن (كود خروج ≠ 0 عند أي فرق)؛ `fetch --year=` يولّد ملف سنة بـ`adhan` ⟨3⟩
- [ ] اختبار على `check` نفسه: يعدَّل ملف مصدر مؤقتاً ⇒ يجب أن **يفشل**، وإلا فالحارس لا يحرس (القاعدة 19)
- [ ] إعلان `turnover-data:build|check|fetch` في `packages/core/package.json` وربطها في `turbo`/الجذر
- [ ] تنفيذ: `time/sla-calendar.ts` يستهلك الملف المولَّد؛ `window.ts` يقرأ مدد التنفيذ منه
- [ ] اختبار تجديد: يفشل CI إن قلّت التغطية عن 90 يوماً من تاريخ اليوم، برسالة تسمّي أمر التجديد
- [ ] مراجعة بشرية موثّقة لبيانات 2026-11 → 2027-12: ثلاثة تواريخ مقارنة بالجدول الرسمي، وتواريخ رمضان 1448هـ
      من إعلان رسمي أو `provisional: true`

## 2 — الحارس: جدول التكافؤ ودوال SQL النقية

- [ ] `packages/core/src/turnover/parity-cases.ts`: نحو 25 حالة ⟨6⟩ بقيم متوقعة محسوبة يدوياً (لا ناتجة من
      الكود)، منها حالات القسم 1 وحد الليالي 6/7/8 و«الضيف غادر» 90→180 ومغادرة بدقائق
- [ ] اختبار core على الجدول يفشل أولاً (يكشف انجراف `computeWindow` الحالي: slack بلا نوع مهمة)
- [ ] مولِّد `043_turnover_parity_cases.sql` من الجدول نفسه (pgTAP) — يفشل أولاً: الدوال النقية غير موجودة
- [ ] `packages/db/tests/parity/turnover-parity.test.ts` + أمر `test:parity` في `packages/db/package.json`:
      مسح 300 حالة ببذرة ثابتة؛ مقارنة صفوف `sla_blackout_windows` بـ`SLA_DAYS`؛ مقارنة `payg`/`deep` في
      `price_book` بثوابت core؛ **يفشل (لا يتخطّى) في CI عند غياب القاعدة**
- [ ] `packages/db/src/schema/sla.ts` + تصدير في `index.ts`؛ قيد على `properties`: أوقات بلا ثوانٍ ⟨2⟩
- [ ] SQL: `027_sla_calendar_data.sql` (من المولِّد، يسبق `030`) و`fn_execution_minutes(unit_type, task_kind)` و
      `fn_window_slack_minutes` و`fn_compute_turnover_window` (في `030`)؛ حذف `fn_expected_execution_minutes(task_kind)`
      وتحديث منادييّ داخل نطاقي (`030`، `fn_create_manual_task`)؛ منادو 0008 يحوّلهم 0008 نفسه
- [ ] pgTAP `044_sla_calendar_table.sql` بدور `foumn_app`: يقرأ الأدوار الأربعة، ولا يستطيع أحد منها
      `insert/update/delete`؛ يوم غير مغطّى يعطي نتيجة القالب؛ `fn_sla_calendar_last_day()` ≥ نهاية 2027
- [ ] تحديث `021` و`040` و`042` لمدد التنفيذ الجديدة (كل رقم يسمّي مصدره)، وتأكيد أن slack لا يُقصّ عند 0

## 3 — core: النافذة والنوع

- [ ] اختبارات `window.test.ts` تفشل أولاً: `computeWindow` يأخذ `kind` ويعيد slack بمدة (نوع وحدة × نوع)،
      و`guestLeftAt` (يُتجاهل إن لم يوافق يوم المغادرة)، وslack سالب يبقى سالباً
- [ ] اختبارات `kind.test.ts`: `manual` و`deep` فقط للطلب اليدوي؛ حد 6/7 ليالٍ
- [ ] تنفيذ `window.ts` و`kind.ts`؛ إعادة تصدير في `index.ts`
- [ ] محاذاة `pricing/price-book.ts` (D-1: الصفوف الحيّة هي العقد): `PAYG_TURNOVER_GROSS_HALALAS` = 7000/8000/9000/11000
      و`DEEP_CLEAN_GROSS_HALALAS` = 9900/9900/12900/16900 (قائمة بالفعل)؛ تحديث `quote.test.ts` بقيمة جديدة
      لكل رقم يتغيّر؛ بقية الثوابت (باقة/تجاوز/استعجال/حقيبة/موسم) خارج النطاق ← 0017

## 4 — المخطط والترحيلات

- [ ] pgTAP `045_price_book_deep.sql` يفشل أولاً: العمود موجود؛ الصفوف الأربعة بأسعار 9900/9900/12900/16900؛ قيد
      الاكتمال يرفض صفاً `payg` بلا `deep` وبالعكس برسالة تسمّي الناقص؛ `deep >= payg`؛ ترحيل لا يدهس سعراً عدّلته
      العمليات
- [ ] `src/schema/billing.ts`: `deepPriceHalalas` وقيود ⟨7⟩؛ `src/schema/task.ts`: `priceBasis` (نصّي بقيد `check`
      بالقيم الست+`private_partner`، افتراضي `unpriced`)، `guestLeftAt`، و`partnerBasisHalalas` (`not null default 0`، `check >= 0`)
- [ ] هجرة drizzle مولَّدة (`npm run generate --workspace=@foumn/db`) لا بـ`push` التفاعلي؛ ثم شبكة الأمان
      `if not exists` + الترحيل + `NOT VALID`→`VALIDATE` في `030` ⟨7⟩
- [ ] تعبئة `price_basis` للمهام القائمة (`reclean`←`partner_fault`، أساس>0←`payg`، غير ذلك←`unpriced`) وتعبئة
      `partner_basis_halalas := price_base + price_urgent_fee` للقائم؛ واستعلام تقرير بمهام `deep` القائمة بسعر الدوران
      خارج `scheduled`/`offered` للعمليات
- [ ] **الحوامل الصريحة** ⟨7⟩: كل اختبار أو بذر يُدرج مهاماً مباشرة (اختبارات `041` وما يشبهها) يضبط `price_basis`؛
      وإلا حُجب عند `verified`. `seed.ts` خارج مجلدي ⇒ يُذكر للمنسّق

## 5 — التسعير حسب نوع المهمة والاقتباس والشريك الخاص

- [ ] pgTAP `046_pricing_by_kind.sql` يفشل أولاً: `deep` على `2br` بلا باقة = 12900 لا 9000؛ مع حقيبة 2500 =
      15400؛ مع استعجال 3000 = 18400 (الاستعجال مرة واحدة)؛ مهمة على باقة نشطة بسعر `deep` الباقة؛ `manual`
      بسعر الدوران؛ `reclean` يُرفض في المُسعِّر؛ طلب يدوي `turnover`/`reclean` يُرفض باسم المسموح؛ غياب `deep`
      يرفض `FN001` بنوع الوحدة **والنوع**؛ صف `valid_from` مستقبلي لا يُستعمل؛ فاتورة 12900 = 11217 + 1683؛
      **شريك خاص** ⇒ أساس 0 و`price_basis = 'private_partner'` والحقيبة وحدها تُفوتَر بلا استعجال ولا رفض عند
      غياب السعر؛ `partner_basis = base + urgent + season` والحقيبة خارجه؛ **`fn_quote_task_price`**: 12900 ثم
      15900 قصيرة المهلة، لا تكتب صفاً، وتُرفض لمؤسسة أخرى ولـ`partner_admin`، ولا تُعيد `partner_basis`، وتُسقط `FN001`
- [ ] `fn_published_base_rate(unit_type, task_kind)` و`fn_price_base` (مع فرع الشريك الخاص) و
      `fn_task_price_components` ⟨7⟩ في `030`؛ **حذف** `fn_price_turnover_task` و`fn_price_book_base_column` و
      `fn_price_book_base_halalas` وتحويل منادياتها؛ `fn_quote_task_price` (قراءة فقط، فحص ملكية)؛ تبسيط حارس
      `fn_create_manual_task` في `020` ليقرأ `fn_published_base_rate` وتقييد أنواع الطلب اليدوي وكتابة `partner_id`
      فارغاً وحساب slack بـ`fn_window_slack_minutes`
- [ ] أي تغيير توقيع = `drop function if exists <القديم>` + تعديل سطر المنح مكانه + تأكيد pgTAP
      `to_regprocedure(<القديم>) is null`
- [ ] اختبار حماية: الضريبة تبقى شاملة داخل السعر (11217+1683=12900) — يحفظ ولا يغيّر
- [ ] توثيق D-5: مسار `plan_*` باقٍ بلا واجهة (تعليق في الدالة وسطر في `docs/product/02-pricing.md`)

## 6 — المُشغّلات والإعادة والتبنّي

- [ ] pgTAP `047_engine_recompute.sql` يفشل أولاً، بدور `foumn_app`:
  - إعادة مزامنة بلا تغيير ⇒ لا حدث ولا تغيّر `updated_at`؛ تحديث عمود مزامنة وحده (`sources`) ⇒ لا حدث
  - إزاحة حجز بين حجزين تعيد حساب مهمة السابق للموضع القديم **والجديد** (مثال A/B/C في المواصفة)
  - تغيّر الإقامة 6→7 ليالٍ على مهمة `scheduled` ⇒ `deep` بأساس 12900 والحقيبة/الاستعجال كما هي و`partner_basis` من
    الأساس الجديد؛ 7→6 يرجع؛ على `accepted` ⇒ لا تغيير + إشعار `in_app` للعمليات
  - جدول الحالات في ⟨5⟩ (مهمة `accepted` لا تتغير ويُدخَل `task_window_changed`؛ `en_route` لا شيء)؛ المستلم عند
    `offered` من `task_offers` لا من `partner_id`
  - المُشغّل والاستدراك يكتبان `partner_id` فارغاً
  - `bookings.property_id` غير قابل للتغيير
  - حجز 8 ليالٍ على `studio` بلا سعر `deep` ⇒ الحجز يُحفظ، لا مهمة، إشعار `task_unpriceable` بنوع الوحدة والنوع،
    ولا يتكرر؛ بعد نشر السعر `fn_backfill_missing_tasks()` ⇒ مهمة واحدة؛ مرتان ⇒ لا جديد
  - **التبنّي** ⟨10.3⟩: مهمة يدوية حيّة تتقاطع مع يوم مغادرة حجز واصل لاحقاً ⇒ تُربط بالحجز بلا مهمة ثانية وتحتفظ
    بنافذتها وسعرها ونوعها (حتى لو `completed`)؛ يوم آخر ⇒ لا تبنٍّ؛ مهمتان ⇒ واحدة فقط؛ سباق متزامن ⇒ مهمة حيّة واحدة
- [ ] pgTAP `048_booking_cancel_by_progress.sql` يفشل أولاً: إلغاء قبل «في الطريق» ⇒ `cancelled`، `late:false`،
      `hours_before_window` مسجّلة؛ بعده ⇒ `late:true` والسعر لم يتغير؛ بعد `completed`/`verified`/`billed`/`disputed` ⇒ لا
      تغيير + حدث `booking_cancelled_after_completion`؛ حجز مُلغى يعود مؤكَّداً ⇒ مهمة حيّة واحدة؛ `fn_cancel_task`
      و`fn_task_cancellation_is_late` يتفقان على كل الحالات
- [ ] تنفيذ `030`: فصل مُشغّل `bookings` (`trg_bookings_turnover_engine` الحالي يُحذف) إلى insert/update بشرط `WHEN`
      ⟨5⟩؛ حارس `property_id`؛ حارس عدم التغيير في `fn_recompute_task_for_booking`؛ جدول الحالات؛ إعادة قرار النوع
      ⟨11⟩؛ التبنّي ⟨10.3⟩؛ `fn_task_cancellation_is_late`؛ معالج `FN001` ⟨12⟩؛ `fn_backfill_missing_tasks`؛ ثم تحديث
      `fn_cancel_task` في `020` ليستعمل الدالة المشتركة ويسجّل `hours_before_window`
- [ ] **وسم `notif-emits`** على كل `insert into notifications` أضيف في هذا التغيير (`task_window_changed`،
      `guest_left_declared`، `task_unpriced`، `task_unpriceable`، `sla_calendar_expiring`) ليمرّ حارس 0013 الساكن
- [ ] تحديث جرد ⟨rev-06⟩ في رأس `030` بعدد دوال `SECURITY DEFINER` الجديدة

## 7 — أوقات الوحدة

- [ ] pgTAP `049_unit_times_recompute.sql` يفشل أولاً: `host_owner` يغيّر `checkout_time` ⇒ مهام `scheduled`/`offered`
      تعيد نافذتها؛ `accepted` تحتفظ + إشعار؛ `en_route` فما فوق لا شيء؛ مهمة يدوية (بلا حجز) لا تُمسّ؛ تغيير لا
      يمسّ الأوقات لا يطلق شيئاً؛ مضيف مؤسسة أخرى لا يؤثر
- [ ] `fn_properties_times_changed` + مُشغّل `trg_properties_times_changed` ⟨5⟩؛ `fn_recompute_unstarted_tasks`

## 8 — «الضيف غادر» والانتظار

- [ ] pgTAP `054_guest_left_and_wait.sql`، بدور `foumn_app`، يفشل أولاً: مثال 90→180 على `offered`؛ يبقى بعد إعادة
      الحساب؛ لا حدث/إشعار حين `now() >= window_start` ولا انتظار؛ يُرفض قبل يوم المغادرة وبعد `in_progress` وللمهمة
      اليدوية؛ مضيف مؤسسة أخرى مرفوض؛ `partner_admin`/`worker` مرفوضان؛ الإشعار للشريك في `offered` (من `task_offers`)
      و`accepted` وليس `scheduled`؛ السعر وصف `task_offers` لم يُمسّا؛
      **C1** `en_route` مقبولة وتقدّم البداية وتُشعر الشريك والعامل؛
      **C2** مع `guest_present` مفتوح: يُسجَّل `guest_left` {open_wait} وينتهي الانتظار ويُشعَر العامل ولو لم تتحرك النافذة؛
      **الانتظار (D-14)**: slack 90 + انتظار 13:00–13:45 ⇒ 45؛ انتظار 12:05–12:50 يقاطع الظهر ⇒ 25 دقيقة فقط؛ المقطع
      المفتوح يُقاس إلى `now()`؛ `guest_left_after_wait` و`guest_left` ينهيانه؛ النافذة لا تتحرك
- [ ] `fn_declare_guest_left` + `fn_task_open_wait` + `fn_task_wait_intervals` + `fn_task_wait_recompute` + مُشغّل
      `task_events` + العمود ⟨10⟩؛ إضافة الدوال الكاتبة إلى جرد `060_fn_write_scope.sql`

## 9 — غياب السعر عند التحقق

- [ ] pgTAP `055_unpriced_hold.sql` يفشل أولاً: مهمة `unpriced` تبلغ `verified` ⇒ لا سطر فاتورة، المجموع كما
      هو، إشعار `task_unpriced` بنوع الوحدة والنوع، وحدث `billing_held_unpriced`؛ `disputed`→`verified` ⇒ لا إشعار
      ثانٍ؛ مهمة باقة (`plan_included`) وصفرها مشروع ⇒ لا إنذار ولا سطر؛ `reclean` (`partner_fault`) ⇒ لا إنذار؛
      **وحدة شريكها خاص** (`private_partner`) ⇒ لا إنذار؛ `fn_reprice_unpriced_task` من `ops` ⇒ سعر 12900 وسطر
      **واحد** على أول فاتورة مفتوحة والمُصدَرة كما هي، و`partner_basis_halalas` يتبع الأساس الجديد؛ مع بقاء السعر
      مفقوداً ⇒ رفض يسمّي النوعين والمهمة محجوبة؛ `host_owner`/`partner_admin` مرفوضان؛ إدراج مهمة بلا ضبط
      `price_basis` ⇒ يُنذَر (الفشل المغلق)
- [ ] تنفيذ ⟨8⟩: تعديل `fn_task_verified_invoice_line` في `040`، استخراج `fn_ensure_task_invoice_line`،
      `fn_reprice_unpriced_task`، وضع `partner_fault` في فرع `reclean` من `fn_resolve_dispute` (`020`)
- [ ] ملاحظة تسليم لـ0018: استثناء `unpriced` من الدفعات (مدرجة في جدول التسليم ⟨16⟩)

## 10 — تغطية التقويم والتنبيه

- [ ] pgTAP: `fn_sla_calendar_coverage_alert` تُدخل إشعاراً حين يتبقى <60 يوماً وتكبح 7 أيام ولا تُنادى من
      `foumn_app` مباشرةً (جسم قرار قابل للاختبار)
- [ ] تسجيل وظيفة `sla_calendar_coverage` في **سجل الجدولة** (`060`، يملكه الحارس: `kind = sql`، هوية
      `system:cron:sla_calendar_coverage`)؛ إضافة قراءة `fn_sla_calendar_last_day()` إلى `provision:verify`

## 11 — الصلاحيات (`foumn-rls-guardian`)

- [ ] مراجعة كل ما في جدول ⟨13⟩: `grant execute` للمسموح فقط؛ `revoke … from public` للداخلية؛ إضافة الأعمدة
      الجديدة (`price_basis` · `guest_left_at` · `partner_basis_halalas`) إلى حارس الأعمدة في 010 وقوائم 011؛
      الاختبار الكتالوجي: لا عمود `price_%`/`%basis%`/`partner_share%` في `turnover_tasks` يقرؤه `foumn_app`
- [ ] اختبارات 031/060 القائمة (جرد `SECURITY DEFINER` و`fn_grant_row_write`) تمرّ بالدوال الجديدة دون تعديل
      يدوي للأعداد خارج ما يفرضه الجرد

## 12 — التوثيق وتسليم البنود

- [ ] تحديث `docs/architecture/03-windows-and-sla.md` (slack بعد الاستثناء، مدد التنفيذ حسب النوع، الاستعجال = `slack <
      180` و3000 هللة مرة واحدة — D-1) و`docs/product/02-pricing.md` (أسعار `deep` المنشورة مصدرها صفوف `price_book`؛
      الباقات بلا واجهة — D-5)
- [ ] تحقق من أن بندَي 0003 موسومان «منقول إلى 0007» عند المنسّق (لا تعديل لملف 0003 من هنا)

## 13 — التحقق والإغلاق

- [ ] الأوامر بمخرجها المنقول حرفياً (لا انطباع):
  ```bash
  npm run turnover-data:check --workspace=@foumn/core        # متوقَّع: لا فرق؛ كود خروج 0
  npm run typecheck && npm run lint && npm run test           # متوقَّع: خضراء كلها، بلا تحذير جديد
  npm run test:rls --workspace=@foumn/db                      # متوقَّع: كل الملفات ok بدور foumn_app (انقل عدد التأكيدات الفعلي)
  npm run test:parity --workspace=@foumn/db                   # متوقَّع: 0 اختلاف في المسح والجدول والبيانات
  openspec validate 0007-turnover-engine-sla-calendar --strict   # متوقَّع: Change '0007-turnover-engine-sla-calendar' is valid
  openspec validate --all --strict
  ```
- [ ] **تطبيق على النسخة الحيّة (المنسّق، اسأل أولاً)** بعد كل موجة (القاعدة 23)، ثم `npm run provision:verify`
      (يشغّل الحالات المعيارية على الدوال المطبَّقة فعلاً) — أخضر قبل المتابعة
- [ ] `npm run supabase:migrations --workspace=@foumn/db` ويثبَّت الناتج (حارس الانجراف)
- [ ] `PROGRESS.md`: تأشير بندَي M1 «محرك الدوران…» و«تقويم SLA يستثني…» **بدليل المخرج أعلاه**، وسطر في «سجل
      التحديثات»
- [ ] `LESSONS.md`: مُدخل (وسطر في «القواعد المستخلصة») عن «نسختان تحسبان الرقم نفسه بقواعد مختلفة: وجدنا slack
      خام مقصوصاً في SQL ودقائق عمل سالبة في core بينما الحيّ هو الأول» + الحارس
- [ ] **مراجعة شاملة للفرع كلّه** بـ`specialized-codebase-archaeologist` (القاعدة 22 — التغيير متعدد الموجات):
      تُكلَّف بـ(أ) ملفات **خارج النطاق** يمسّها المتطلّب: `010`/`011`/`060`، `fn_resolve_dispute`، `seed.ts`،
      `provision.mjs`؛ (ب) **أدوات التحقق** نفسها: هل يفشل `turnover-data:check` فعلاً؟ هل يتخطّى `test:parity`
      بصمت؟ (ج) **الحالة المشتركة عبر المهام**: `guest_left_at`، `price_basis`، `partner_basis_halalas`، تكرار الإشعارات،
      وتعارض مُشغّلي `bookings` مع 0006 وفق جدول الملكية. تُعطى قائمة الملفات المتغيّرة صراحةً
- [ ] الأرشفة بـ`/opsx:archive` (بعد النشر والتحقق) ثم `openspec validate --specs --strict` وسطر في «سجل
      التحديثات»

## توجيه الوكلاء

| القسم | الوكيل | ملاحظة |
|---|---|---|
| 1 · 2 (core والمولِّد والحارس) · 3 · 6 · 7 · 8 · 10 (الدوال) | `foumn-turnover-engineer` | يملك المنطق التجاري في `030` و`core`؛ يطلب من الحارس كل ما يمسّ 010/011/020 |
| 4 (المخطط والترحيل) | `foumn-turnover-engineer` + `engineering-database-reliability-engineer` | ترحيل صفوف حيّة بقيود `NOT VALID` |
| 5 · 9 (التسعير والاقتباس والتحقق وإعادة التسعير) | `engineering-payments-billing-engineer` | يملك سعر `deep` وفرع الشريك الخاص وسطر الفاتورة والإنذار؛ `foumn-turnover-engineer` يراجع الربط بالمُشغّل |
| 11 (الصلاحيات وpgTAP للدوال الجديدة) | `foumn-rls-guardian` | يرفض أي دالة بلا ملف pgTAP بدور `foumn_app` |
| 12 · 13 (التوثيق والإغلاق) | `project-management-project-shepherd` + المنسّق | `PROGRESS.md`/`LESSONS.md` |
| مراجعة ما قبل الدمج الشاملة | `specialized-codebase-archaeologist` | قراءة فقط |
| مراجعة PR | `engineering-code-reviewer` | |
