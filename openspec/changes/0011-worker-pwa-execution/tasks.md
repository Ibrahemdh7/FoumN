# tasks — 0011 تنفيذ المهمة من جوال العامل

> ترتيب TDD: كل بند تنفيذ مسبوق ببند اختباره الفاشل. الموجات في آخر الملف تحدّد ما يُنفَّذ بالتوازي
> (القاعدة 17: وكلاء يكتبون ملفات مصدرية ⇒ worktree معزول لكلٍّ منهم، والدمج على المنسّق).
> لا `npm install` من وكيل فرعي — المنسّق وحده يثبّت (التبعية الوحيدة المقترحة: بند 4.1).

## 0. شروط مسبقة ومقاييس أولى (قبل أي تنفيذ يعتمد عليها)

- [ ] تأكيد الحالة: `openspec list` — 0003 (نافذة «وصلت» ومقارنات `NULL` في دوال الانتقال) مغلق أو
      بنوده التي تمسّنا منفَّذة؛ 0008 و0009 و0010 مدموجة. ما لم يُغلق يُنقل إلى القسم 2 (بند 2.17)
- [ ] **S1** (قراءة فقط على الحيّة): رابط S3 مسبق التوقيع على `/storage/v1/s3` — يعمل؟ يقبل CORS من أصل
      التطبيق وترويسة `Content-Type`؟ (`design.md` §13)
- [ ] **S2**: عمر `createSignedUploadUrl` الفعلي — نطلب رابطاً، نرفع بعد 11 دقيقة، ونسجّل النتيجة
- [ ] **S3**: هل يعيد `info` للكائن `size` و`contentType` بمفتاح الخدمة؟
- [ ] **S4**: هل يطبّق متصفحا الاختبار الاتجاه EXIF في `createImageBitmap`؟ (يحسم §7.3 بالقياس)
- [ ] **S5**: حجم `public/sw.js` الحالي وما يضيفه الخطّ الأردي والعربي (يضبط ميزانية 2.5MB)
- [ ] **S6**: عرض `security_invoker` بلا أعمدة سعر يعمل بدور `foumn_app` دون منحة إضافية
- [ ] تسجيل نتائج S1–S6 في جدول `design.md` §13؛ إن فرضت S1/S2 الخيار B تُعدَّل مواصفة
      `access-security` (10 دقائق ← ساعتان) عبر `/opsx:update` في نفس الـPR **قبل** التنفيذ
- [ ] مصفوفة الأجهزة للاختبار اليدوي (القسم 10): أندرويد متوسط (≤ 3GB ذاكرة) + iPhone؛ حساب عامل
      بذر + مهمة بقالب 1br + حقيبة مُسندة

## 1. اعتماد التصميم (بوابة Stitch — تسبق القسم 5 فقط)

لا شاشة تُنفَّذ قبل `spec.md` بحالة `approved` + `CHECKLIST.md` ناجحة. اليوم **لا مجلد منها فيه
`spec.md`** (`.gitkeep` فقط) وعددها **11** لا 3.

- [ ] كتابة `spec.md` (من `design/stitch/_TEMPLATE/spec.md`، حالة `draft`) لكل من:
      `my-tasks` · `task-steps/en-route` · `arrived` · `before-photos` · `checklist` · `linen` ·
      `kit` · `issue` · `after-photos` · `finish` · `upload-status`. كل ملف يحمل: جدول النص النهائي
      بالعربية والإنجليزية والأردية (نسخي) · الحالات (فارغة/تحميل/خطأ/RTL/داكن/360px) · جدول البيانات
      بمصدر كل حقل من `design.md` §5.2 · الإجراء الأساسي في الشريط السفلي · الأيقونة لكل حالة · الأسئلة المفتوحة
- [ ] `design-persona-walkthrough`: مشي الشاشات الإحدى عشرة بعيني رشيد (يقرأ الأردية؛ الإنجليزية
      بسيطة؛ يد واحدة؛ شمس)، بما فيها مسارات الخطأ: لا اتصال عند «وصلت»، رفض الكشف، لا حقيبة، ضيف موجود، لا أستطيع الدخول
- [ ] `design-inclusive-visuals-specialist`: وضوح كل أيقونة بلا نص تحت شمس مباشرة، وتباين AA فاتح وداكن
- [ ] تسليم الأيقونات (192/512/maskable-512/apple-touch 180) من `design-brand-guardian`
- [ ] تصحيح جدول الخريطة في `DESIGN.md` ليشمل `/w/uploads` شاشةً مستقلة و`/w/offline` ملك 0009 (V-8) — نتحقق فقط عند الاعتماد أنه هبط
- [ ] `design-ui-finish-gate-reviewer`: يمرّر `design/handoff/CHECKLIST.md` بنداً بنداً لكل شاشة ثم تُغيَّر
      حالتها إلى `approved`؛ أسئلتها المفتوحة إمّا فارغة أو مجابة (حرفياً)
