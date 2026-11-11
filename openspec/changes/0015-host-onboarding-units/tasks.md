# Tasks — 0015 إعداد المضيف والوحدات

**الترتيب مقصود:** اعتماد التصميم أولاً (لا تُنفَّذ شاشة بلا `approved`)، ثم الأساس في القاعدة
(حارس الإسناد قبل أي واجهة تكتب الشريك)، ثم المنطق النقي، ثم الواجهة. كل بند تنفيذ **يسبقه بند
الاختبار الفاشل** (TDD). لا `npm install` من وكيل فرعي. لا أمر يكتب على النسخة الحيّة بلا إذن
(القسم 11).

الرموز: `§` = قسم في `design.md` · `Q#` = سؤال مفتوح فيه · `[ ]` غير منجز.

## 0 — اعتماد التصميم (يسبق أي تنفيذ واجهة)

كل شاشة: كتابة/مراجعة `design/stitch/host/<screen>/spec.md` من `_TEMPLATE/spec.md` (لا حقل
فارغ)، جولة الشخصيات، بوابة الإنهاء، ثم `CHECKLIST.md`، ثم الحالة `approved`.

- [ ] تنسيق مع المالك على **ترتيب الخطوات** (§2): الشريك داخل الخطوة 2 بسبب `NOT NULL`؛
      تحديث `design/stitch/host/README.md` (وصف `onboarding-connect-calendar`) ليطابق
- [ ] `host/onboarding-connect-calendar/spec.md` — الخطوات 1–6 (الخامسة وسيلة الدفع الاختيارية، والسادسة «جاهز» لأول وحدة فقط) وكل حالات الخطوة 3 (§9) بتصميم
      فعلي لكل حالة: فارغة · جارٍ الاتصال (هيكل) · ok · empty · not_ical · unreachable ·
      invalid_url · too_large · مكرر · «ما زال يتصل»؛ الخطوة 4 (0/1/12 حجب)؛ الخطوة 2 (مقترح · لا تغطية ·
      دعوة · رقم خاطئ · حدّ المعدل)؛ **الدليل المصوّر** برسوم SVG بلا أرقام داخلها (الترقيم عنصر DOM)
      · RTL · داكن · 360 · 1440 · مكوّنات 0009 (`Field`/`SegmentedControl`/`Dialog`/`BottomBar`)
- [ ] **بوابة خطوات جاذر إن:** تُكتب خطواتها الفعلية من فحص تطبيقهم (أو عيّنة D1) **قبل** اعتماد
      الشاشة؛ لا «TBD» ولا نص مؤقت في `spec.md` المعتمد — إن لم تتوفر تبقى الشاشة `draft`
- [ ] `host/properties/spec.md` — فارغة بمثال حي · 4 وحدات جوال · 25 وحدة سطح مكتب بفلتر
      الحيّ · لا نتائج · مؤرشفة · غير مكتملة · دعوة معلّقة · تحميل · خطأ
- [ ] `host/property-settings/spec.md` — أقسام الوحدة · `Dialog` تأكيد الأثر للأوقات/الشريك/الدخول ·
      «كود محفوظ» · الاستبدال · الأرشفة (ممنوعة/مؤكَّدة) · الحفظ والخطأ
- [ ] `design-persona-walkthrough` للثلاث: **أبو فهد** (جوال، 4 وحدات، < 3 دقائق) و**أم سعود**
      (1440، 25 وحدة، «ابدأ من وحدة موجودة»، تصفية بالحيّ) — تقرير بالنتائج يُرفق بكل `spec.md`
- [ ] `design-ui-finish-gate-reviewer` على الثلاث (لا واجهة عامة قابلة للتبديل؛ الحالة الفارغة
      حيّة؛ شارات الحالة بلون+نص؛ الكهرماني للحقيبة وحدها)
- [ ] تسجيل المسار `/[locale]/(host)/onboarding` في خريطة الشاشات بـ`DESIGN.md`
- [ ] `design/handoff/CHECKLIST.md` بنداً بنداً لكل شاشة، ثم الحالة `approved` (لا يُنفَّذ
      شيء من القسم 7 قبلها)

## 1 — تنسيق وحسم الأسئلة (قبل الكود)

- [x] أجوبة Q1–Q7 محسومة في `docs/product/05-mvp-change-review.md` وملخَّصة في `design.md` §15
      (بلا رسوم تنظيف = 0007 · الحجب = `blocked` · لا قالب جديد للدخول · لا وصلة غير متحقَّق منها ·
      الحقيبة للمهام الجديدة · «جاهز» لأول وحدة)
