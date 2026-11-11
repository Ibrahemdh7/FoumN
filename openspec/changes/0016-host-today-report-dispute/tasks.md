# Tasks — 0016 يوم المضيف: «اليوم» والتقرير والاعتراض

**الترتيب مقصود:** بوابة التصميم أولاً، ثم الاعتماديات، ثم المنطق النقي والقاعدة (اختبار فاشل قبل
كل تنفيذ)، ثم الواجهة، ثم الإثبات. `⟨Dn⟩`/`⟨An⟩` = اعتمادية/افتراض في `design.md` §16 · §18.
المرجع الملزم: `docs/product/05-mvp-change-review.md`.

> **قاعدة الاختبار:** كل بند تنفيذ يسبقه بند «اختبار فاشل». لا `[x]` بلا مخرج أمر قابل للإعادة.
> كل pgTAP بدور `foumn_app` لا المالك، وكلها في ملف واحد `099_host_today_report_dispute.sql`
> (عدا صفوف `transition-vectors.json` وسجل الجدولة اللذين يولّدان اختبارات غيره).

## 0 — اعتماد التصميم (V-7: بلا تصدير Stitch)

- [ ] `host/calendar/spec.md` · `host/task-report/spec.md` · `host/dispute/spec.md`: من
      `design/stitch/_TEMPLATE/spec.md` **حقلاً حقلاً** (المجلدات الثلاثة فارغة اليوم) بنصوص عربية
      نهائية؛ جدول البيانات يشير إلى العروض/الدوال في `design.md` §2 لا إلى `dev-data.ts`؛ ويُضاف مجلد/قسم
      لصفحة الرابط `/r/<token>` (تصحيح خريطة الشاشات في V-8)
- [ ] `host/today/spec.md`: تحديث من `draft`: جدول البيانات ← `host_task_feed`/`host_task_progress`/
      `fn_host_unit_day`؛ أسئلته الثلاثة تُجاب (المزيد = ورقة سفلية · وحدات بلا مغادرة تُطوى عند >3 ·
      لا عتبة هامش في الواجهة)؛ شريط «بانتظار وسيلة دفع»؛ يُحذف «بيانات مخزّنة بشارة قديمة»
- [ ] `design-persona-walkthrough`: أبو فهد (360، بين اجتماعين) وأم سعود (1440، 25 وحدة) على الشاشات
- [ ] `customer-success-manager`: تدفق الاعتراض من الرابط إلى القرار (النصوص، وعد الـ24 ساعة، رفض ما بعد
      المهلة، شريط وسيلة الدفع، Q3)
- [ ] `design-ui-finish-gate-reviewer`: `CHECKLIST.md` بنداً بنداً لكل شاشة. **غياب التصدير مقبول (V-7)**:
      الدليل `spec.md` عكسي + لقطات معاينة حيّة (فاتح/داكن × 1440/390) تُسجَّل في كل `spec.md`
- [ ] تغيير الحالة إلى `approved` (مع سطر «لا تصدير Stitch — V-7»)، ثم `implemented` بعد مراجعة لقطات
      المعاينة المنفَّذة

## 1 — فحص الاعتماديات (قراءة فقط)

- [ ] ⟨D1⟩ 0008: `task_dispatch_state.risk_stage` و`hold_reason` (الاسم الفعلي ⟨A10⟩) وسياسة قراءة المضيف
- [ ] ⟨D2⟩ 0010: `fn_task_report_projection` مغلَّفة بفحص ملكية، `fn_report_by_token`، إعادة التوجيه بـ`next`
- [ ] ⟨D3⟩ 0009: ملحق V-3 (`TaskCard` `alert/kind/kit`، `PhotoGrid pairs`، `Dialog variant="drawer"`، `Banner`،
      `SegmentedControl`، `Field`، `Toast`، `Avatar`، `KitBadge`) ومنسّقات `@foumn/i18n` والأوزان
- [ ] ⟨D4⟩ 0007: `fn_declare_guest_left` (`en_route`، تسجيل الإعلان عند انتظار، تبنّي الحجز اللاحق)،
      `fn_quote_task_price`، حدث `booking_cancelled_after_completion`، `guest_left_after_wait`