- [ ] تغيير حالة كل شاشة إلى `implemented` **بعد** تنفيذها ومرورها بـ`design-ui-finish-gate-reviewer` ثانيةً (القسم 5)

## 2. قاعدة البيانات — pgTAP بدور `foumn_app` أولاً (`foumn-rls-guardian`)

ملفات الاختبار (تبدأ فاشلة): `packages/db/tests/pgtap/063_worker_task_views.sql` ·
`064_photo_declare_confirm.sql` · `065_pending_upload_derivation.sql` · `066_worker_ops_events.sql` ·
`067_worker_alerts_cron.sql` (الأرقام 063–067 مخصَّصة لنا في `docs/product/05-mvp-change-review.md` §2.3).

- [ ] 2.1 اختبار: `worker_my_tasks` يعرض مهام العامل لليوم/الغد بحدّ منتصف الليل **بتوقيت الرياض** (مهمة
      01:30 الرياض = 22:30 UTC لا تُحسب «اليوم»)، لا يعرض مهام زميل ولا شريك آخر، ولا يحتوي عمود سعر
      ولا بيانات مضيف (فحص قائمة الأعمدة + `has_column_privilege`)
- [ ] 2.2 اختبار: `fn_required_photo_counts` تعطي عددين مختلفين لقالبين مختلفين؛ `fn_worker_task_detail.required`
      تساويها حرفياً؛ تجاوز يحذف غرفة ينقص العدد في الدوال الثلاث (حارس القاعدة 21)
- [ ] 2.3 اختبار: `fn_declare_task_photo` idempotent بـ`(task_id, client_photo_id)`، مسار التخزين بالصيغة
      المعتمدة، يرفض غير المُسنَد والحالات المغلقة، والإدراج المباشر في `task_photos` بمسار مختلق يفشل
- [ ] 2.4 اختبار: `fn_confirm_task_photo` يضع `uploaded_at` بزمن الخادم، يرفض > 1MB وغير المُسنَد، وتكراره بلا أثر
- [ ] 2.5 اختبار: `fn_complete_task` يحسب `pending_upload` من القاعدة ولا يقبل علم العميل (التوقيع بلا
      المعامل)، يرفض النقص بـ`missing_required_photos` مع المفاتيح، ويقبل التكرار بنفس `client_op_id` دون حدث ثانٍ
- [ ] 2.6 اختبار: مسح `pending_upload` بوصول آخر صورة يغيّر `pending_upload` و`updated_at` فقط (لقطة الصف)،
      ولا يمسح مع صورة مُصرَّح بها لم تصل، ولا مع شريحة مطلوبة بلا صورة
- [ ] 2.7 اختبار: `fn_mark_en_route` يرفض مهمة ثانية لنفس العامل (`en_route`/`in_progress`) ويقبل مع
      `completed`+`pending_upload`؛ ومقارنات الهوية `is distinct from` (هوية فارغة ⇒ رفض)
- [ ] 2.8 اختبار: كتابة `checklist_results` من العامل مرفوضة قبل تغطية شرائح `before` ومقبولة بعدها
- [ ] 2.9 اختبار: الملاءات — الخصم مرة واحدة عند `completed` بمقدار `linen_sets_used` (3 ثم 1 ثم 2 ⇒ خصم 2)،
      لا خصم لـ`partner_laundry`/`none`، تنبيه المضيف عند العبور إلى ≤ 1 مرة واحدة
- [ ] 2.10 اختبار: الحقيبة (R5) — عملية `confirm_kit` تستدعي `fn_consume_task_kit` مرة واحدة (تكرار `client_op_id` أو إعادة الإنهاء لا تخصم ثانيةً)؛ لا خصم قبل تصريح شريحة `kit`؛ `kit_not_placed` يمنع الخصم ويُدرج إشعار الشريك والعمليات؛ الإنهاء بلا أي من الحدثين مرفوض؛ والمشغّل القديم `trg_turnover_tasks_kit_consumption` غير موجود (`to_regprocedure('fn_task_kit_consumption()') is null`)
- [ ] 2.11 اختبار: `fn_worker_report_issue` — حدث + صف `notifications` للمضيف (whatsapp) وللعمليات (in_app)؛
      `cannot_enter`/`guest_present` تُسلَّم **بلا صورة**؛ `guest_left_after_wait` (D-14) و`access_resolved` يُلحقان، وحدث المضيف `guest_left` يبقى متميزاً عنه
- [ ] 2.12 اختبار: الموقع — بلا موافقة ⇒ يُسقط `meta.location` ولا خطأ؛ معها ⇒ يُلحق `consent_ref`؛ بعد
      السحب ⇒ لا موقع؛ الأحداث السابقة تحتفظ بمرجعها