- [ ] تأكيد مع `0006` أسماء `last_error_class` وتوقيع `fn_booking_decide_block` للمحوّل (§7)،
      ومالك فهرس التفرّد (§5.5)
- [ ] تأكيد مع `0010` توقيع `fn_create_invitation` (الأساسي/الاحتياطي، `individual`)، وأنه يُنشئ
      صف `partners` الخاص (A8) ويُدرج الرسالة في الصندوق الصادر، وأن حدّ المعدل والتكرار والتطبيع
      داخله، وأن الفرد الخاص `worker` فقط (D-8)
- [ ] تأكيد مع `0007` فرع `fn_price_base` للشريك الخاص (`price_base = 0`) ليطابق وعد الشاشة
- [ ] تأكيد مع `0014` العمود `partners.active` وأنه يسبق §2 هنا
- [ ] تأكيد مع `0017` مسار حفظ البطاقة الذي تحيل إليه خطوة وسيلة الدفع
- [ ] تأكيد مع `0008` أن العرض الأول يقرأ الشريك وقت الإنشاء (§1) — اختبار القبول في القسم 8
- [ ] تأكيد مع `0007` المُشغّل على `properties` ودالة العدّ (§1)
- [ ] إبلاغ `0016` أن غلاف `(host)/layout.tsx` ملكي (توسعة تحت `lg`)، وأن `lib/host/sample.ts` و`lib/host/setup-progress.ts` مشتركان
- [ ] تأكيد مع `0009` ملحق V-3 (`Field`/`SegmentedControl`/`RadioGroup`/`Dialog drawer`/`Banner`/
      `BottomBar`/`DataTable cardsBelow`/`EmptyState illustration`) وأدوات `formatTime`/`formatSar`
- [ ] تغيير `/opsx:update` على هذا التغيير إن حُسم سؤال بما يغيّر نطاقه (سبب مكتوب)

## 2 — قاعدة البيانات (pgTAP بدور `foumn_app` أولاً، ثم SQL) — يملكه `foumn-rls-guardian`

كل ملف pgTAP يُكتب **ويفشل** قبل التنفيذ. `tests/pgtap/` تحت أرقام `07x` (§12).

- [ ] **اختبار** `070_host_property_partner_guard` (يستعمل `fn_partner_serves_org`؛ يُنشئها هنا إن لم يسبقها 0008): شبكة ✓ · خاص بمؤسسته ✓ · خاص بمؤسسة أخرى
      ✗ `42501` · معرّف شريك غير موجود ✗ · `ops` ✓ · `backup = primary` ✗ — يفشل
- [ ] **تنفيذ** `fn_guard_property_partner_assignment()` + المُشغّل (§5.3)، `search_path =
      public, pg_temp`
- [ ] **اختبار** `071_host_access_code_write_only`: المضيف يكتب العمود ولا `select` (⇒
      `42501`)؛ تحويل الوضع يصفّره؛ `access_code_set_at` يتحدّث مع الكتابة؛ مضيف مؤسسة أخرى ✗
- [ ] **تنفيذ** عمود `access_code_set_at` (Drizzle + SQL) — وتصحيح تعليق «Coolify» في
      `property.ts` (§6)
- [ ] **اختبار** `072_network_partner_directory`: ثلاثة أعمدة فقط · لا `private` · لا شريك `active = false` · الأدوار
      غير المسموحة ✗ · بلا هوية `42501` · تطبيع الحيّ يطابق `fixtures/district-normalization.json`
- [ ] **تنفيذ** `fn_list_network_partners(text)` (§5.1) + `revoke … from public` + منح `foumn_app`
- [ ] **اختبار** `073_private_partner_invite`: الغلاف يفوّض إلى `fn_create_invitation` ولا يُدرج في
      `partners` ولا في أي جدول بنفسه · إنشاء بمؤسسته · (حدّ 5/ساعة وجوال غير سعودي `22023` ومكرر ✗
      تُختبر من جهة المضيف؛ المنطق في 0010) · قراءة دعوات مؤسسته فقط · الإلغاء بمؤسسته فقط · لا ظهور لمضيف آخر · الدعوة تنتهي
      بعد 7 أيام · القبول يحوّل الأساسي **عند القبول** ولا قبله (بالتنسيق مع اختبار `0010`)