- [ ] ⟨D5⟩ 0011: `fn_task_photo_coverage`، أحداث `guest_present`، `signReadUrl`، شكل `task_photos`
- [ ] ⟨D6⟩ 0015: ورقة تأكيد الحجب، `(host)/layout.tsx` تحت `lg:`، وحدة `lib/host/sample` (الاسم النهائي)
- [ ] ⟨D8·D9·D10⟩ 0014 `fn_ops_waive_missing_photos` · 0012 `usePolling` · 0017 شاشة «طريقة الدفع»
- [ ] ترتيب الدمج على `020`: 0007 ← 0016 (`fn_create_manual_task`) ← 0017؛ وتسجيل رقم `037` في جدول الملكية
- [ ] قياس خط الأساس: `npm run test` و`npm run test:rls --workspace=@foumn/db` قبل البدء

## 2 — `packages/core` (Vitest، اختبار أولاً)

- [ ] اختبار فاشل: `riyadhDayBounds` (يوم عادي، الجمعة، 23:59 ثم 00:00 بتوقيت الرياض، مدخل سيئ يرمي)
- [ ] `time/riyadh.ts`: `riyadhDayBounds` و`riyadhRangeBounds(view, anchorKey)` (أسبوع أحد · شهر 6 أسابيع ⟨A4⟩)
- [ ] اختبار فاشل: `classifyHostTask` يغطي **كل** عنصر في `ALL_TASK_STATUSES`؛ `atRisk` و`guestWaiting`
      يرفعان المغطاة إلى `attention`؛ `holdReason` يرفع `scheduled`/`offered`؛ `cancelled` مستثناة
- [ ] اختبار فاشل: `summarizeCoverage` («كلها مغطاة» فقط مع `awaiting = 0 && attention = 0 && total > 0`)
      و`sortHostTasks` (`escalated` ثم `guest_waiting` ثم `at_risk` ثم المحتبسة ثم `disputed` ثم الباقي، مستقر)
- [ ] `turnover/coverage.ts` وتصديره من `index.ts`
- [ ] صفوف `transition-vectors.json` (يبدأه 0008): `completed→disputed` (`host_owner`) · `verified→disputed`
      غير قانوني · `disputed→verified` (`ops`,`host_owner`) · `completed→verified` (`ops`, نظام)؛ ثم تعديل
      `state/machine.ts` — اختبارات Vitest تتولّد من الملف

## 3 — `packages/db` (pgTAP بدور `foumn_app` أولاً — `foumn-rls-guardian`)

**3.1 المهلة والاعتراض (في `020`)**
- [ ] pgTAP 099 فاشل: `fn_task_dispute_deadline` — قدوم تالٍ؛ اكتمال بعد القدوم (18:00 بعد 16:00 ⇒ 18:00
      غداً)؛ آخر دليل بعد الاكتمال يدفعه؛ لا حجز تالٍ (+24 ساعة)؛ **لا يتأثر بالجمعة/رمضان** ⟨A1⟩
- [ ] `020`: `fn_task_dispute_deadline` (نقية `immutable`)
- [ ] pgTAP 099 فاشل: الاعتراض **بعد المهلة يُرفض** (`dispute_window_closed`) بلا تغيّر حالة ولا حدث؛
      **قبلها** ينجح فيصير `disputed` بحدث فيه `reason`/`photo_path`؛ يُرفض على `verified`/`billed`/
      `in_progress`/`scheduled`؛ ثاني اعتراض (`already_disputed`)؛ سبب <3 أو >500؛ `reclean` للمضيف ⟨A2⟩؛
      مسار صورة غريب؛ مؤسسة أخرى (`42501`)؛ بلا هوية
- [ ] `020`: `fn_dispute_task(uuid, text, text default null)` — **`drop function if exists fn_dispute_task(uuid, text)`**
      ثم `create` وتعديل سطر المنح في مكانه؛ pgTAP: `to_regprocedure('fn_dispute_task(uuid,text)') is null`؛
      تحديث مستدعيها في `seed.ts` والاختبارات