- [ ] 2.13 اختبار: `fn_enqueue_stale_upload_alerts` — عند 1س59 لا شيء، عند 2س01 صف واحد للشريك، استدعاء
      ثانٍ لا يضيف، مهمة مُسحت لا تُنبَّه؛ `fn_enqueue_unresolved_access_alerts` — حدود 29/31 دقيقة، لا
      تنبيه بعد `access_resolved`، ولا يتغيّر `status`
- [ ] 2.14 اختبار: تضييق `task_events_self_insert` (الأنواع الثلاثة مرفوضة مباشرة) والفهارس الفريدة
      (`client_op_id`، `pending_upload_alerted`/`access_escalated` مرة واحدة)
- [ ] 2.15 اختبار: `031_function_hardening` يعدّ الدوال الجديدة (`search_path` بـ`pg_temp`)، و`060_fn_write_scope`
      يمرّ (لا `set_config('app.fn_write')`)، و`schema/index.test.ts` يرى الأعمدة والفهارس الجديدة
- [ ] 2.16 تنفيذ `packages/db/sql/026_function_worker_execution.sql` (كل كائناته ومنحه فيه — نمط `070`؛ و`011` لا يذكر عرضاً/دالة تُعرَّف بعده) + تعديل `020` (`fn_complete_task`
      بتوقيعه الجديد، `fn_mark_en_route`) و`040` (حذف مشغّل الحقيبة القديم + مشغّل الملاءات) و`010` (التضييقات) + تسجيل الدالتين
      المجدولتين في سجل الجدولة 060 (جدول `(name, schedule, kind, target)` — ملك Guardian) + تصحيح تعليق `020:380` الكاذب
- [ ] 2.16أ اختبار فاشل ثم تنفيذ (C2): `drop function if exists fn_complete_task(uuid, boolean);` في `026` + تعديل سطر المنح في `020` إلى `fn_complete_task(uuid, text)` + تأكيد pgTAP `to_regprocedure('fn_complete_task(uuid,boolean)') is null` وأن النداء بالتوقيع القديم يفشل بـ«function does not exist»
- [ ] 2.16ب اختبار فاشل ثم تنفيذ: دوال التغطية (`fn_required_photo_counts` · `fn_task_photo_coverage` · `fn_task_upload_complete`) **`security invoker`** — اختبار: عامل غير مُسنَد يحصل على صفر/رفض لا على أعداد مهمة غيره، ومضيف المؤسسة يقرؤها لمهمته؛ وأي دالة منها اضطُرّ لجعلها `SECURITY DEFINER` تبدأ بفحص ملكية يفشل مغلقاً (`is distinct from`) ويثبته `031`
- [ ] 2.16ج اختبار فاشل ثم تنفيذ (C6): رفض الرفع ورفض كشف الكود يُسجَّلان عبر `fn_audit_system_event` (0014) بنوعي `photo_sign_denied` و`access_code_denied` — اختبار أن الصف **ينجو** من معاملة الرفض وأن لا إدراج مباشر في `audit_log` من مسارات 0011؛ تبعية: النوعان في قائمة سماح 0014
- [ ] 2.16د تسجيل أسماء قوالبنا الخمسة في سجل 0013 (D-4): `upload_stuck` · `access_unresolved` · `task_issue_reported` · `kit_not_placed` · `linen_low` — كل دالة مُدرِجة تحمل الوسم `notif-emits`؛ اختبار حارس 0013 يمرّ عليها
- [ ] 2.17 **إن لم يغلقهما 0003:** نافذة «وصلت» (رفض الوصول خارج النافذة) ومقارنات `NULL` في `fn_mark_arrived`
      و`fn_start_task` — اختبار فاشل ثم إصلاح (يتبع نمط ⟨rev-05⟩)
- [ ] 2.18 مخطط Drizzle: `task_photos.client_photo_id/slot_key/size_bytes` + فريد، فهارس `task_events`،
      `workers.location_consent_at`، `properties.address_text/map_url`؛ ثم `npm run generate --workspace=@foumn/db`
      وتطبيق/تكويت الهجرة المولَّدة، ثم `npm run supabase:migrations --workspace=@foumn/db`
- [ ] 2.19 بذر: دالة تبذر قوالب التحقق للأنواع الأربعة (§5.3) + عامل ومهمة ومسند وحقيبة؛ تحديث `seed.ts`
      و`020_illegal_transitions` لأي نداء بتوقيع `fn_complete_task` القديم
- [ ] 2.20 التحقق: `npm run test:rls --workspace=@foumn/db` أخضر (المتوقع: الملفات الخمسة الجديدة + الخمسة عشر
      القائمة؛ يُدوَّن العدد الفعلي هنا عند التنفيذ)؛ **تطبيق على الحيّة بعد الموجة** (القاعدة 23) ثم
      `npm run provision:verify` — أمر كتابة على الحيّة ⇒ «اسأل أولاً»، يُنفَّذ من المنسّق