- [ ] **تنفيذ** غلاف `fn_invite_private_partner` رقيق فوق `fn_create_invitation` (§5.2) — بلا إدراج
      في `partners` وبلا SMS؛ والإلغاء/إعادة الإرسال تفوَّض لدوال `0010`
- [ ] **اختبار** `074_channel_connections_host`: إدراج/تحديث بمؤسسته فقط ✗ لوحدة أخرى · التفرّد
      الجزئي `23505` · وصلة `active = 0` لا تُجلب
- [ ] **تنفيذ** الفهرس الفريد الجزئي (§5.5) — إن لم يكن `0006` أضافه
- [ ] **اختبار** `075_archive_property`: رفض مع `accepted`/`completed` ضمن الاعتراض/`disputed`
      مع قائمة المانعة · إلغاء `scheduled`/`offered`/`escalated` بالانتقال (صفوف `task_events`) ·
      تعطيل الوصلات · `audit_log` · استعادة لا تحيي الملغاة · مؤسسة أخرى ⇒ not found · التاريخ
      والتقارير والفواتير باقية · إعادة الاستدعاء تمرّ (idempotent)
- [ ] **تنفيذ** `archived_at` + `fn_archive_property`/`fn_restore_property` (§5.4) واستبعاد
      المؤرشف من العرض الآمن والمزامنة
- [ ] **اختبار** `076_kit_catalog_read_for_host`: المضيف يقرأ `kits` النشطة وأسعارها ولا يكتب
- [ ] `npm run generate --workspace=@foumn/db` ثم `npm run supabase:migrations --workspace=@foumn/db`؛
      حارس الانجراف يمرّ؛ تطبيق محلي على `db:up` فقط
- [ ] `npm run test:rls --workspace=@foumn/db` أخضر (بدور `foumn_app`)؛ تسجيل عدد الملفات
      والتأكيدات الجديد

## 3 — المنطق النقي (`packages/core`) — يسبقه اختباره

- [ ] **اختبار** `normalizeDistrict` (تشكيل/تطويل/ألف/تاء مربوطة/ياء/مسافات/فراغ) + ملف
      `fixtures/district-normalization.json` المشترك مع pgTAP `072`
- [ ] **تنفيذ** `normalizeDistrict` في `packages/core`
- [ ] **اختبار** `UNSTARTED_STATUSES` (= `scheduled`, `offered`) ثابتاً مصدَّراً، ويُستورده
      التطبيق؛ يتفق مع قائمة المُشغّل في `0007` (اختبار تطابق)
- [ ] **اختبار** `deriveSetupProgress` كجدول `it.each` (§2): لا وحدة / وحدة بلا وصلة / وصلة وحجب
      معلّق / مكتمل
- [ ] **تنفيذ** `deriveSetupProgress` و`timesGapWarning` (يستعمل `parseHhMm` — لا حساب توقيت يدوي)

## 4 — المخططات والنصوص — يسبقها اختبارها

- [ ] **اختبار** المخططات (Vitest): كل حدّ في §12، رسالة الخطأ **لا تردّد** القيمة، كود
      `lockbox` بلا قيمة ✗، كود مع `reception` ✗، `linen none` يصفّر الأطقم
- [ ] **اختبار** `schemas/property.parity.test.ts` (مصفوفات Zod = `pgEnum.enumValues`) +
      اختبار «لا `kitTier` في `components/host/**`» + اختبار «لكل خيار مفتاح في `ar.json`»
- [ ] **تنفيذ** `lib/schemas/property.ts` (§3.1) بثوابت `UNIT_TYPES`/`ACCESS_MODES`/`LINEN_MODES`
      و`ACCESS_CODE_PATTERN`؛ إزالة `propertySettingsSchema` القديم وتحديث مستورديه
- [ ] **تنفيذ** مفاتيح `ar.json` (§11) بيد `engineering-i18n-engineer`: بلا عربي مضمَّن في
      `.tsx`؛ `messages.test.ts` أخضر؛ مراجعة الألفاظ («مغادرة/قدوم» لا «تسجيل خروج/وصول»)؛
      التنسيق عبر `formatTime`/`formatSar`/`formatDate` حصراً

## 5 — التشفير — يسبقه اختباره

- [ ] **اختبار** `lib/crypto/access-code.test.ts`: ذهاب وإياب · عبث بالوسم · AAD خاطئ ·
      مفتاح خاطئ · مفتاح قصير يفشل الإقلاع · تدوير `keyId` · النص الصريح غائب عن كل رسالة