- [ ] pgTAP 099 فاشل: `fn_withdraw_dispute` — يسحب `disputed` فتصير `verified` (حدث `dispute_withdrawn`)؛
      يُرفض بعد الحسم ولمؤسسة أخرى؛ سباق سحب/حسم في جلستين لا يُنتج حالتين
- [ ] `020`: `fn_withdraw_dispute` والمنح

**3.2 الاعتماد التلقائي**
- [ ] pgTAP 099 فاشل: `fn_verify_task(uuid, boolean)` تقبل `ops` فقط؛ **`to_regprocedure('fn_verify_task(uuid)') is null`**
- [ ] `020`: **`drop function if exists fn_verify_task(uuid)`** ثم `create fn_verify_task(uuid, boolean default false)`
      وتعديل سطر المنح في مكانه
- [ ] pgTAP 099 فاشل: `fn_auto_verify_due_tasks` — تعتمد `completed` المتجاوزة للموعد فقط؛ لا تلمس
      `pending_upload` **ولا تبقى عالقة بعد إعفاء 0014** (بعد `fn_ops_waive_missing_photos` تصير مؤهَّلة وموعدها
      من لحظة الإعفاء)؛ لا تلمس `disputed`؛ تشغيلان متتاليان لا يكرران (ولا سطر فاتورة ثانٍ — 0003)؛ تحترم
      `limit`؛ فشل مهمة لا يوقف الباقي؛ حدث `verified` بـ`meta.auto = true`
- [ ] pgTAP 099 فاشل: **سباق** اعتراض/اعتماد على المهمة نفسها (جلستان) ينتهي بحالة واحدة
- [ ] `037`: `fn_auto_verify_due_tasks` (دور `ops`) + المنح
- [ ] صف `foumn_auto_verify` (`*/5 * * * *`, `http`, `/api/cron/auto-verify`) في **سجل الجدولة** (060، الـGuardian)؛
      اختبار `050` يقرؤه؛ ثم `npm run supabase:migrations --workspace=@foumn/db` (مولَّد — لا تحرير يدوي)

**3.3 العروض والدوال القرائية (`037_host_portal.sql` — بعد 020/026/036، لا في 011)**
- [ ] pgTAP 099 فاشل: `host_task_feed` — مضيف يرى مؤسسته فقط؛ شريك/عامل/بلا هوية صفراً؛ لا عمود سعر؛
      `at_risk` من `task_dispatch_state` (مضيف آخر لا يراه)؛ `hold_reason` يطابق ما يكتبه 0008
- [ ] pgTAP 099 فاشل: `host_task_progress` — `dispute_deadline_at` = الدالة لكل صف؛
      `photos_uploaded/required` = `fn_task_photo_coverage` حرفياً؛ `guest_waiting` من الأحداث
      (ينتهي بـ`guest_left` أو `guest_left_after_wait`)؛ `evidence_at` يشمل الإعفاء
- [ ] pgTAP 099 فاشل: `fn_host_unit_day(date)` — وحدات المضيف فقط؛ لا عمود اسم/هاتف ضيف (فحص الكتالوج)
- [ ] pgTAP 099 فاشل: `fn_host_worker_cards(uuid[])` — معرّف غريب يُسقَط بلا تسريب؛ لا هاتف؛ مطابقة
      `fn_task_worker_card` لمهمة واحدة
- [ ] pgTAP 099: **كل عروض `public` بـ`security_invoker`** بعد تطبيق 037 (الفحص القائم في 011 يسبقه)
- [ ] `037`: العرضان · `fn_host_unit_day` · `fn_host_worker_cards` · الفهرس `(property_id, window_start)` ·
      `revoke … from public` + `grant execute … to foumn_app` + `grant select` للعرضين (المنح هنا لا في 011)
- [ ] الفهرس في مخطط Drizzle (`task.ts`)؛ حارس التطابق: اختبار المخطط القائم