- [ ] 2.21 **تبعية 0018:** `fn_consume_task_kit(uuid, text)` (الدفتر والقيود — 083) يجب أن تكون مدموجة قبل تفعيل عملية `confirm_kit`؛ قبل ذلك تبقى العملية خلف فحص `to_regprocedure` ويُغلق هذا البند بعد دمج 0018

## 3. مسارات API والتخزين (`engineering-api-platform-engineer` + `foumn-rls-guardian`)

- [ ] 3.1 اختبار: `packages/core/src/worker/photo-limits.ts` و`op-types.ts` (ثوابت وأنواع)؛ واختبار يقرأ
      `026_*.sql` ويقارن حروف أنواع الأحداث بـ`op-types.ts`
- [ ] 3.2 اختبار `sign`: عامل مُسنَد + صورة مُصرَّحة ⇒ رابط؛ مهمة زميل ⇒ 404؛ `verified`/`billed`/`disputed`/
      `cancelled` ⇒ 409 `task_closed`؛ صورة مُستلَمة ⇒ 409 `already_received`؛ الجهاز يرسل `phase`/مسارًا ⇒ يُتجاهل؛
      الرفض يُسجَّل عبر `fn_audit_system_event` (`photo_sign_denied`) فينجو من الرفض؛ `Cache-Control: no-store`
- [ ] 3.3 اختبار `confirm`: الكائن غير موجود ⇒ 409 `object_missing`؛ > 1MB أو غير JPEG ⇒ مرفوض؛ مكرر ⇒ `ok`
      بلا تغيير؛ عامل آخر ⇒ 404
- [ ] 3.4 اختبار `ops`: مخطط `zod` المشترك؛ `arrive` يعيد الكود بـ`no-store` ولا يظهر في أي سجل؛ تكرار
      `clientOpId` ⇒ `applied:false`؛ تصنيف `retryable` لكل رمز؛ 401 ⇒ لا `rejected`
- [ ] 3.4أ اختبار: `decryptAccessCode()` يفكّ نصاً مشفَّراً بمفتاح التطبيق ويفشل مغلقاً دون مفتاح؛ `arrive` يرفض بنوع `access_code_denied` يُسجَّل عبر `fn_audit_system_event`؛ والكود لا يظهر في استجابة غير `arrive` ولا في سجل
- [ ] 3.4ب اختبار: `signReadUrl(path)` عمره ≤ 5 دقائق (من `photo-limits.ts`)، يرفض مساراً خارج `tasks/`، ولا يُصدر لعامل — ثم تنفيذه في `apps/web/src/lib/storage/sign-read-url.ts` (0010/0015/0016 يستهلكونه)
- [ ] 3.5 اختبار: الـmiddleware يستثني `/w/offline` ولا يستثني غيره من `/w/*`
- [ ] 3.6 تنفيذ `photo-limits.ts` و`op-types.ts` و`op-schema.ts` ثم المسارات الثلاثة (`api/uploads/sign`،
      `api/uploads/confirm`، `api/worker/ops`) + `GET api/worker/tasks[/id]`، وحذف `worker-actions.ts` وجزء
      العامل من `dev-data.ts`
- [ ] 3.7 حسب S1/S2: (أ) موقّع SigV4 يدوي بـ`node:crypto` مختبَر على متجهات AWS المنشورة، أو (ب) بقاء
      `createSignedUploadUrl` مع تعديل المواصفة؛ وسجل قراءة 5 دقائق عبر `createSignedUrl`
- [ ] 3.8 `packages/db/scripts/provision-storage.mjs` (دلو `task-photos` خاص، 1MB، `image/jpeg`، لا سياسات
      على `storage.objects`) idempotent + اختبار وحدة لقراءته الثوابت من `photo-limits.ts`
- [ ] 3.9 توسيع `provision:verify`: قراءة مجهولة لمسار صورة موجود، وإدراج قائمة، ورابط `public` — كلها
      غير 2xx (يفشل النشر وإلا)؛ تجربة طفرة: جعل الدلو عاماً مؤقتاً على نسخة محلية فيجب أن يفشل الفحص
- [ ] 3.10 تحقق: `npm run test --workspace=@foumn/web` و`@foumn/core` خضراء

## 4. محرك العميل (`engineering-mobile-app-builder`، worktree معزول)

- [ ] 4.1 **اسأل أولاً:** `fake-indexeddb` كـdevDependency لاختبارات الطابور (لا IndexedDB في Node). البديل:
      اختبارات المتصفح عبر Playwright وحدها (أبطأ). يثبّتها المنسّق إن وُوفق
- [ ] 4.2 اختبار: `packages/core/src/worker/steps.ts` (دالة نقية) — أبعد خطوة مسموحة، تخطّي الخطوات غير
      المنطبقة (`linen_mode=none`، بلا حقيبة)، رابط يطلب خطوة أبعد يُعاد توجيهه