- [ ] **تنفيذ** `encryptAccessCode`/`decryptAccessCode` (§6) — إن سبق `0011` فتُوجد الوحدة
      بالفعل: تُستعمل ولا تُكرَّر
- [ ] التأكد أن `.env.example` يشرح `APP_ENCRYPTION_KEY` (32 بايت) بقيمة وهمية فقط

## 6 — Server Actions والاستعلامات — يسبقها اختبار تكامل بقاعدة محلية

(`db:up` + `db:seed` عبر دوال الانتقال؛ الاختبارات تفتح `withRole` فعلياً بدور `foumn_app`)

- [ ] **اختبار** لكل إجراء في §4: مؤسسة أخرى ⇒ `not_found` · مدخل غير صالح ⇒ `invalid_input` بلا
      صدى · `partner_not_allowed` · `kit_not_fitting` · `blocked_by_tasks` · `rate_limited` ·
      `crypto_unavailable` تفشل مغلقة ولا تحفظ نصاً صريحاً · الرابط الكامل لا يظهر في أي استجابة
- [ ] **اختبار** `previewUnitChangeAction` + `confirmedImpactToken` (انتهاء، تغيّر العدّ بين
      المعاينة والحفظ ⇒ إعادة عرض)
- [ ] **تنفيذ** `lib/actions/property-actions.ts` (حذف `updatePropertySettings` القديم)،
      `lib/host/units-queries.ts`، `lib/calendar/connect.ts` (محوّل 0006)، `lib/host/ical-guide.ts`
      (السجل)
- [ ] حذف `getHostProperties`/`getHostProperty` من `dev-data.ts` وإبقاء بقية الملف
- [ ] **اختبار** سجل الدليل (§8): كل `captionKey` في `ar.json`، كل رسم له مكوّن، 4–8 خطوات، لا «TBD»
- [ ] **اختبار** محوّل المزامنة (§7): كل `last_error_class` معروف له صف، وغير المعروف ⇒ `unreachable`
- [ ] **اختبار** حارس التنسيق: لا `Intl.` ولا `toLocale` ولا وسم محلية في الملفات الجديدة (V-5)

## 7 — الواجهة (بعد `approved` فقط) — `foumn-stitch-implementer` + `engineering-frontend-developer`

كل بند: خصائص منطقية فقط · توكنز `--fn-*` · `@foumn/ui` أولاً · نصوص من `@foumn/i18n` ·
`prefers-reduced-motion` · `size="lg"` للإجراء الأساسي.

- [ ] **اختبارات مكوّنات** (Vitest + RTL): `UnitCard` (حالة اتصال لون+نص)، `UnitFilters`
      (`aria-pressed`، `?district=`)، `SampleUnitCard` (يختفي عند وجود وحدة، يقرأ `lib/host/sample.ts`)،
      `ImpactDialog` على `Dialog variant="drawer"` (الأعداد)، `PaymentStep` (عرض/تخطٍّ/تُخفى)، `PendingBlocksReview` («حجبها كلها»، تصحيح فردي)، `IcalGuide` (تبديل المنصّة،
      `aria-hidden` للرسم، ترقيم الخطوات)، `AccessCodeField` (لا يعرض قيمة محفوظة، استبدال)،
      `PartnerPicker` (مقترح، لا تغطية، دعوة)
- [ ] مسار `(host)/onboarding` بخطوات 1–6 بلا `RoleNav` وبـ`BottomBar` + شريط التقدّم + مسودة `sessionStorage` (§2) +
      `deriveSetupProgress`
- [ ] الخطوة 3: لصق الرابط، «الصق من الحافظة» (اختياري)، polling عند `connecting`، الدليل المصوّر
      (`Dialog variant="drawer"` للجوال، بجانب الحقل تحت `lg:`)
- [ ] رسوم SVG للدليل من التوكنز (لا hex، فاتح+داكن، لا أرقام داخل الرسم؛ الترقيم شارة DOM) —
      `design-ui-designer` للمرجع
- [ ] الخطوة 4: مراجعة الحجوبات بالجملة + تذكير لاحق في قائمة الوحدات
- [ ] `(host)/properties/page.tsx`: قراءة حيّة، فلتر الحيّ، المؤرشفة، الحالة الفارغة الحيّة،
      «غير مكتملة/دعوة معلّقة»
- [ ] `(host)/properties/[id]/page.tsx` + `PropertySettingsForm` يُعاد بناؤه بأقسام تُحفظ كلٌّ على
      حدة، وورقة الأثر، و«الكود محفوظ»، والمنطقة الحرجة (الأرشفة)