**3.4 الطلب اليدوي والتقييم (`020` / `037`)**
- [ ] pgTAP 099 فاشل: `fn_create_manual_task` — نافذة منتهية (`window_in_past`)؛ بداية ماضية ونهاية قادمة ⇒
      بداية = الآن؛ تداخل مع `accepted` (`overlaps_open_task` + معرّف في `hint`)؛ تداخل مع `completed` يُقبل؛
      مضيف بنوع غير `manual` يُرفض؛ **السعر المثبَّت = `fn_quote_task_price` لحظة الإنشاء**؛ `partner_id` فارغ
- [ ] `020`: فحوص المقدّمة (بعد دمج تعديلات 0007)؛ وتعديل `seed.ts` لنوافذ يدوية نسبية لـ`now()`
- [ ] pgTAP 099 فاشل: `ratings` — تقييم ثانٍ لنفس المهمة يُرفض؛ المضيف لا يقيّم شريكاً غير شريك المهمة
- [ ] `unique (task_id)` على `ratings` في `037` و`audit.ts` معاً بعد فحص بيانات البذر

**3.5 اختبارات تكامل «الضيف غادر» (الدالة ملك 0007 — C1–C3 بنود عنده)**
- [ ] pgTAP 099 تكاملي: الحالات المسموحة (`en_route` منها) والمرفوضة، التكرار بلا أثر ثانٍ، البداية المعلنة
      تنجو من إعادة الحساب والمزامنة، تبنّي الحجز اللاحق للمهمة اليدوية بعد `accepted` — فشلها يُرفع على 0007

## 4 — `packages/ui`: استهلاك لا كتابة (C5)

- [ ] تحقق أن 0009 سلّم ما في §1-D3؛ **0016 لا يعدّل `TaskCard` ولا `PhotoGrid`**. أي نقص يُرفع على 0009
- [ ] اختبار فاشل: لقطة/اختبار مكوّن يثبت أن `TaskCard` يقبل `alert {tone:'needs-attention', label}` ولا يعتمد
      اللون وحده، و`PhotoGrid pairs` يعلّم الجانب الناقص — (اختبار تكامل في `apps/web` على الواجهة المسلَّمة)
- [ ] ESLint للخصائص المنطقية يمرّ على ما يضيفه هذا التغيير

## 5 — `apps/web`: البيانات والمسارات (اختبار أولاً)

- [ ] اختبار فاشل: `lib/host/` — `getHostToday` تصدر **≤ 3 جمل** لمضيف بوحدة ولمضيف بـ25 وحدة/200 مهمة
      (عدّاد جمل)، وحدود الرياض (مهمة 00:30 بتوقيت الرياض تقع في يوم الرياض لا UTC)
- [ ] اختبار فاشل: `no-deadline-arithmetic.test.ts` ولا استيراد دالة تنبؤ ولا تنسيق يدوي (`Intl`) خارج
      `@foumn/i18n` في `apps/web/src/lib/host` و`components/host`
- [ ] `getHostToday` · `getHostCalendar(view, anchor, district)` · `getHostTaskReport(id)` · `getHostBlocks(range)`
      بـ`withRole("host_owner", …)`؛ استبدال دوال المضيف من `dev-data.ts` (يبقى ما لغيره)
- [ ] اختبار فاشل: `GET /api/tasks/[taskId]/photos/[photoId]` — مضيف غريب 404، بلا جلسة 401، `302` برابط ≤ 60
      ثانية عبر `signReadUrl` (0011) و`Cache-Control: private, no-store`؛ ثم المسار و`/worker-photo`
- [ ] اختبار فاشل ثم تنفيذ: `app/r/[token]/page.tsx` — **الصفحة ملك 0016**: رمز صالح يصيّر `ReportEvidence`
      بصور موقّعة بـ`signReadUrl`؛ رمز منتهٍ/مجهول ⇒ OTP ثم `next`؛ «اعتراض» يحوّل لـOTP؛ الرؤوس
      `no-store` و`noindex` و`no-referrer`