- [ ] 4.3 اختبار: ترقية قاعدة v1 ← v2 دون فقد `photos`؛ وتصفية كل قراءة بـ`workerId`
- [ ] 4.4 اختبار: الطابور — ترتيب `seq` الصارم في مسار S، استقلال مسار D، تبعية `complete` لأوامر D السابقة،
      تصنيف الأخطاء (شبكة/5xx/429/401/409)، التراجع الأسي بتذبذب (ساعة وهمية)، الاستئناف بعد إعادة التحميل،
      قفل Web Locks بين نافذتين، **الإنهاء يصل قبل أي صورة** (ترتيب الطلبات)
- [ ] 4.5 اختبار: ضغط الصور — محلل رأس JPEG (أبعاد، اتجاه EXIF 6) بوحدات نقية؛ وفي Chromium: صورة 12MP
      بـGPS ⇒ ≤ 1280px و≤ 600KB وبلا EXIF؛ سلّم الجودة والتصغير حتى الأرضية؛ `too_complex`؛ تسلسل مهمة
      ضغط واحدة؛ اختبار الميزة للاتجاه بصورة 1×2 المضمّنة
- [ ] 4.6 اختبار: التخزين — `QuotaExceededError` يُبقي الصورة في الذاكرة ويعرض الحالة، تحذير 50MB، لا تُحتسب
      صورة قبل `tx.oncomplete`، إعادة عدّ الصور من المخزن عند فتح الشاشة بعد قتل الصفحة
- [ ] 4.7 اختبار: الجلسات — الحالة تُكتب عند كل تغيير، تبديل اللغة لا يفقد شيئاً، الخروج يمسح `snapshots`/
      `sessions` ويُبقي غير المرسل مخفياً عن عامل آخر
- [ ] 4.8 اختبار: عدم وجود ثوابت عددية للصور المطلوبة في `apps/web/src/**` (مسح الشيفرة — حارس §5.4)
- [ ] 4.9 تنفيذ تحت `apps/web/src/lib/worker/`: `db.ts` · `session-store.ts` · `op-queue.ts` ·
      `photo-pipeline.ts` · `compress.ts` · `jpeg-header.ts` · `runner.ts` · `connectivity.ts` ·
      `signout.ts`؛ وhooks `useTaskSession` و`useQueueStatus` (يستبدل `use-upload-queue.ts` و`upload-queue.ts`)
- [ ] 4.10 تحقق: `npm run test --workspace=@foumn/web` أخضر (+ مشروع Chromium للاختبارات التي تحتاج canvas)

## 5. الشاشات (بعد `approved` لكل شاشة؛ `foumn-stitch-implementer` ثم `foumn-worker-ux-agent`)

لكل بند: اختبار مكوّن فاشل (نص بثلاث لغات، 48px، حالات الفراغ/الخطأ، لا فئة فيزيائية) ثم التنفيذ.

- [ ] 5.1 `packages/ui` (V-6 — **غير مشروط**): اختبار فاشل ثم props/`label` مترجمة لـ`StatusBadge` و`ProgressBar` و`WorkerCard` و`CountdownTimer` و`IssueButton` و`ChecklistItem` و`PhotoGrid` و`LangSwitch` (الافتراضي العربي يبقى لعدم كسر المستدعين، ونقل كل عربي مضمَّن فيها إلى `@foumn/i18n`)، و`LangSwitch` بـ48px بلا استثناء (اختبار قياس)
- [ ] 5.1أ استعمال `BottomBar` و`Dialog variant="drawer"` من 0009 للشريط السفلي ولورقتي المساعدة والإعدادات (لا مكوّن موازٍ؛ يعتمد على دمج 0009)
- [ ] 5.1ب `data-testid` (اختبار فاشل ثم تنفيذ) بأسماء 0019 §2.7: `upload-queue-count` · `photo-tile` مع `data-state` ∈ queued|uploading|uploaded · `task-pending-upload` · مدخل ملف لكل مرحلة صور؛ ولكل من الخطوات التسع `worker-step-<step>` ولحالة الرفع `worker-upload-status`
- [ ] 5.2 سجل الأيقونات `components/worker/icons.ts` + اختبار: كل حالة/خطوة لها أيقونة ونص بالثلاث لغات
- [ ] 5.3 `my-tasks` (`/w`): مجموعتا اليوم/غداً، المهمة الجارية أولاً، شارة «بانتظار الرفع»، حالة فارغة مرسومة،
      ورقة الإعدادات (اللغة، الموقع، الخروج مع التحذير)، بطاقة التثبيت، وقراءة اللقطة دون اتصال بعلامة «آخر تحديث»
- [ ] 5.4 `en-route`: العنوان + زر الخرائط (يُخفى إن غابا)، زر مفتوح من `enRouteOpensAt` ويُظهر وقت الفتح قبله
- [ ] 5.5 `arrived`: فعل واحد يحتاج اتصالاً، الكود بأرقام كبيرة `dir="ltr"` ولا يُكتب في أي تخزين، رفض
      بسبب محدد + «حاول مجدداً» + «لا أستطيع الدخول» + «اتصل بالعمليات»