- [ ] «ابدأ من وحدة موجودة» (نسخ الإعدادات بلا كود/اسم/رابط)
- [ ] غلاف `(host)/layout.tsx` (**ملكي**): التوسعة تحت `lg:` ثم يستهلكه 0016
- [ ] حذف `kitTier` من نموذج المضيف؛ اختيار الحقيبة من الكتالوج مع محتوياتها وسعرها بالهللة
      المعروض بالريال
- [ ] تغيير الحالة في كل `spec.md` إلى `implemented` بعد بوابة الإنهاء

## 8 — Playwright (§12) — يسبقه كتابة السيناريو فاشلاً

- [ ] `apps/web/e2e/host-onboarding.spec.ts`: مسار الشبكة · مسار الشريك الخاص · أخطاء الربط ·
      الاستئناف · العزل بين مضيفين · أم سعود (25 وحدة + فلتر)
- [ ] قياس الزمن (< 180 ثانية)، المزامنة ≤ 30 ثانية، ≤ 8 حقول إلزامية، ≤ 25 تفاعلاً، p95 للإجراءات
      ≤ 800ms — بعتبات تفشل الاختبار
- [ ] سيناريو خطوة وسيلة الدفع: تخطٍّ ⇒ «جاهز» برسالة الانتظار وشريط في الشاشة الرئيسية؛ ومن لديه
      وسيلة لا يرى الخطوة؛ و«جاهز» لا يظهر عند الوحدة الثانية
- [ ] اختبار قبول «بلا رسوم تنظيف»: مهمة معتمدة لشريك خاص ⇒ فاتورة بلا سطر تنظيف (مع 0007)
- [ ] اختبارا قبول مشتركان: (أ) تغيير الأوقات يعيد حساب `scheduled`/`offered` فقط (مع 0007)،
      (ب) تغيير الشريك ثم إنشاء عرض لمهمة `scheduled` ⇒ للجديد، وللعرض المفتوح يبقى (مع 0008)
- [ ] خادم iCal محلي داخل الاختبار بعيّنة Airbnb حقيقية من fixtures `packages/core` (وعيّنة جاذر إن
      **مصطنعة موسومة** حتى D1)
- [ ] `golden-path.spec.ts` لا يُمسّ؛ تُحدَّث تعليقه إن غدت الخطوة الأولى منه مغطّاة هنا

## 9 — مراجعة بصرية ووصولية

- [ ] لكل شاشة: RTL افتراضي · داكن · 1440 · 390 · 360 — لقطات وقراءة `read_page` (لقطة بعد تمرير
      الصفحة برمجياً، القاعدة 16)
- [ ] `design/handoff/CHECKLIST.md` بنداً بنداً على التنفيذ الفعلي (لا على التصميم)
- [ ] `testing-accessibility-auditor`: لوحة المفاتيح بترتيب RTL، `aria-live` لنتيجة الربط،
      `aria-pressed` للفلاتر، إدارة التركيز عند فتح/إغلاق الورقة، أهداف لمس ≥ 44px، لا لون وحده
- [ ] `design-persona-walkthrough` على **التنفيذ**: أبو فهد (موقوت يدوياً ≤ 3 دقائق شاملاً الدعوة)
      وأم سعود — وتجربة مع 3 مضيفين فعليين دون مساعدة (معيار M3)
- [ ] `security-ai-generated-code-auditor` على: وحدة التشفير · الإجراءات · دوال SQL الجديدة (خصوصاً
      الأخطاء لا تردّد المدخلات، الرابط/الكود لا يصلان السجلات، حارس الإسناد)
- [ ] فحص watchtower: لا خاصية فيزيائية ولا hex خام ولا عربي مضمَّن في الملفات الجديدة

## 10 — التحقق (المخرج الفعلي هو الدليل — يُنقل حرفياً قبل أي ادّعاء)

```bash
npm run typecheck                                  # المتوقع: exit 0، 7 حزم
npm run lint                                       # المتوقع: exit 0 — لا خاصية فيزيائية
npm run test                                       # المتوقع: كل الحزم خضراء؛ يزيد العدد عن 474
npm run test:rls --workspace=@foumn/db             # المتوقع: ok لكل ملف بما فيها 070–076
npm run test:e2e --workspace=@foumn/web -- host-onboarding   # المتوقع: كل السيناريوهات خضراء
npm run build                                      # المتوقع: next build ناجح للتطبيقين
npm run supabase:migrations --workspace=@foumn/db  # المتوقع: لا فرق في git بعده (حارس الانجراف)
openspec validate 0015-host-onboarding-units --strict
openspec validate --all --strict                   # المتوقع: كل شيء valid
```