- [ ] اختبار فاشل ثم تنفيذ: `POST /api/uploads/sign` بـ`purpose: "dispute"` (`host_owner` فقط، مهمة مملوكة
      `completed` ضمن المهلة، دلو `SUPABASE_DISPUTE_BUCKET` + `.env.example` بقيمة وهمية)؛ مسار العامل لم يتغير
- [ ] اختبار فاشل ثم تنفيذ: `api/cron/auto-verify` (401 بلا سرّ، `withOps`، `{verified, failed}`، 500 إن
      `failed > 0`، حارس التراكم ⟨A6⟩)
- [ ] اختبار فاشل ثم تنفيذ: الإجراءات `openDispute` (تنادي `fn_dispute_task` وتترجم `detail`) ·
      `withdrawDispute` · `quoteManualClean` · `requestManualClean` (يعيد الاقتباس ويقارنه) ·
      `declareGuestLeft` · `submitRating`؛ وتحديث `schemas/dispute.ts` (`photoPath` بالنمط `disputes/<uuid>/…`)
- [ ] معالجة `?dispute=1` (تفتح ورقة الاعتراض بعد عودة `next`)
- [ ] اختبار فاشل ثم تنفيذ: `relativeDayLabel` (اليوم/غداً/أمس عند منتصف الليل بتوقيت الرياض)
- [ ] تحقق (لا تعديل): `app/sw.ts` بعد 0011 لا يخدم صفحات المضيف من الذاكرة (§14)

## 6 — الشاشات (بعد `approved`؛ `foumn-stitch-implementer` ثم `engineering-frontend-developer`)

- [ ] اختبار مكوّن فاشل ثم تنفيذ: `CoverageSummary` (فوق `Banner`: الحالات الثلاث + فارغة) · `PaymentHoldBanner` ·
      `ReportEvidence` (يصيّر مخرج الإسقاط ويُستعمل في `/r/<token>` والتقرير) · `DisputePanel` فوق `Dialog
      variant="drawer"` (سبب قصير، صورة تفشل، الأخطاء المسمّاة) · `RatingPrompt` · `ManualCleanForm` (وكتلة
      السعر المفصَّل، وإعادة تأكيد عند تغيّره) · `GuestWaitingAction`. التحديث الحي بـ`usePolling(60_000)` من 0012
- [ ] «اليوم»: `(host)/page.tsx` + `loading.tsx` + `error.tsx` — ترتيب الأقسام (design §12)، **شريط
      «بانتظار وسيلة دفع»**، «تحتاج انتباهك» أولاً، «من أمس»، «مفتوحة للاعتراض»، «بلا مغادرة» المطوية >3،
      القدومات، اليوم النموذجي من `lib/host/sample` (منسَّق مع 0015)، زر «الضيف غادر» للحالات المقبولة
      وللمهام ذات الحجز، العنوان بـ`font-display`، `TaskCard` بـ`alert {tone,label}` و`kind` و`kit`
- [ ] التقويم: `SegmentedControl` أسبوع/شهر، تصفية الحي في الـURL (مُرمَّز — القاعدة 18)، الحجوب (تأكيد
      بورقة 0015)، سطح المكتب شبكة/الجوال قائمة، `EmptyState` للتصفية
- [ ] التقرير: `ReportEvidence` (لا إعادة تركيب) و`PhotoGrid pairs`، حالات ما قبل التنفيذ و`pending_upload`،
      الخط الزمني، البلاغات، ملاحظة «أُلغي الحجز بعد الاكتمال»، حالة الاعتراض/القرار/التقييم
- [ ] الاعتراض (داخل التقرير) ورفع الصورة مع تصغير 1600px والسحب بتأكيد؛ طلب التنظيف اليدوي من «المزيد»
      ورأس «اليوم»
- [ ] تغيير `spec.md` لكل شاشة إلى `implemented` بعد الشحن والتحقق

## 7 — `packages/i18n`