- [ ] 5.6 `before-photos`: شرائح مطلوبة من الحمولة، التقاط مباشر، إعادة التقاط، «متابعة» ترسل `start`
- [ ] 5.7 `checklist`: غرفة بغرفة بالمفاتيح المترجمة، بند بصورة يفتح الكاميرا، بند عربي فقط بأيقونة عامة
- [ ] 5.8 `linen`: خطوة حسب `linen_mode` (عدّاد واحد/اثنان/لا شيء) بأيقونتي `Plus`/`Minus` 48px
- [ ] 5.9 `kit`: صورة الحقيبة ثم تأكيد (`confirm_kit`) (الكهرماني حصراً) أو «لا حقيبة» بلمسة
- [ ] 5.10 `issue`: نقطة فحص «لا مشكلة»/اختيار، ورقة المساعدة الدائمة في رأس كل خطوة (حياة) داخل `Dialog` drawer، مسودة مشكلة بلا صورة
      تُذكَّر، «لا أستطيع الدخول» بلمسة من أي خطوة، شاشة الانتظار («الضيف غادر» / «دخلت»)
- [ ] 5.11 `after-photos` و`finish`: «إنهاء» لا يُحجب بالشبكة، شاشة الإنهاء بشريط الرفع و«عودة إلى مهامي» دائمة
      التفعيل، تلميح iOS بأيقونة وعبارة قصيرة
- [ ] 5.12 `upload-status` (`/w/uploads`): كل المهام، عدد/شريط، سبب الفشل + «حاول مجدداً»/«اتصل بالشركة»، «ارفع الآن»،
      بطاقة «لم نجد N صورة»
- [ ] 5.13 الصدفة `w/offline` ومكوّنات الاستئناف من `sessions`/`snapshots`
- [ ] 5.14 أنهِ كل شاشة بـ`design-ui-finish-gate-reviewer` ثم غيّر حالتها إلى `implemented`
- [ ] 5.15 مسح الفئات الفيزيائية و`hex` خاماً: `npm run lint` أخضر؛ وفحص 360px يدوي لشريط الإجراء السفلي

## 6. PWA وSerwist

- [ ] 6.1 اختبار (سكربت CI): ميزانية الـprecache ≤ 2.5MB؛ `app/sw.ts` خالٍ من `BackgroundSync`/`sync`؛ المانيفست
      صالح وكل أيقوناته موجودة؛ `/w/offline` للغات الثلاث في قائمة الـprecache (مشتقة من `routing.locales`)
- [ ] 6.2 اختبار Playwright: بعد زيارة واحدة، الوضع دون اتصال + فتح `/w` ⇒ صدفة تعرض القائمة/المهمة الجارية بالخطوط الثلاثة
      (`document.fonts.check`)؛ نشر نسخة جديدة أثناء مهمة `in_progress` لا يبدّل الخدمة حتى العودة إلى «مهامي»
- [ ] 6.3 تنفيذ: أيقونات في `public/icons/`، `id` ثابت في المانيفست، `apple-touch-icon` في `metadata`، `sw.ts` (NetworkOnly لـ`/api/` وأصل
      التخزين، `fallbacks` إلى `/w/offline`، `skipWaiting:false`، معالج `SKIP_WAITING`)، `next.config.ts`
      (`additionalPrecacheEntries`)، استثناء الـmiddleware، بطاقة التثبيت
- [ ] 6.4 تحقق: `npm run build --workspace=@foumn/web` و`lighthouse_audit` (قابلية التثبيت PWA) على نسخة محلية

## 7. اللغات (`engineering-i18n-engineer` + `language-translator`)

- [ ] 7.1 اختبار في `packages/i18n/src/messages.test.ts`: فئات الجمع الصحيحة لكل لغة (ar: zero/one/two/few/many/other؛ en وur:
      one/other)، خلوّ الأردية من `Nastaliq` و`TBD`، ومفاتيح `worker.*` المتكافئة (القائم يبقى)
- [ ] 7.2 كتالوجات `worker.*` الكاملة بالثلاث لغات (§10) + `worker.checklist.items.<key>` لكل مفتاح قالب
- [ ] 7.3 مراجعة أردية بشرية: تصحيح «مدات» وصيغ الجمع الحالية، وقراءة رشيد الافتراضية للعبارات القصيرة
- [ ] 7.4 اختبار Playwright: عنصر `[lang="ur"]` خطه المحسوب Noto Naskh Arabic وارتفاع سطره 1.9 (قيمة 0009)

## 8. Playwright للجوال والشبكة المتقطعة (`testing-test-automation-engineer`)

ملف `apps/web/e2e/worker-flow.spec.ts` على مشروع `mobile-chrome-worker` (Pixel 7) ومشروع إضافي 360×740؛
الشبكة بـ`Network.emulateNetworkConditions` (Slow 3G) و`context.setOffline`. يحتاج قاعدة مبذورة (`npm run db:up && npm run db:seed`)؛
تشغيله في CI يرتبط بـ0019، أما هنا فيُشغَّل محلياً ومخرجه يُلصق في الـPR.