- [ ] تشغيل الأوامر أعلاه؛ لصق المخرجات في وصف الـPR (لا «يبدو أخضر»)

## 11 — الإنهاء

- [ ] **تطبيق على النسخة الحيّة (بإذن صريح — القاعدة 23):** `provision`/`sql` للملفات الجديدة
      وحدها ثم `npm run provision:verify`؛ **لا بذر موجَّه إليها**؛ تسجيل المخرج
- [ ] تأشير `PROGRESS.md` → M3: «بوابة المضيف: ربط iCal بشرح مصوّر، تأكيد الحجوبات» ✅ ·
      «إعداد الوحدة» ✅ · «دعوة شريك خاص» ✅ (البنود الباقية: «اليوم»/التقرير/«الضيف غادر» ملك
      `0016`) + سطر في «سجل التحديثات» + «اللوحة السريعة»
- [ ] `LESSONS.md`: مُدخل + سطر في «القواعد المستخلصة» لما فاجأ فعلاً. مرشّحات متوقَّعة، تُكتب فقط
      إن تأكدت: (أ) **ترتيب الإعداد فرضه `NOT NULL` لا الذوق** ، (ب) **سياسة `FOR ALL` على
      جدول بمفتاح أجنبي لجدول مقيَّد القراءة لا تحرس هوية المرجع** (ثغرة إسناد الشريك)،
      (ج) **عمود write-only لا يُشتق منه «هل أُدخل؟»** (حاجة `access_code_set_at`)
- [ ] مراجعة شاملة للفرع كله بـ`specialized-codebase-archaeologist` (القاعدة 22) — قراءة فقط،
      بقائمة الملفات المتغيّرة وتنبيه أن غيرها قد يكون عمل وكيل شقيق
- [ ] مراجعة PR بـ`engineering-code-reviewer`؛ معالجة الملاحظات بـ`receiving-code-review`
- [ ] **الأرشفة** (`/opsx:archive`) فقط بعد: الاختبارات خضراء · الدمج منشور · تجربة 3 مضيفين
      ناجحة · `PROGRESS.md` محدَّث؛ ثم `openspec validate --specs --strict` وسطر في سجل التحديثات

## توجيه الوكلاء

| القسم | الوكيل | ملاحظة |
|---|---|---|
| 0 اعتماد التصميم | `design-persona-walkthrough` ثم `design-ui-finish-gate-reviewer`؛ المرجع البصري `design-ui-designer` | لا تنفيذ بلا `approved` |
| 1 التنسيق | منسّق الجلسة + `project-management-project-shepherd` | الأسئلة محسومة في المراجعة؛ يبقى A8/R1/R2 (`design.md` §15) |
| 2 قاعدة البيانات | `foumn-rls-guardian` (يرفض أي سياسة/دالة بلا pgTAP) · `engineering-database-reliability-engineer` للهجرة | يملك `010`/`011`/`02x` و`tests/pgtap/` |
| 3 المنطق النقي | `engineering-senior-developer` | `packages/core` فقط |
| 4 المخططات + i18n | `engineering-frontend-developer` للمخططات · `engineering-i18n-engineer` للنصوص | |
| 5 التشفير | `engineering-backend-architect` + مراجعة `security-ai-generated-code-auditor` | |
| 6 الإجراءات | `engineering-backend-architect` | `withRole` فقط |
| 7 الواجهة | `foumn-stitch-implementer` (تنفيذ الشاشات المعتمدة) + `engineering-frontend-developer` (المكوّنات المشتركة) | worktree معزول لكلٍّ (القاعدة 17)؛ الدمج على المنسّق |
| 8 Playwright | `testing-test-automation-engineer` | |
| 9 مراجعة | `testing-accessibility-auditor` · `design-persona-walkthrough` · `security-ai-generated-code-auditor` | |
| 10–11 التحقق والإنهاء | المنسّق · `specialized-codebase-archaeologist` (مراجعة الفرع) · `engineering-code-reviewer` | |
| تنسيق خارجي | `engineering-identity-access-engineer` (0010) · `foumn-turnover-engineer` (0006–0008) · `engineering-payments-billing-engineer` (خطوة البطاقة، 0017) | كتابة كلٍّ في ملفاته فقط |