- [ ] مفاتيح `host.today` (التغطية بالحالات الثلاث، المجموعات، الفارغة، «مثال»، شريط وسيلة الدفع)،
      `host.calendar`، `host.taskReport` (الخط الزمني، البلاغات، النتائج الثلاث، الإلغاء بعد الاكتمال)،
      `host.dispute` (الأخطاء المسمّاة)، `host.manualRequest` (الاقتباس)، `host.rating` — عربي أولاً بصيغ الجمع
      الصحيحة، ثم en/ur إن فرضها اختبار التكافؤ
- [ ] `language-translator`: مراجعة العربية (سياق المضيف السعودي)
- [ ] لا عربي مُضمَّن في أي `.tsx` جديد (`grep` على الملفات المتغيّرة)

## 8 — Playwright (محلياً مع `db:up` + `db:seed`؛ ربطها بـCI ملك 0019)

- [ ] **رابط التقرير:** `/r/<token>` بلا دخول فيظهر العامل والصور أولاً ← «اعتراض» يطلب OTP ثم يعود بورقة
      مفتوحة ← «اليوم» يطلب الدخول ← رابط منتهٍ يطلب OTP ويعود للتقرير نفسه (يتطلب 0010؛ وإلا واجهة وهمية)
- [ ] «اليوم» من القاعدة: 3 مغادرات بحالات مختلفة ← الملخص الصحيح؛ `escalated` تمنع «كلها مغطاة»؛ معرّضة
      للتأخر ترتفع بنص؛ **مضيف بلا وسيلة دفع يرى الشريط ثم يزول بعد إضافتها**
- [ ] **عامل ينتظر:** `guest_present` ← «تحتاج انتباهك» بزر ← «الضيف غادر» يزيل التنبيه
- [ ] اعتراض ← `disputed` ← سحب ← `verified`؛ وبعد المهلة (تقديم الساعة في البذر) الاعتراض يُرفض والوظيفة تعتمد
- [ ] طلب يدوي: السعر المعروض يطابق المثبَّت، ثم حجز مزامَن لاحق ⇒ مهمة واحدة؛ «الضيف غادر» ثم مزامنة ⇒ البداية باقية
- [ ] فصل المضيفين: مضيف ثانٍ لا يرى مهام الأول ولا صورها (404)

## 9 — مراجعة بصرية ووصولية (لقطات هي الدليل — القاعدة 15)

- [ ] مصفوفة: {اليوم، التقويم، التقرير، ورقة الاعتراض، `/r/<token>`} × {فاتح، داكن} × {1440، 390، 360} بـ`dir="rtl"`
- [ ] 25 وحدة بتصفية الحي على 1440 بلا تمرير لأهم المغادرات؛ اليوم لأم سعود بعمودين
- [ ] `testing-accessibility-auditor`: تباين AA لـ`needs-attention` فاتحاً وداكناً، ترتيب القراءة، لا اعتماد
      على اللون وحده، حلقات التركيز، أهداف ≥ 44px، `prefers-reduced-motion`؛ وأن الحقيبة وحدها كهرمانية (V-1)
- [ ] بلا اتصال: صفحة الخطأ لا نسخة قديمة من «اليوم»
- [ ] `design-ui-finish-gate-reviewer` على المنفَّذ فعلياً
- [ ] `testing-performance-benchmarker`: الجمل الثلاث < 150ms على بذر 25 وحدة/200 مهمة (`EXPLAIN (ANALYZE)`)

## 10 — التحقق (المخرج حرفياً في `PROGRESS.md`)

| الأمر | المتوقع |
|---|---|
| `openspec validate 0016-host-today-report-dispute --strict` | `Change '0016-host-today-report-dispute' is valid` |
| `openspec validate --all --strict` | كل التغييرات والمواصفات valid |
| `npm run typecheck` | 7 حزم بلا أخطاء |
| `npm run lint` | 0 أخطاء (يشمل الخصائص المنطقية) |
| `npm run test` | أخضر؛ العدد = خط الأساس + اختبارات هذا التغيير |
| `npm run test:rls --workspace=@foumn/db` | كل الملفات `ok` بما فيها `099`، 0 فاشل |
| `npm run supabase:migrations --workspace=@foumn/db && git diff --exit-code supabase/migrations` | لا فرق (حارس الانجراف) |
| `npm run test:e2e --workspace=@foumn/web` (محلياً مع البذر) | سيناريوهات §8 خضراء |
| `npm run build` | `next build` للتطبيقين ينجح |
| **(بإذن المؤسس — يكتب على الحيّة)** تطبيق `020/037` ثم `npm run provision:verify` | الاختبارات الأمنية الخمسة خضراء (القاعدة 23) |