- [ ] 8.1 المسار السعيد بالخطوات التسع على اتصال جيد، وانتهاء المهمة `completed` و`pending_upload=false` بعد الرفع
- [ ] 8.2 انقطاع عند الصورة 11 من 20: الصور ترفع عند العودة، **وأمر الإنهاء يسبق أول PUT** (فحص ترتيب الطلبات)
- [ ] 8.3 الإنهاء دون اتصال ثم عودة الاتصال؛ `sign` مُجهَض (`route.abort`) ولا يحبس «إنهاء»
- [ ] 8.4 قتل الصفحة وإعادة فتحها عند منتصف القائمة: نفس الخطوة ونفس التأشيرات؛ ثم إعادة تحميل أثناء فتح الكاميرا
- [ ] 8.5 تبديل اللغة (ar→ur→en) منتصف القائمة بلا فقد؛ نص الأردية بالنسخي
- [ ] 8.6 «لا أستطيع الدخول» بلمسة من كل خطوة من التسع؛ تصعيد الثلاثين دقيقة بإزاحة أحداث البذر زمنياً
- [ ] 8.7 عند 360px: كل عنصر ≥ 48×48 (قياس `boundingBox` برمجياً)، الشريط السفلي لا يتراكب، لقطة فاتح وداكن
- [ ] 8.8 عامل ثانٍ يحاول `sign` لمهمة الأول ⇒ 404؛ رابط منتهٍ ⇒ طلب جديد تلقائي
- [ ] 8.9 المسار الدخاني: ملف `golden-path.spec.ts` يبقى `skip` (يملكه 0019) لكن خطوة العامل فيه تُوصَّل بهذا الملف

## 9. مراجعات RTL واللغات والوصولية

- [ ] 9.1 `testing-accessibility-auditor`: TalkBack بالعربية على أندرويد وVoiceOver على iPhone لتدفق كامل؛ ترتيب
      التركيز يمين←يسار؛ تباين AA فاتح/داكن؛ `prefers-reduced-motion`
- [ ] 9.2 مراجعة بصرية RTL + en + ur عند 360px لكل خطوة (11 لقطة × 3 لغات) تُلحق بـ`spec.md` الشاشة
- [ ] 9.3 `data-privacy-officer` / `engineering-privacy-engineer`: لا بيانات ضيف في أي حمولة أو حدث؛ تجريد EXIF؛
      الموقع بموافقة؛ مسار التخزين بلا معرّفات شخصية؛ عدم تخزين الكود

## 10. الاختبار اليدوي — على جوال متوسط بشبكة 3G وانقطاع فعلي (تعريف الجاهز)

يُنفَّذ بمهمة 1br بحقيبة، وتُدوَّن الملاحظات في وصف الـPR (والمفاجآت في `LESSONS.md`).

- [ ] 10.1 تثبيت PWA على أندرويد وiPhone؛ فتحه من الأيقونة
- [ ] 10.2 «في الطريق» ثم «وصلت» بلا اتصال (رفض بسبب واضح) ثم باتصال (الكود يظهر؛ يُغلق التطبيق ويُفتح فلا يظهر)
- [ ] 10.3 20 صورة بـSlow 3G مع **وضع الطيران** عند الصورة 11 ثم عودة الاتصال؛ تُقاس مدة الضغط لكل صورة (الهدف ≤ 1.5 ث)
- [ ] 10.4 «إنهاء» بلا اتصال؛ المضيف التجريبي يستلم الإكمال قبل الصور عند العودة
- [ ] 10.5 قتل التطبيق قسراً أثناء الرفع وإعادة فتحه؛ على iPhone تبديل التطبيق أثناء الرفع ثم العودة
- [ ] 10.6 ملء التخزين تقريباً (ملفات كبيرة) ورؤية التحذير؛ «لا حقيبة»؛ «الضيف موجود» ثم «الضيف غادر»
- [ ] 10.7 جلسة بالأردية فقط مع قارئ أردية حقيقي (ترتّبها إدارة المشروع) — قياس: هل أنهى المهمة دون سؤال؟
- [ ] 10.8 شمس مباشرة: قراءة الأيقونات والتباين خارج المبنى

## 11. التحقق والإغلاق

- [ ] 11.1 `npm run typecheck` · `npm run lint` · `npm run test` · `npm run test:rls --workspace=@foumn/db` ·
      `npm run test:e2e --workspace=@foumn/web` (القسم 8) · `npm run build` — **كلها خضراء، ويُنقل المخرج حرفياً إلى الـPR**