## 11 — توثيق وإغلاق

- [ ] `PROGRESS.md`: M3 — «شاشة اليوم» · «التقرير بالصور + اعتراض + تقييم» · «"الضيف غادر" + طلب تنظيف يدوي»
      (إعداد الوحدة ودعوة الشريك الخاص ملك 0015)، والمخرجات الحرفية، وسطر في «سجل التحديثات»
- [ ] `LESSONS.md` (إن ثبتت فعلاً): «أي مهلة مواصفة تُفرض في دالة الرفض لا في الواجهة ولا في الوظيفة وحدها»
      (`fn_dispute_task` قبلت `verified` بلا مهلة وجدول الآلة خالفها)
- [ ] `design/stitch/host/*/spec.md` → `implemented`
- [ ] **مراجعة شاملة للفرع** (`specialized-codebase-archaeologist`، قراءة فقط، القاعدة 22) بقائمة الملفات
      المتغيّرة صراحةً: انحراف الآلة/SQL، نسخ ثانية للمهلة والتغطية، حدود `host_owner`، الصور المباشرة
- [ ] معالجة النتائج ثم إعادة §10 ثم الأرشفة `/opsx:archive` (بعد النشر والتحقق)

## توجيه الوكلاء

كل وكيل متخصص: **Sonnet · جهد High**، مالك واحد لكل مسار، ولا `npm install` من وكيل فرعي. الكتابة
المتوازية ⇒ `isolation: worktree` والدمج على المنسّق.

| القسم | الوكيل | المسار الذي يكتبه فقط |
|---|---|---|
| 0 (مواصفات الشاشات) | `design-ux-architect` | `design/stitch/host/*/spec.md` |
| 0 (تمرير الشخصيات) | `design-persona-walkthrough` | تقرير (لا كتابة) |
| 0 · 9 (البوابة) | `design-ui-finish-gate-reviewer` | تقرير + علامات `spec.md` |
| 0 (تدفق الاعتراض والنصوص) | `customer-success-manager` | نصوص مقترحة في `spec.md` الاعتراض |
| 6 (تنفيذ التصميم المعتمد) | `foumn-stitch-implementer` | `apps/web/app/[locale]/(host)/**` · `app/r/**` · `components/host/**` |
| 2 · 3.5 | `foumn-turnover-engineer` | `packages/core/**` + اختبارات التكامل |
| 3 (SQL + pgTAP) | `foumn-rls-guardian` | `packages/db/sql/{020,037}` · `tests/pgtap/099*` · `seed.ts` · صف سجل الجدولة |
| 5 (البيانات والمسارات) | `engineering-backend-architect` | `apps/web/src/lib/**` · `app/api/**` (ينسّق مع `engineering-identity-access-engineer` على إسقاط التقرير والتوجيه، دون الكتابة في مساره) |
| 6 (المكوّنات الخاصة) | `engineering-frontend-developer` | `apps/web/src/components/host/**` |
| 7 | `engineering-i18n-engineer` + `language-translator` | `packages/i18n/**` |
| 8 | `testing-test-automation-engineer` | `apps/web/e2e/**` |
| 9 (وصولية/أداء) | `testing-accessibility-auditor` · `testing-performance-benchmarker` | تقارير |
| 11 (مراجعة ما قبل الدمج) | `specialized-codebase-archaeologist` · `engineering-code-reviewer` | قراءة فقط |

لا وكيل يتصل بالنسخة الحيّة؛ المنسّق وحده يطبّق ويقيس بعد كل موجة (القاعدة 23) وبإذن المؤسس.