- [ ] 11.2 `npm run provision:verify` على الحيّة بعد تطبيق 023 (قراءة فقط) — يتضمن فحص الخصوصية المجهولة للدلو
- [ ] 11.3 `openspec validate 0011-worker-pwa-execution --strict` و`openspec validate --all --strict`
- [ ] 11.4 `PROGRESS.md`: تأشير بنود M2 الثلاثة الأولى (تطبيق العامل PWA بالخطوات والكشف والصور · قائمة التحقق
      والملاءات والحقيبة والمشاكل · «بانتظار الرفع» وطابور المقدمة) وسطر في «سجل التحديثات»
- [ ] 11.5 `LESSONS.md`: مُدخل وسطر في «القواعد المستخلصة» لكل ما فاجأ — مرشَّحات: علم `pending_upload` من العميل ولا مسح؛
      عمر رابط الرفع في Supabase (إن ثبت S2)؛ تعليق `020:380` الكاذب عن الملاءات؛ Server Actions لا تصلح لأوامر مؤجَّلة؛
      الخدمة تبدّل أثناء المهمة
- [ ] 11.6 تأكيد أن حالة كل `spec.md` تحت `design/stitch/worker/` هي `implemented`
- [ ] 11.7 مراجعة شاملة للفرع كله بـ`specialized-codebase-archaeologist` (القاعدة 22) — تُعطى قائمة الملفات المتغيّرة
      وتنبيه أن ما عداها قد يكون عمل وكيل شقيق (0008/0009/0010/0012). مكلَّفة صراحةً بالأصناف الثلاثة: خارج النطاق ·
      أدوات التحقق نفسها · الحالة المشتركة (`task_events`، `notifications`، `060`)
- [ ] 11.8 `security-ai-generated-code-auditor` على المسارات الثلاثة وSQL الجديد؛ `engineering-code-reviewer` على الـPR
- [ ] 11.9 أرشفة: `/opsx:archive` (طيّ المواصفات؛ كتلة `MODIFIED` تتحقق من عنوان الأساس) وإبلاغ 0016 بدالة التغطية

## توجيه الوكلاء

| القسم | الوكيل |
|---|---|
| 0 (المقاييس) | `engineering-api-platform-engineer` (S1–S3) · `engineering-mobile-app-builder` (S4–S5) · `foumn-rls-guardian` (S6) |
| 1 (التصميم) | `design-persona-walkthrough` ← `design-inclusive-visuals-specialist` ← `design-ui-finish-gate-reviewer`؛ كتابة المسودات `foumn-worker-ux-agent` |
| 2 (القاعدة) | `foumn-rls-guardian` (يرفض أي سياسة/دالة بلا pgTAP بدور `foumn_app`) + `engineering-database-reliability-engineer` (تطبيق الحيّة) |
| 3 (المسارات والتخزين) | `engineering-api-platform-engineer` + `foumn-rls-guardian` (عقود RPC) |
| 4 (محرك العميل) | `engineering-mobile-app-builder` |
| 5 (الشاشات) | `foumn-stitch-implementer` (ينفّذ من `spec.md`) ثم `foumn-worker-ux-agent` (أحكام 48px والأيقونة بلا نص ولا حبس) |
| 6 (PWA) | `engineering-mobile-app-builder` · الأيقونات `design-brand-guardian` |
| 7 (اللغات) | `engineering-i18n-engineer` (البنية) · `language-translator` + `foumn-worker-ux-agent` (جودة المحتوى الأردي) |
| 8 (Playwright) | `testing-test-automation-engineer` |
| 9 (المراجعات) | `testing-accessibility-auditor` · `data-privacy-officer` |
| 10 (اليدوي) | المؤسس/إدارة المشروع (`project-management-project-shepherd`) مع `foumn-worker-ux-agent` |
| 11 (الإغلاق) | المنسّق · `specialized-codebase-archaeologist` · `security-ai-generated-code-auditor` · `engineering-code-reviewer` |

## موجات التنفيذ (worktree لكلٍّ منها — القاعدة 17)

العقد قبل التوازي: يكتب المنسّق أولاً `packages/core/src/worker/{photo-limits,op-types,steps}.ts` و`op-schema.ts`
وشكل حمولة `fn_worker_task_detail` (نوع TypeScript + مثال JSON) — فتكتب الموجات اللاحقة على عقد واحد.

| الموجة | بالتوازي | تعتمد على |
|---|---|---|
| A | (1) القسم 1 التصميم ∥ (2) القسم 2 القاعدة ∥ (3) القسم 4 محرك العميل ∥ (4) القسم 7 الكتالوجات | العقد فقط |
| B | القسم 3 المسارات (بعد 2) ∥ القسم 5 الشاشات (بعد 1 و4 و7) ∥ القسم 6 PWA (بعد أيقونات 1) | A |
| C | القسم 8 Playwright ∥ القسم 9 المراجعات | B |
| D | القسم 10 اليدوي ثم 11 الإغلاق | C |

بعد كل موجة: تطبيق على الحيّة وقياس (القاعدة 23) — بإذن صريح، من المنسّق وحده.
