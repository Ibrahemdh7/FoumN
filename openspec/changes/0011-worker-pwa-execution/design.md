# design — 0011 تنفيذ المهمة من جوال العامل

هنا تعيش آلية التنفيذ: أسماء الجداول والدوال والأعمدة والمكتبات والأرقام — وكلها ممنوعة في
`spec.md` بحكم صيغة OpenSpec. المواصفات تصف **ماذا يُلاحَظ**؛ هذا الملف يصف **كيف**،
وما رُفض ولماذا، وأين نسخة الحقيقة الثانية ومن يحرسها (القاعدة 21).

> **القيد الذي يحكم كل قرار هنا:** رشيد، جوال متوسط، شمس مباشرة، يد واحدة، شبكة 3G تنقطع
> داخل المبنى، وقد لا يقرأ العربية بطلاقة. إن تعارض «أنيق» مع «لا يحبس العامل» فالثاني يفوز.

## 0. الحالة القائمة — ما وجدناه بالقراءة (يحدّد ما يُستبدل وما يُبنى عليه)

| الموضع | الحالة اليوم | القرار |
|---|---|---|
| `apps/web/src/lib/dev-data.ts` (`getWorkerTasks`, `getWorkerTask`, `DevWorkerTaskDetail`) | شقة واحدة ثابتة | يُحذف جزء العامل منه؛ بقية الأدوار تبقى حتى تغييراتها |
| `apps/web/src/lib/actions/worker-actions.ts` | خمسة إجراءات كلها `return { ok: true }`، و`markArrived` تعيد `"----"` | يُستبدل بنقطة عمليات JSON ثابتة (§4) — **ليس** Server Actions |
| `app/api/uploads/sign/route.ts` | مفتاح خدمة، لا تحقق إسناد، المسار من `phase`/`room` يرسلها الجهاز | يُعاد بناؤه (§6) |
| `src/lib/upload-queue.ts` | IndexedDB `foumn-upload-queue` v1، متجر `photos`، ضغط 1280px/300KB، معرّف `taskId:phase:room:uuid` | يُرقَّى إلى v2 دون هدم (§3) |
| `src/hooks/use-upload-queue.ts` | مقدمة فقط، بلا `setInterval`، بلا قفل بين النوافذ | يُوسَّع (§3) |
| `app/sw.ts` | `skipWaiting: true`، `NetworkOnly` لـ`/api/`، `defaultCache` | يُعاد (§9) |
| `public/manifest.webmanifest` | يشير إلى `/icons/icon-{192,512,maskable-512}.png` — **المجلد غير موجود** | الأيقونات تُنتج (§9) |
| `020`: `fn_complete_task(uuid, boolean)` | `pending_upload` تُؤخذ **من العميل** ولا شيء يمسحها | تُستبدل بحساب القاعدة (§5.5)، ويُحذف التوقيع القديم صراحةً |
| `020:380` | تعليق يقول إن «خصم الملاءات» يتم في `040` | غير صحيح (`grep linen` في `040` صفر) — يُصحَّح ويُبنى فعلاً (§5.6) |
| `040: fn_task_kit_consumption` + مشغّله | يخصم الحقيبة عند `completed` بلا شرط الصورة ولا مسار «لا حقيبة» | يُحذف المشغّل؛ تحلّ محلّه عملية `confirm_kit` التي تستدعي `fn_consume_task_kit` (دفترها ملك 0018) (§5.6) |
| `010`: `task_events_self_insert` | يسمح للعامل بإدراج `issue_reported` و`photo_uploaded` و`checklist_item_done` مباشرة | تُضيَّق (§5.7) |
| `checklist_templates` | جدول بلا بذر؛ لا دالة تدمج القالب مع `properties.checklist_overrides` | تُبنى (§5.3) |
| `properties` | بلا عنوان نصي ولا رابط خرائط | عمودان قابلان للإلغاء (§5.1) |
| `packages/ui` | `LangSwitch` أزراره `min-h-8` (32px)؛ تسميات عربية مضمَّنة في `IssueButton` و`ChecklistItem` و`PhotoGrid` **و`StatusBadge` و`WorkerCard` و`CountdownTimer`** | تُصلَّح بلا شرط (V-6، §11) |
| `packages/i18n/messages/ur.json` | `morePhotosNeeded` بلا ICU plural؛ «مدات» في `checklist.allDone` | تُراجع (§10) |

## 1. الصورة الكبرى

```
جوال العامل (PWA)                                               الخادم                       القاعدة / التخزين
┌───────────────────────────────────────────┐
│ الشاشات (RSC + عميل)  ──يقرأ──► مخزن محلي │
│   w · w/[taskId]?s= · w/uploads · w/offline│  GET /api/worker/tasks[/id] ─► withRole(worker) ─► worker_my_tasks (عرض)
│                      │                    │                                                   fn_worker_task_detail()
│         ┌────────────▼──────────────┐     │
│         │ IndexedDB  foumn-worker v2│     │  POST /api/worker/ops        ─► withRole(worker) ─► fn_mark_en_route · fn_mark_arrived+
│         │ sessions · snapshots ·    │ ◄───┼────────── مسار الحالة (S) ───────────────────────►   fn_reveal_access_code · fn_start_task ·
│         │ ops(S,D) · photos · meta  │     │                                                     fn_worker_* · fn_complete_task
│         └────────────┬──────────────┘     │
│   محرك الإرسال (مقدمة فقط، قفل Web Locks) │  POST /api/uploads/sign      ─► تحقق إسناد+حالة ─► رابط موقّع ──┐
│   مسار D: declare ──► sign ──► PUT ──► confirm  ◄──────────────────────────────────────────────────────────┤
│                                           │  POST /api/uploads/confirm   ─► HEAD في التخزين ─► fn_confirm_task_photo ─► trigger يمسح pending_upload
│   PUT مباشر إلى Supabase Storage (رابط)   │                                                                   دلو task-photos (خاص)
└───────────────────────────────────────────┘
        Serwist: صدفة غير متصلة + أصول ثابتة فقط. لا HTML شخصي في أي كاش. لا رفع عبر الخدمة.
```

## 2. الخطوات التسع وآلة الحالة المحلية

الخطوات (مفاتيح ثابتة، موجودة في `WorkerStep` اليوم): `en_route` · `arrived` · `before_photos` ·
`checklist` · `linen` · `kit` · `issue` · `after_photos` · `finish`. `linen` تُحذف حين
`linen_mode = none`، و`kit` حين لا `kit_id` أو سُجّلت `kit_not_placed`. مؤشر التقدم
يعدّ المنطبق فقط.

**أين تعيش الحالة.** اليوم كلها `useState` داخل `WorkerTaskFlow` (418 سطراً) فتضيع عند إعادة
تركيب المكوّن — وتبديل اللغة (`router.replace(pathname, { locale })`) يعيد التركيب، وكذلك قتل
أندرويد للصفحة أثناء فتح الكاميرا. لذلك الحالة تُنقل إلى متجر `sessions` في IndexedDB، مفتاحه
`taskId`، ويُكتب عند **كل** تغيير (لا عند الخروج): `{ step, ticks, linenOut, linenReturned,
kitState, issueDraft, waitingForGuest, lastTouched }`. المكوّن يقرأها عبر hook
`useTaskSession(taskId)` ويعرض هيكلاً عظمياً (≤ 100ms عادةً) حتى تُحمَّل.

**الخطوة في الرابط.** `?s=<step>` تُدفع بـ`history.pushState` فيرجع زر الرجوع خطوة لا يخرج من
المهمة؛ من الخطوة الأولى يخرج إلى `/w`. الخطوة **الحقيقية** هي ما في `sessions`؛ الرابط تلميح
فقط. حارس الترتيب (متطلب «الخطوات بترتيب ثابت») دالة نقية في `packages/core/src/worker/steps.ts`
تأخذ حالة الجلسة وتعيد أبعد خطوة مسموحة؛ إن طلب الرابط أبعد منها يُعاد توجيهه إليها.

**الكاميرا.** `<input type="file" accept="image/*" capture="environment">` كما في ADR 0003 —
لا `getUserMedia`. على أندرويد قد يعرض المتصفح مُنتقياً يتيح المعرض؛ نسجّل
`file.lastModified` في `meta` الصورة (استشاري، لا رفض: ساعة جوال خاطئة لا تحبس العامل) ويراه
المراجع في لوحة العمليات لاحقاً.

## 3. المخزن المحلي وطابور الرفع

### 3.1 المخطط (IndexedDB، قاعدة `foumn-worker`، الإصدار 2)

القاعدة الحالية `foumn-upload-queue` v1 فيها متجر `photos`. نُبقي **الاسم** ونرفع الإصدار إلى 2
بـ`onupgradeneeded` **إضافي** (لا يلمس `photos`)؛ سجلات v1 تُكمَّل بحقل `clientPhotoId` جديد.
(لا بيانات إنتاج لـv1، لكن الاختبار يبني قاعدة v1 ويرقّيها — لا نثق بذاكرة).

| المتجر | المفتاح | المحتوى |
|---|---|---|
| `photos` | `id` (= `clientPhotoId`، UUID صرف) | `taskId, slotKey, phase, room, blob?, thumb, contentType, sizeBytes, takenAt, status, attempts, lastError, workerId, meta` |
| `ops` | `id` (= `clientOpId`) | `taskId, lane ('S'|'D'), seq, type, payload, status, attempts, nextAttemptAt, lastError, workerId` |
| `sessions` | `taskId` | حالة الخطوات (§2) |
| `snapshots` | `key` (`'list'` أو `taskId`) | `payload, fetchedAt, workerId` |
| `meta` | `key` | `persisted, lastWorkerId, installPromptShown, locationAsked, uiLang…` |

كل سجل يحمل `workerId`؛ كل قراءة تُصفّى به (لجوال مشترك — متطلب الخروج).

حالات الصورة: `captured → stored → declared → signing → uploading → confirming → done | error`.
عند `done` يُحذف `blob` ويبقى `thumb` (≤ 15KB، 160px) لعرض الشبكة محلياً — **لا نصدر روابط
قراءة للعامل أبداً** (يقلّل سطح الهجوم، ويتسق مع «الأدلة تتجاوز وصول العامل» في 0003).

### 3.2 المسارات (Lanes) والترتيب

- **مسار S (الحالة):** `en_route`، `start`، `ticks`، `linen`، `confirm_kit`، `kit_not_placed`، `issue`،
  `guest_left` (حدثه `guest_left_after_wait`)، `access_ok`، `complete`. **ترتيب صارم لكل مهمة** (`seq` متزايد)؛ لا يُرسَل أمر
  قبل نجاح سابقه. `arrive` ليس في الطابور أصلاً (§4).
- **مسار D (التصريح):** `declare_photo` و`discard_photo`. مستقل عن S، idempotent، فلا يعطّله
  أمر مرفوض في S. و`complete` يحمل تبعية: لا يُرسَل قبل أن تكتمل كل أوامر D التي سبقته (`seq`).
- **الصور** لا تدخل `ops`؛ خط أنابيبها يسحب الصور التي نجح `declare` لها فقط.

الأولوية بعد انتهاء S: الصور بترتيب **issue ثم before ثم after ثم kit ثم linen** ثم الأقدم،
بتوازٍ 2 على الشبكة الجيدة و1 حين `effectiveType ∈ {slow-2g, 2g, 3g}` أو `saveData`.
أي أن **الإنهاء يصل قبل أي صورة** (متطلب «يصل الإنهاء قبل الصور»؛ بذلك يُبلَّغ المضيف
فوراً).

### 3.3 إعادة المحاولة وتصنيف الأخطاء

| الاستجابة | المعاملة |
|---|---|
| خطأ شبكة/مهلة (45s للـPUT، 15s لغيره)/5xx | يبقى `pending`، تراجع أسي 2s→60s بتذبذب ±25%، يُصفَّر عند `online` أو `visible` أو ضغط «حاول مجدداً» |
| 429 | يحترم `Retry-After` |
| 401 | **يُوقف الطابور كله** ولا يرفض شيئاً؛ شاشة «سجّل دخولك مجدداً» بأيقونة، وكل البيانات باقية (انتهاء الجلسة بلا شبكة سيناريو حقيقي) |
| 409/422 منطقي (`illegal_transition`, `another_task_active`, `task_closed`, `missing_required_photos`) | `rejected` نهائي لذلك الأمر؛ بطاقة «تحتاج مساعدة» بالسبب والإجراء (اتصل بالشركة)؛ لا يعطّل بقية المهام |
| 404 للمهمة | كـ`rejected`، وبطاقة «المهمة لم تعد لك» |

**لا حدّ أقصى لمحاولات أخطاء الشبكة** (لا نتخلى عن صورة لأن الشبكة سيئة)، لكن الصورة التي فشلت
5 مرات متتالية تُرفع واجهتها إلى حالة «الاتصال ضعيف» بإجراءين (متطلب «الرفع المتعثر»).

### 3.4 الشغل في المقدمة فقط، وقفل بين النوافذ

القاعدة 8: لا Background Sync ولا Periodic Sync ولا Background Fetch. المشغّلات: تركيب
التطبيق، `visibilitychange→visible`، `focus`، `online`، كل التقاط، مؤقّت `setTimeout` للمحاولة
التالية **بينما الصفحة ظاهرة فقط**، وزر «ارفع الآن». (الحظر الحالي على `setInterval` في
`use-upload-queue.ts` كان لمنع مؤقت خلفي؛ مؤقت الصفحة الظاهرة مقبول.) نافذتان مفتوحتان (PWA
مثبّت + تبويب متصفح) ستتسابقان على الطابور نفسه، فكل دورة إرسال تُنفَّذ داخل
`navigator.locks.request('foumn-worker-queue', { ifAvailable: true }, …)`؛ من لا يأخذ القفل
يكتفي بعرض الحالة. (Web Locks مدعومة Chrome وSafari 15.4+؛ الحارس البديل `BroadcastChannel`
غير مطلوب في الحد الأدنى المدعوم.)

### 3.5 حدّ التخزين

متوسط المهمة نحو 20 صورة × ≤ 300KB ≈ 6MB؛ مهمتان في اليوم ≈ 12MB قبل الرفع. `navigator.storage.estimate()`
عند فتح التطبيق وبعد كل التقاط: أقل من **50MB** حرة ⇒ شريط «التخزين شبه ممتلئ» بإجراء «ارفع الآن»
(لا حجب). `QuotaExceededError` على الكتابة ⇒ تبقى الصورة المضغوطة في الذاكرة، ويُحاوَل إفراغ
`blob`s الصور `done` (تُحذف عند `done` أصلاً)، فإن فشل ⇒ رسالة محددة (أي صورة) + «حاول
مجدداً» + «اتصل بالشركة». تنظيف: بيانات مهمة اكتملت وكل صورها `done` منذ أكثر من 7 أيام تُحذف.
طلب `navigator.storage.persist()` مرة بعد أول دخول ناجح وتُسجَّل النتيجة في `meta` (رفضُه
لا يُظهر للعامل شيئاً).

الكتابة: `db.transaction(store, 'readwrite', { durability: 'strict' })` حيث تُدعم (لا خطأ إن
تجاهلها المتصفح)، ولا تُحتسب الصورة إلا بعد `tx.oncomplete` (يفعل `withStore` اليوم ذلك).

### 3.6 الخروج وجوال مشترك

الخروج ينظّف `snapshots` و`sessions` و`thumb`s لهذا `workerId`، ويُبقي `photos`/`ops` غير
المرسلة (مخفيّة عن غيره بتصفية `workerId`). يُحذِّر العامل قبله بعدد غير المرسل. ما بقي يُرسَل
عند دخوله التالي — والرفع يُنادي `/api/uploads/*` بجلسة صاحبه (401 إن دخل آخر ⇒ يبقى ينتظر).

## 4. نقطة العمليات وعقدها

`POST /api/worker/ops` بجسم JSON موحّد `{ v: 1, taskId, clientOpId, type, payload }`، تتحقق منه
`zod` المعرَّفة مرة واحدة في `apps/web/src/lib/worker/op-schema.ts` ويستوردها العميل والمسار
(نسخة واحدة). الاستجابة: `{ ok: true, applied: boolean, state: { status, pendingUpload } }` أو
`{ ok: false, code, retryable }`.

**لماذا ليست Server Actions:** معرّفات الإجراءات تتغيّر مع كل بناء؛ وأمر خزّنه جوال أمس قد
يُرسَل بعد نشر اليوم (والخدمة لا تُحدَّث أثناء المهمة — §9) فيُرمى «Failed to find Server Action».
عقد JSON مُنسَّخ `v` يبقى صالحاً عبر النشر.

أنواع الأوامر (المصدر الوحيد في `packages/core/src/worker/op-types.ts`):

| النوع | يستدعي | ملاحظات |
|---|---|---|
| `en_route` | `fn_mark_en_route` | مفعّل من `window_start − 30د`؛ يرفض إن وُجدت مهمة نشطة أخرى |
| `arrive` | `fn_mark_arrived` ثم `fn_reveal_access_code` **في معاملة واحدة** | **غير مؤجَّل**: يحتاج اتصالاً. `fn_reveal_access_code` تعيد النص المشفَّر؛ **فكّ التشفير في هذا المسار (مفتاح التطبيق خارج القاعدة) ملك 0011** عبر `decryptAccessCode()` في `apps/web/src/lib/worker/access-code.ts`، ويعيد `{accessCode}` بـ`Cache-Control: no-store` ولا يُكتب في أي سجل |
| `start` | `fn_start_task` | عند «متابعة» من صور قبل المكتملة |
| `declare_photo` / `discard_photo` | `fn_declare_task_photo` / حذف مصرَّح | مسار D |
| `ticks` | كتابة `checklist_results` (سياسة العامل القائمة) | upsert بمفاتيح البنود، idempotent |
| `linen` | `fn_worker_record_linen` | يسجّل العدد فقط؛ **الخصم عند الاكتمال** (§5.6) |
| `confirm_kit` | `fn_consume_task_kit(task, client_op_id)` (0018 يملك الدفتر والقيود) | يشترط شريحة `kit` مُصرَّحاً بها؛ يخصم **مرة واحدة** idempotent بـ`client_op_id`؛ يحلّ محلّ مشغّل الخصم عند `completed` |
| `kit_not_placed` | `fn_worker_kit_not_placed` | يمنع الخصم ويُشعر الشريك والعمليات |
| `issue` | `fn_worker_report_issue` | `cannot_enter`/`guest_present` تُسلَّم فور الاختيار؛ الصورة تلحق بـ`declare_photo` (phase `issue`) |
| `guest_left` / `access_ok` | `fn_worker_resolve_wait` | الأول يُلحق الحدث **`guest_left_after_wait`** (تمييزاً عن إعلان المضيف `guest_left` — D-14)؛ الثاني `access_resolved` |
| `complete` | `fn_complete_task` | يرفض إن نقصت الشرائح المطلوبة |

**Idempotency:** كل أمر يحمل `clientOpId`، يُكتب في `task_events.meta.client_op_id`، وفهرس فريد
جزئي `task_events_client_op_uq` على `(task_id, (meta->>'client_op_id'))` حيث المفتاح موجود
**يُعلَن في مخطط Drizzle أيضاً** (درس W3: القيد في SQL وحده يسقطه `drizzle-kit`). أمر مكرر ⇒ يُرجَع
الحال الحالي بـ`applied: false`؛ لا حدث ثانٍ. هذا ما يجعل إعادة المحاولة بعد قطع الاستجابة آمنة
رغم أن «وصلت» لا تُعاد في 0003.

**الزمن:** الزمن المسجَّل زمن الخادم دائماً (0003). يُرسل الجهاز `clientObservedAt` استشارياً في
`meta` للمراجعة فقط، ولا يدخل أي حساب نافذة أو SLA.

**الوقت المتاح لـ«في الطريق»:** `enRouteOpensAt` يأتي في حمولة المهمة محسوباً بـ
`packages/core/src/time` (القاعدة 4) ويُنسَّق في العميل بـ`timeZone: 'Asia/Riyadh'`؛ العميل لا
يطرح 30 دقيقة بنفسه.

## 5. قاعدة البيانات (`packages/db/sql/026_function_worker_execution.sql`)

مالكها `foumn-rls-guardian`. كل دالة `security definer` بـ`search_path = public, pg_temp`
(⟨rev-06⟩)، تبدأ برفض الهوية الغائبة ومقارناتها بـ`is distinct from` (⟨rev-05⟩)، و`revoke … from
public` ثم `grant … to foumn_app` (⟨rev-08⟩)، وتكتب عبر `fn_grant_row_write` الملاصق لكتابة
محروسة (⟨fnw-01⟩) — **لا `set_config('app.fn_write')`** (يفحصه `060_fn_write_scope.sql`).
رقم الملف **026** وأرقام pgTAP **063–067** مخصَّصة لهذا التغيير في جدول الملكية (`docs/product/05-mvp-change-review.md` §2.2–2.3). قاعدة الجدول: كل ملف يمنح كائناته هو (نمط `070`)، و`011` لا يذكر عرضاً أو دالة تُعرَّف بعده، وأي تغيير توقيع = `drop function if exists <القديم>` + تعديل سطر المنح في مكانه + تأكيد pgTAP `to_regprocedure(<القديم>) is null`.

### 5.1 أعمدة وقيود (تُعلَن في Drizzle والـSQL معاً)

| الجدول | التغيير | لماذا |
|---|---|---|
| `task_photos` | `client_photo_id uuid not null`، `slot_key text`، `size_bytes integer`، فريد `(task_id, client_photo_id)` | هوية idempotent من الجهاز؛ ربط الصورة بشريحة مطلوبة |
| `task_events` | فهرس فريد جزئي لـ`client_op_id` + فهرس فريد جزئي `(task_id, type)` حيث `type in ('pending_upload_alerted','access_escalated')` | idempotency؛ «مرة واحدة» بضمان قاعدة |
| `workers` | `location_consent_at timestamptz null` | `consent_at` الحالي موافقة واتساب (PDPL) — لا يُخلط معنيان في عمود |
| `properties` | `address_text text null`، `map_url text null` | شاشة «في الطريق» (يملأهما المضيف في 0015؛ البذر هنا) |

`task_photos.storage_path` يُحسب داخل `fn_declare_task_photo`:
`tasks/{task_id}/{phase}/{client_photo_id}.jpg` — **المصدر الوحيد للمسار**؛ مسار `sign` و`confirm`
يقرآنه من الصف ولا يبنيانه.

### 5.2 العرض والدوال

| الاسم | الغرض | يقرأه |
|---|---|---|
| `worker_my_tasks` (عرض، `security_invoker = true`) | `id, status, window_start, window_end, pending_upload, property_label, district, unit_type, day_bucket ('today'|'tomorrow' بتقويم الرياض), has_kit, photos_declared, photos_uploaded` — **بلا أي عمود سعر ولا بيانات المضيف** | قائمة «مهامي» |
| `fn_required_photo_counts(task_id)` | الشرائح المطلوبة بالمرحلة — **`security invoker`**: تقرأ تحت RLS المنادي، فلا تكشف لعامل ما لا يراه | §5.4 |
| `fn_task_photo_coverage(task_id)` | `(covered boolean, missing text[])`: كل شريحة مطلوبة لها صورة **مُصرَّح بها** | `fn_complete_task`، مُشغّل قائمة التحقق |
| `fn_task_upload_complete(task_id)` | `coverage` ∧ لا صورة مُصرَّحة `uploaded_at is null` — `invoker` كسابقتيها؛ **أي دالة منها اضطُررنا لجعلها `SECURITY DEFINER` تبدأ بفحص ملكية يفشل مغلقاً** (العامل المُسنَد أو مضيف المؤسسة أو `ops`)، لأن 0016 يستهلكها للمضيف | `fn_complete_task`، مُشغّل المسح |
| `fn_ensure_task_checklist(task_id)` | يبني `checklist_results` (قالب ∪ تجاوزات) مرة واحدة، idempotent | `fn_worker_task_detail` |
| `fn_worker_task_detail(task_id)` | حمولة JSON للعميل (§5.5) | الشاشة، المسبقة التحميل |
| `fn_declare_task_photo(...)` · `fn_confirm_task_photo(...)` | §6 | المسارات |
| `fn_worker_report_issue` · `fn_worker_resolve_wait` · `fn_worker_record_linen` · `fn_worker_kit_not_placed` · `fn_set_location_consent` | أحداث + إدراج في `notifications` (المضيف whatsapp، العمليات in_app)؛ كل مُدرِج يحمل الوسم `notif-emits` باسم قالبه (§8) | `/api/worker/ops` |
| `fn_enqueue_stale_upload_alerts()` · `fn_enqueue_unresolved_access_alerts()` | §8 | `pg_cron` |

### 5.3 قوالب التحقق ودمج التجاوزات

اليوم `items jsonb` مصفوفة `{ room, label, photoRequired, phase }` (مخطط `task.ts` ووثيقة البيانات).
هذا الشكل لا يفرّق بين **بند يُؤشَّر** و**شريحة صورة مطلوبة**، والعدّ الصحيح يحتاج الثانية. يُمدَّد
بحقل `type` (غيابه ⇒ `'task'`، فالقائم متوافق):

```json
{ "type": "photo", "key": "bath.before", "room": "bathroom", "phase": "before" }
{ "type": "photo", "key": "bath.after",  "room": "bathroom", "phase": "after"  }
{ "type": "task",  "key": "bath.sanitize", "room": "bathroom", "slot": "bath.after" }
```

المفتاح `key` ثابت ويُترجَم من `worker.checklist.items.<key>` — **لا نص عربي مخزّن في القالب**
(ثلاث لغات). `properties.checklist_overrides` (يملأه 0015) بالشكل `{ "add": [...], "remove": ["key"…] }`.
بند أضافه المضيف بنص حر عربي فقط يُعرَض بنصه وأيقونة عامة (سؤال مفتوح 3).

الحل: `(unit_type, kind)` ثم `(unit_type, 'turnover')` ثم `(null, kind)` ثم `(null, 'turnover')`.
**المحتوى** (الغرف والبنود) افتراض يحتاج اعتماد المنتج: استوديو 3 غرف شرائح (معيشة/مطبخ/حمام)،
1br +غرفة نوم، 2br +2، 3br +3؛ شريحتا `before` و`after` لكل غرفة؛ `deep` مجموعة أكبر؛ `reclean`
و`manual` تسقطان على قالب النوع. يُبذر في `packages/db/src/seed.ts` **بدالة** لا SQL يدوي.

### 5.4 حارس القاعدة 21: عدّاد الصور المطلوبة مقابل المرفوعة

نسخ الحقيقة «كم صورة مطلوبة؟» أربع: (1) ما يعرضه العامل، (2) فحص الإنهاء، (3) مسح
`pending_upload`، (4) ما يراه المضيف في التقرير لاحقاً (0016). الحارس: **دالة SQL واحدة**
`fn_required_photo_counts` (تُشتق من القائمة المحلولة + `kit_id` وغياب `kit_not_placed`)، وكل
المستهلكين يناديها أو يستقبل حمولتها:

| المستهلك | كيف |
|---|---|
| `fn_task_photo_coverage` / `fn_task_upload_complete` | يناديانها داخل SQL |
| `fn_worker_task_detail.required` | يملؤها منها (لا يعيد الحساب) |
| العميل | يقرأ `required` من الحمولة ولا يملك أي ثابت عددي — اختبار Vitest يمسح `apps/web/src/**` ويفشل إن وجد `requiredBefore`/`requiredAfter` رقمياً |
| 0016 | يستعمل `fn_task_photo_coverage` نفسها |

وpgTAP: (أ) مع وحدتين بقالبين مختلفين تعطي الدالة عددين مختلفين، (ب) `detail.required` يساوي
الدالة حرفياً، (ج) تجاوز يحذف غرفة ينقص العدد بواحد في الثلاثة معاً.

### 5.5 `fn_complete_task` ومسح `pending_upload` (يستبدل علم العميل)

التوقيع يصير `fn_complete_task(p_task_id uuid, p_client_op_id text default null)` — **يُحذف**
`p_pending_upload` (إبقاؤه مع تجاهله هو التعليق الكاذب بعينه). **التوقيع القديم يُسقَط صراحةً** في `026`: `drop function if exists fn_complete_task(uuid, boolean);` قبل `create`، لأن `create or replace` بمعاملات مختلفة يُنشئ **دالة ثانية** تبقى قابلة للنداء بالعلم القديم؛ ويُعدَّل سطر المنح في `020` (`grant execute … fn_complete_task(uuid, boolean)`) إلى التوقيع الجديد، مع تأكيد pgTAP `to_regprocedure('fn_complete_task(uuid,boolean)') is null`. الجسم:

1. فحوص الهوية والملكية (كما اليوم لكن `is distinct from`)؛ الحالة `in_progress`.
2. `fn_task_photo_coverage` ⇒ إن `not covered` يرفع `22023` برسالة تحمل المفاتيح الناقصة
   (`hint` بصيغة JSON) فيعيدها المسار `missing_required_photos` للعميل.
3. `pending_upload := not fn_task_upload_complete(task)`.
4. الباقي كما هو (حدث `completed` بـ`meta.pending_upload`؛ مُشغّلات الإشعار والحقيبة).

المسح: مُشغّل `trg_task_photos_recount` بعد `insert/update/delete` على `task_photos`: إن كانت
المهمة `completed` و`pending_upload` و`fn_task_upload_complete` صادقة ⇒ يمنح كتابة الصف (`fn_grant_row_write`)
ويضع `pending_upload = false` ويلحق حدث `pending_upload_cleared`. **لا يمسّ عموداً آخر**
(مختبَر: لقطة الصف قبل/بعد تختلف في `pending_upload` و`updated_at` فقط).

### 5.6 الملاءات والحقيبة والوحدة الواحدة النشطة

- **الملاءات:** `fn_worker_record_linen` يضبط `turnover_tasks.linen_sets_used` (للعدد الخارج)
  ويلحق حدثاً بالعددين (الخارج والعائد لـ`partner_laundry`). **الخصم من `properties.linen_sets_on_site`
  مرة واحدة** عبر مُشغّل `fn_task_linen_apply` بعد `update of status` إلى `completed` (نظير الحقيبة)،
  بمقدار `linen_sets_used` (لا تراكمي من نقرات)، ولا يعمل لـ`partner_laundry`/`none`. تنبيه المضيف
  عند العبور إلى ≤ 1 بنمط عبور الحد في ⟨inv-01⟩ (لا تكرار).
- **الحقيبة (R5):** يُحذف مشغّل `trg_turnover_tasks_kit_consumption` ودالته `fn_task_kit_consumption`. يتم الخصم حين يؤكّد العامل خطوة الحقيبة: عملية `confirm_kit` تشترط شريحة `kit` مُصرَّحاً بها ثم تستدعي `fn_consume_task_kit` (ملك 0018: الدفتر والقيود وإنفاذ المرة الواحدة)، فالخصم مشروط فعلاً بتصريح الصورة لا بالإنهاء. `kit_not_placed` يمنع الاستدعاء ويُشعر الشريك والعمليات، و`fn_complete_task` يرفض الإنهاء لمهمة لها حقيبة ما لم يوجد أحد الحدثين (`kit_confirmed` أو `kit_not_placed`). تصحيح فاتورة الحقيبة المخصومة من المضيف: 0017/0018. **التسلسل:** 0011 ← 0018 ← 0017؛ فإن دُمج 0011 قبل 0018 تبقى عملية `confirm_kit` معطَّلة خلف فحص `to_regprocedure('fn_consume_task_kit(uuid,text)')` ويُغلق بندها بعد دمج 0018 (تبعية مُعلَنة في `tasks.md` 2.21).
- **مهمة واحدة نشطة:** في `fn_mark_en_route`: إن وُجدت مهمة أخرى لنفس `assigned_worker_id` بحالة
  `en_route`/`in_progress` ⇒ `22023` مع `hint` = معرّف تلك المهمة. (`completed`+`pending_upload`
  لا تُحسب.) مع تصحيح `<>` إلى `is distinct from` في دوال الانتقال الأربع التي نلمسها.

### 5.7 سياسات تُضيَّق (بقرار `foumn-rls-guardian`)

- `task_events_self_insert`: إزالة `issue_reported` و`photo_uploaded` و`checklist_item_done`
  من الأنواع التي يدرجها العامل مباشرة — صارت تُكتب حصراً عبر الدوال أعلاه. تبقى `location_ping`
  إن بقيت مستعملة. (إبقاؤها مفتوحة يتيح تزوير `photo_uploaded` بلا أثر على العدّ لكنه ضجيج في سجل
  الأدلة.)
- `checklist_results_worker_all`: يُضاف مُشغّل `BEFORE insert/update` للدور `worker` يرفض الكتابة ما لم
  تتحقق تغطية شرائح `before` (مصرَّحاً بها) — فرض متطلب «صور قبل قبل البنود» **في القاعدة** لا في
  الواجهة وحدها.
- سياسة `task_photos_worker_insert` تبقى (en_route/in_progress أو completed+pending_upload) لكن
  الإدراج الفعلي يمرّ بـ`fn_declare_task_photo`؛ وتُسحب صلاحية `INSERT` المباشرة إن لم يبقَ لها مستعمل
  (اختبار: إدراج مباشر بمسار تخزين اختلقه العامل يفشل).

## 6. الرفع: الدلو والروابط

### 6.1 الدلو

`task-photos` خاص، `file_size_limit = 1048576` (1MB — سقف الخادم؛ الجهاز يلتزم بـ600KB)،
`allowed_mime_types = ['image/jpeg']`، **بلا أي سياسة على `storage.objects`** لـ`anon`/`authenticated`
(الإنكار هو الافتراض؛ الوصول بروابط موقّعة أو بمفتاح الخدمة من خادمنا فقط). يُنشأ بسكربت
`packages/db/scripts/provision-storage.mjs` (idempotent، بمفتاح الخدمة، **أمر يكتب على الحيّة ⇒
«اسأل أولاً»**). الثوابت (1280px، 300KB، 600KB، 1MB، 10د، 5د) في `packages/core/src/worker/photo-limits.ts`
تستوردها: ضاغط العميل، مسار `confirm`، وسكربت التهيئة — نسخة واحدة؛ ولا يستطيع SQL استيرادها
فنكتب 1MB في `fn_confirm_task_photo` كتحقق دفاعي ويفحص اختبار pgTAP/Vitest التطابق بقراءة الثابت.

المسار: `tasks/{task_id}/{phase}/{client_photo_id}.jpg` — المهمة أولاً ليسهل حذف الاحتفاظ بالبادئة
(12 شهراً — مهمة الاحتفاظ في 0019، D-11)، ولا معرّف عامل/مضيف/ضيف في المسار.

### 6.2 `POST /api/uploads/sign` (يُعاد بناؤه)

الجسم `{ taskId, clientPhotoId }` فقط. الخطوات:

1. `requireRole('worker')` (يبقى).
2. داخل `withRole('worker', userId, workerId)`: قراءة صف `task_photos` بـ`(task_id, client_photo_id)`
   **تحت RLS** (سياسة القراءة تشترط الإسناد) مع `uploaded_at is null` وحالة المهمة
   ∈ {`en_route`,`in_progress`, `completed`∧`pending_upload`}. لا صف ⇒ 404 `not_found` (لا
   تمييز بين «ليست لك» و«غير موجودة»)؛ الحالة مغلقة ⇒ 409 `task_closed`؛ `uploaded_at` غير فارغ ⇒
   409 `already_received`.
3. التوقيع بعميل الخدمة **بعد** الخطوة 2 فقط، على `storage_path` المقروء من الصف، `upsert: true`
   آمن لأن الخطوة 2 ترفض ما استُلم.
4. الاستجابة `{ uploadUrl, path, expiresInSeconds, maxBytes }` بـ`Cache-Control: no-store`.
5. كل رفض يُسجَّل **خارج** معاملة الرفض عبر `fn_audit_system_event` (ملك 0014، إدراج تدقيق ضيّق بقائمة سماح لأنواع الأحداث — C6) لا بإدراج مباشر في `audit_log`، بنوع `photo_sign_denied`؛ ورفض كشف الكود في `arrive` بنوع `access_code_denied`. (يُطلب من 0014 إدراج النوعين في القائمة؛ درس ⟨rev-07⟩: السجل داخل معاملة تنتهي بـ`raise` يُمحى.)

حدّ معدّل: 60 طلباً/دقيقة/عامل (في الذاكرة لكل نسخة — كافٍ للـMVP؛ ليس حداً أمنياً بل حماية).

### 6.3 `POST /api/uploads/confirm`

الجسم `{ taskId, clientPhotoId }`. الخادم: يقرأ الصف (نفس تصفية 6.2 ما عدا `uploaded_at`)؛
يستعلم التخزين بمفتاح الخدمة عن الكائن (`info`): وجوده، `size ≤ 1MB`، `contentType = image/jpeg`؛
ثم `fn_confirm_task_photo(task, client_photo_id, size)` الذي يضع `uploaded_at = now()` ويلحق
`photo_uploaded` ويُطلق مُشغّل المسح. **idempotent**: ثانية ⇒ `ok` بلا تغيير. لا يثق بقول الجهاز.
(تحقق من «أنه JPEG حقاً» بالبايتات السحرية `FF D8 FF` عبر نطاق `Range` أول 3 بايت — اختياري إن كان
`info` يكفي؛ يُحسم في المقياس الأول §13.)

### 6.4 عمر الروابط — قرار مشروط بقياس

متطلب الأمن: رفع ≤ 10 دقائق، قراءة ≤ 5. `createSignedUrl(path, 300)` يقبل عمراً صريحاً (القراءة ✓).
لكن `createSignedUploadUrl` في Supabase **عمره ثابت ساعتان** ولا يقبل معاملاً (مبني على التوثيق، لم
يُقَس على كرانل). الخيارات:

| الخيار | الحكم |
|---|---|
| **A. رابط S3 مسبق التوقيع** عبر `/storage/v1/s3` (SigV4، `X-Amz-Expires=600`) بمفاتيح S3 للخدمة | **المفضَّل إن نجح القياس**: عمر حقيقي. تنفيذ SigV4 يدوي ≈ 60 سطراً بـ`node:crypto` ويُختبر على متجهات AWS المنشورة — **بلا تبعية جديدة** (إضافة `@aws-sdk/*` تحتاج «اسأل أولاً») |
| B. Supabase signed upload بعمر الساعتين | يخالف «≤ 10 دقائق» ⇒ يُعدَّل رقم المواصفة إلى «ساعتين» عبر `/opsx:update` في نفس الـPR، ويُعوَّض بأن الرابط **لمرة واحدة فعلياً** (`upsert` مرفوض بعد `confirm`، والتوقيع لا يحدث إلا قبل الـPUT مباشرة) |
| C. وكيل رفع عبر خادمنا | مرفوض: حدّ الجسم 4MB في `next.config`، ويضاعف عرض النطاق على شبكة 3G، ويربط الرفع بنسخة الخادم |

بوابة القرار: بندا S1 وS2 في القسم 0 من `tasks.md` (قياس 1: هل S3 المسبق التوقيع يعمل على النسخة ويقبل CORS من
أصلنا؟ قياس 2: هل عمر `createSignedUploadUrl` فعلاً ساعتان؟). **المواصفة تبقى بـ10 دقائق حتى يُثبت القياس
عكس ذلك** — لا نخفّض الرقم قبل الدليل.

CORS: الـPUT من متصفح العامل إلى نطاق Supabase مباشرةً؛ يُقاس مع القياس 1 (Origin = نطاق التطبيق،
ترويسة `Content-Type`). فشله يحوّل الخطة إلى تعديل إعداد في BaaS (طلب لكرانل) لا إلى وكيل.

## 7. ضغط الصور (على الجهاز)

مصدر الحدود: `photo-limits.ts`. الخوارزمية (تُسلسَل مهمة ضغط واحدة في كل مرة لحماية الذاكرة):

1. قراءة أبعاد JPEG وبرتقال EXIF من رأس الملف (محلّل SOF/APP1 صغير نقي، يُختبر بوحدة) — بلا فك ترميز كامل.
2. أبعاد الهدف: أطول ضلع ≤ 1280 بالتناسب. `createImageBitmap(file, { resizeWidth, resizeHeight,
   resizeQuality: 'medium', imageOrientation: 'from-image' })` — يخفّض عند الفك فلا تُحجز صورة
   12MP كاملة (48MB) على جوال 2GB.
3. **اختبار ميزة عند الإقلاع** بصورة JPEG ثابتة صغيرة (1×2 بكسل، اتجاه 6، مضمّنة كـbase64) ليُعرف
   هل يطبّق المتصفح الاتجاه؛ إن لم يطبّقه يُدوَّر يدوياً على اللوحة. (اختيار الطريقتين بالقياس لا بقائمة
   متصفحات.)
4. الرسم على `OffscreenCanvas` (أو `<canvas>`)؛ الترميز JPEG بسلّم جودة `[0.8, 0.7, 0.6, 0.5, 0.4]`
   حتى ≤ 300KB. إن بقي > 600KB عند 0.4 ⇒ يُصغَّر الضلع ×0.8 (1024 ثم 820، الأرضية 800) ويُعاد
   السلّم. عند الأرضية وما زال > 600KB ⇒ `too_complex` ⇒ «التقط من جديد».
5. إعادة الترميز تُسقط EXIF كله (GPS، طراز الجهاز) — وهو **المنفذ الوحيد** الذي يضمن المتطلب
   «بلا موقع»؛ فاختباره بصورة تحمل GPS إلزامي.
6. تحرير الذاكرة: `bitmap.close()`، `canvas.width = 0`.
7. المصغّر: 160px، جودة 0.6، ≤ 15KB.
8. السقوط الاحتياطي: غياب `createImageBitmap` أو رميه ⇒ `<img>` + `URL.createObjectURL`؛ فشل الاثنين ⇒ `too_complex`.
   لا نحفظ الأصل غير المضغوط أبداً (يتجاوز الحدود ويحمل الموقع).

الهدف الزمني: ≤ 1.5 ثانية لصورة 12MP على جوال وسط (يُقاس في الاختبار اليدوي، لا يُضمَّن في CI).

## 8. المهام المجدولة والتنبيهات

كلتاهما دالة SQL بحتة تُسجَّل في `060_cron_schedules.sql` بصف إضافي (لا نداء HTTP، فلا حالة
«نجاح صامت» من سر/عنوان ناقص — درس 0003)، وتفشل بصوت (`raise`) عند أي خلل:

- `fn_enqueue_stale_upload_alerts()` كل 10 دقائق: المهام `completed` ∧ `pending_upload` ∧ مرّ
  أكثر من ساعتين على حدث `completed` ∧ لا علامة `pending_upload_alerted` ⇒ تُدرج العلامة (الفهرس
  الفريد يضمن «مرة واحدة» حتى لو تداخل تشغيلان) **ثم** صفاً في `notifications`
  (`whatsapp`, `partner:<id>`, قالب `upload_stuck`, `lang='ar'`, حمولة: المهمة والعامل وعدد الناقص).
- `fn_enqueue_unresolved_access_alerts()` كل 5 دقائق: آخر `issue_reported(kind='cannot_enter')`
  أقدم من 30 دقيقة، لا `access_resolved` بعده، الحالة `en_route`/`in_progress`، لا
  `access_escalated` ⇒ علامة + صفان: المضيف whatsapp (`access_unresolved`) والعمليات in_app.
  **لا يُغيَّر `status`**: التحويل إلى `escalated` يحجز العامل (لا انتقال `escalated → en_route`
  ولا سياسة تسمح له بمتابعة الصور) حتى لو حُلّت المشكلة، وقرار الإلغاء المتأخر مالي (0017) وتشغيلي
  (0014). التنبيه فقط.

المدد ثوابت دوال (`fn_pending_upload_alert_after()` = ساعتان، `fn_access_escalation_after()` =
30 دقيقة) فلا رقم مبعثر في TypeScript. مدد منقضية على `timestamptz` فلا تمرّ بـ`riyadh.ts` (كما
في 050)؛ أي عرض تقويمي للعامل يمرّ به.
أسماء القوالب (`upload_stuck`, `access_unresolved`, `task_issue_reported`, `kit_not_placed`,
`linen_low`) **تُسجَّل في سجلّ قوالب 0013 (D-4)** بوسم `notif-emits` في الدالة المُدرِجة (`fn_enqueue_stale_upload_alerts` ← `upload_stuck`، `fn_enqueue_unresolved_access_alerts` ← `access_unresolved`، `fn_worker_report_issue` ← `task_issue_reported`، `fn_worker_kit_not_placed` ← `kit_not_placed`، مُشغّل الملاءات ← `linen_low`) وحارس 0013 يفحص الانتماء للسجل — هنا إدراج صفوف فقط؛ اختبار pgTAP يتحقق من الصف لا من واتساب.

### «الضيف موجود»: الإيقاف مشتق من الأحداث

لا عمود جديد: الإيقاف = آخر حدث `guest_present` بلا `guest_left_after_wait` بعده (D-14). **`guest_left_after_wait`** يُلحقه العامل (`fn_worker_resolve_wait`)، أما إعلان المضيف فحدثه `guest_left` (0007 `fn_declare_guest_left`) والمحرك يقرأ الاثنين. إعادة حساب نهاية النافذة وحساب رسوم الانتظار (>30د)
يملكهما محرك الدوران/الفوترة (0007/0017) — **هنا نُنتج الأحداث ونُشعر المضيف فقط**. (0007 يملك إعادة الحساب قارئاً حدثي `guest_present` و`guest_left_after_wait` — D-14؛ لم يعد افتراضاً.)

## 9. PWA وSerwist

| الموضوع | القرار |
|---|---|
| ما يُخزَّن | أصول `_next/static` (تشمل الخطوط) + أيقونات + صدفة `/w/offline` للغات الثلاث (من `routing.locales` — مصدر واحد). **ميزانية الـprecache ≤ 2.5MB** يفحصها سكربت CI على `public/sw.js` |
| ما لا يُخزَّن أبداً | أي HTML لمستند شخصي، `/api/*` (`NetworkOnly` يبقى)، أصل Supabase Storage (`NetworkOnly`)، أي استجابة تحمل كود الدخول |
| التنقّل دون اتصال | معالج تنقّل: `fetch` بمهلة 4s ثم `fallbacks` إلى `/w/offline` المخزَّنة مسبقاً. الصدفة صفحة عميل بلا بيانات شخصية تقرأ `snapshots` من IndexedDB فتعرض القائمة/المهمة الجارية |
| التحديث | `skipWaiting: false` و`clientsClaim: false` لنطاق العامل؛ الخدمة الجديدة تنتظر، ويُرسل العميل `SKIP_WAITING` فقط من شاشة «مهامي» حين لا مهمة `in_progress` محلية. السبب: تبديل الخدمة أثناء مهمة يُسقط أجزاء JS بتجزئاتها القديمة |
| الحارس | `middleware` يستثني `/w/offline` (ومسبقة التخزين تُجلب بكوكيز؛ إعادة التوجيه إلى `/login` تُفشل التثبيت). الصفحة بلا بيانات فيصحّ الاستثناء — ويفحصه اختبار |
| التثبيت | أيقونات 192/512/maskable-512 + `apple-touch-icon` 180 (تسلّمها `design-brand-guardian`/`design-ui-designer`؛ لا نولّدها بتبعية جديدة)، `id` ثابت في المانيفست، `start_url=/w`. بطاقة تثبيت واحدة بعد أول دخول ناجح (`beforeinstallprompt` على أندرويد؛ على iOS تلميح مصوَّر بأيقونتي المشاركة والإضافة) |
| إيقاف الرفع في الخدمة | لا `BackgroundSyncPlugin` ولا `sync` — يُفحص بـgrep في CI على `app/sw.ts` |

الخطوط الأربعة تأتي من `next/font`؛ **الأوزان يثبّتها 0009**. هذا التغيير يشترط أن تُصيَّر الصدفة
بالنسخي الأردي وبالعربي واللاتيني **دون اتصال** (اختبار Playwright: `document.fonts.check` بعد
`setOffline(true)` على المحارف الثلاثة).

## 10. اللغات والنسخي

- كل شاشة بثلاث لغات نهائية قبل التسليم (`CHECKLIST.md` §5)، لا عربي مضمَّن في `.tsx`.
  المفاتيح: `worker.steps.<step>.{title,hint,action}` · `worker.errors.<code>.{reason,next}` ·
  `worker.status.*` · `worker.checklist.items.<key>` · `worker.issue.*` · `worker.upload.*` ·
  `worker.install.*` · `worker.location.*`. حارس تكافؤ المفاتيح قائم (`messages.test.ts` مساحة
  `worker`)؛ يُضاف: كل ICU plural له فئات اللغة (ar: zero/one/two/few/many/other؛ en وur: one/other)
  وخلوّ الأردية من `Nastaliq` ومن أي `TBD`/`lorem`.
- لغة البدء = `workers.lang`؛ التبديل يكتبها مباشرة (عمود عرض يسمح به `workers_worker_update_self`
  ولا يحرسه ⟨wrk-08⟩، فلا دالة جديدة؛ يثبّت ذلك اختبار pgTAP) فتتبع العامل بين الأجهزة. الأردية `lang="ur" dir="rtl"` بخط Noto Naskh Arabic،
  ارتفاع سطر 1.9 (0009 يثبّت القيمة).
- كود الدخول `dir="ltr"` وخط أحادي في كل اللغات. التواريخ/الأرقام بقاعدة 0009.
- مراجعة الأردية بشرية قبل الدمج (`language-translator` + حكم `foumn-worker-ux-agent` على قراءة
  رشيد): تُصحَّح «مدات» وصيغ الجمع الحالية.
- الأيقونة قبل النص: لكل خطوة وحالة أيقونة Lucide ثابتة في سجلّ واحد
  (`apps/web/src/components/worker/icons.ts`) مع اختبار أن كل مفتاح حالة له أيقونة ونص.

## 11. الشاشات وتقسيمها

**11 مجلد شاشة** تحت `design/stitch/worker/` وليس ثلاثة: `my-tasks` + تسع خطوات تحت `task-steps/`
+ `upload-status` — لا واحد منها فيه `spec.md` بعد (`.gitkeep` فقط). كلها تُعتمد قبل تنفيذها.

| الشاشة | المسار | ملاحظة |
|---|---|---|
| مهامي (+ ورقة الإعدادات: اللغة، الموقع، الخروج) | `/w` | الأولوية للمهمة الجارية؛ شريط «ما ينتظر الرفع» |
| الخطوات التسع | `/w/[taskId]?s=` | شاشة لكل خطوة؛ زر المساعدة (حياة) دائم في الرأس يفتح ورقة الأيقونات الخمس |
| حالة الرفع | `/w/uploads` | **شاشة مستقلة** — الطابور يعبر المهام والعامل يغادر صفحة المهمة، فتحتاج مدخلاً عاماً. تصحيح جدول الخريطة في `DESIGN.md` ملك 0009 (V-8)؛ لا طلب منّا بعد الآن |
| الصدفة غير المتصلة | `/w/offline` | ليست شاشة تصميم؛ تعيد استعمال الشاشات أعلاه |

أهداف اللمس: كل عنصر ≥ `--fn-touch` (48px) — ويشمل `LangSwitch` (اليوم 32px) وأزرار
`+`/`−` في الملاءات (تصير أيقونتي Lucide `Plus`/`Minus` بعرض 48 لا حروفاً نصية). الإجراء الأساسي
في شريط سفلي `sticky` بـ`padding-block-end: env(safe-area-inset-bottom)`، مفحوص عند 360px.
اللون الكهرماني `kit` لخطوة الحقيبة وحدها. حركة الانتقالات 120–200ms وتُعطَّل بـ`prefers-reduced-motion`.

`packages/ui` (V-6 — **بنود غير مشروطة**، لا تُشطب): `StatusBadge` و`ProgressBar` و`WorkerCard` و`CountdownTimer` و`IssueButton` و`ChecklistItem` و`PhotoGrid` و`LangSwitch` تأخذ `label`/تسميات مترجَمة عبر props (الافتراضي العربي الحالي يبقى لعدم كسر الاستدعاءات، وكل نص عربي مضمَّن فيها يُنقل إلى `@foumn/i18n`)، و`LangSwitch` بـ48px بلا استثناء. من 0009 نستعمل `BottomBar` (الشريط السفلي لكل الخطوات التسع) و`Dialog variant="drawer"` (ورقتا المساعدة والإعدادات) ولا نبني مكوّناً موازياً.

**محدّدات الاختبار (`data-testid`) بالأسماء التي يطلبها 0019 §2.7:** `upload-queue-count` (عدد ما ينتظر في الطابور) · `photo-tile` مع `data-state` ∈ {`queued`,`uploading`,`uploaded`} (تُخفض حالات خط الأنابيب §3.1 إلى هذه الثلاث للعرض) · `task-pending-upload` على علامة المهمة · مدخل ملف مستقل لكل مرحلة صور (`before`/`after`/`kit`/`issue`). وللخطوات التسع `worker-step-<step>` على جذر كل شاشة بمفاتيح `WorkerStep` الثابتة (`en_route`…`finish`)، ولحالة الرفع `worker-upload-status`. كل ما عداها بـ`getByRole`/`getByLabel` أولاً.

**قراءة الصور وفك الكود (ملكنا):** `signReadUrl(path)` في `apps/web/src/lib/storage/sign-read-url.ts` (عميل الخدمة، عمر ≤ 5 دقائق من `photo-limits.ts`، يرفض أي مسار خارج `tasks/`) و`decryptAccessCode()` (§4) — 0010 (تقرير `/r/<token>`) و0015 و0016 يستهلكونهما ولا يعيدون بناءهما؛ والتحقق من أن المنادي مضيف المؤسسة أو `ops` أو الشريك المُسنَد يبقى عند المنادي بقراءة الصف تحت RLS قبل استدعاء الدالة.

## 12. الموقع

اختياري ومعطّل افتراضياً. سؤال واحد بزرّين متساويين بالحجم عند أول بدء مهمة؛ الجواب يُحفظ عبر
`fn_set_location_consent(bool)` (يكتب `workers.location_consent_at` ويلحق `audit_log`). عند
`en_route` و`arrive` و`complete` فقط: `getCurrentPosition` لمرة واحدة (لا `watchPosition`)، مهلة
8s، وفشلها صامت (لا يمنع الخطوة). **القاعدة هي التي تقرّر**: الدوال تُسقط `meta.location` إن
`location_consent_at is null` وتُلحق `meta.consent_ref` عند وجودها — الجهاز لا يقرّر. السحب
يصفّر العمود ولا يمسّ أحداثاً سابقة.

## 13. المقاييس الأولى (Spikes) — تسبق أي تنفيذ يعتمد عليها

| # | السؤال | يغيّر |
|---|---|---|
| S1 | S3 مسبق التوقيع على `/storage/v1/s3`: يعمل؟ يقبل CORS من أصلنا؟ | §6.4 (A أو B) |
| S2 | عمر `createSignedUploadUrl` فعلياً (نطلب رابطاً وننتظر ونرفع بعد 11 دقيقة)؟ | §6.4 |
| S3 | هل `info`/`head` للكائن متاح بمفتاح الخدمة، وهل يعيد `contentType` و`size`؟ | §6.3 |
| S4 | هل يطبّق Chrome/Safari المتاحان الاتجاه EXIF في `createImageBitmap`؟ (يحسم §7.3 بالقياس) | §7 |
| S5 | حجم `public/sw.js` الحالي وما يضيفه الخطّان الأردي والعربي | ميزانية §9 |
| S6 | هل يقبل Postgres المُدار `create view … security_invoker` المبني على أعمدة بلا سعر دون منح إضافي لـ`foumn_app`؟ | §5.2 |

## 14. البدائل المرفوضة

| البديل | لماذا رُفض |
|---|---|
| Background Sync / Periodic Sync / Background Fetch | غير مدعومة على iOS (القاعدة 8، ADR 0003)؛ وإدخالها على أندرويد وحده يخلق سلوكين يصعب اختبارهما. الطابور مقدمة فقط |
| تطبيق أصلي (Expo) | ADR 0003: ضعف وقت الوصول وصيانة قاعدتين؛ يصير مبرراً عند الموقع الخلفي أو > 100 عامل |
| رفع مباشر بلا رابط موقّع (مفتاح/دلو عام) | يكسر «دلو خاص» و«التحقق من الإسناد قبل الإصدار» في الأساس |
| وكيل رفع عبر خادم Next | §6.4 (ج) |
| Server Actions لأوامر الطابور | §4: معرّفات تتغيّر مع كل بناء |
| الحالة في `useState` أو `localStorage` | تضيع عند إعادة التركيب/قتل الصفحة؛ `localStorage` متزامن وصغير ولا يخزّن blobs |
| `getUserMedia` بعدسة مخصّصة | أذونات وذاكرة وتناقض iOS PWA؛ ADR 0003 اختار `input capture` |
| `pending_upload` يرسلها الجهاز | هي بالضبط الثغرة الحالية؛ القاعدة تحسبها (§5.5) |
| تصعيد «لا أستطيع الدخول» إلى `escalated` | §8: يحجز العامل بلا مخرج |
| تخزين كود الدخول مشفّراً على الجهاز لقراءته دون اتصال | يكسر «يقرأ فقط عند الحضور ضمن النافذة وتُسجَّل كل قراءة»؛ الجهاز بعد الإغلاق خارج نطاق المراقبة |
| تخزين HTML المهام في كاش الخدمة | يكشف مهام العامل السابق على جوال مشترك |
| الدمج الكامل لـ`WorkerTaskFlow` في ملف واحد | 418 سطراً اليوم؛ يُقسَّم لمكوّن لكل خطوة تحت `components/worker/steps/` (شاشة Stitch لكل خطوة) |

## 15. حرّاس النسخ الثانية (القاعدة 21)

| الحقيقة | النسخة الثانية | الحارس |
|---|---|---|
| عدد الصور المطلوبة | الحمولة/الواجهة | §5.4: دالة واحدة + pgTAP + مسح الشيفرة |
| حدود الصورة والروابط | عميل · مسار `confirm` · سكربت الدلو · SQL 1MB | `photo-limits.ts` + اختبار تطابق |
| أنواع الأحداث | TS ↔ SQL | `op-types.ts` + اختبار Vitest يقرأ `026_*.sql` ويقارن حروف الأنواع |
| عقد الأمر | عميل ↔ مسار | `op-schema.ts` مشترك |
| مسار التخزين | قاعدة ↔ مسارات | يُخزَّن في الصف؛ المسارات تقرأ ولا تبني |
| أعمدة وفهارس جديدة | Drizzle ↔ SQL | تُعلَن في الاثنين + حارس انجراف `supabase/migrations` + `schema/index.test.ts` |
| المهل (ساعتان، 30د) | SQL ↔ نص الواجهة | ثوابت دوال SQL؛ الواجهة لا تذكر الأرقام إلا من الحمولة |
| لغات `/w/offline` | الخدمة ↔ `routing` | تُشتق من `routing.locales` |
| مفاتيح الترجمة | ar/en/ur | `messages.test.ts` + فئات الجمع |
| دلو التخزين | سكربت ↔ الحيّة | فحص `provision:verify` (قراءة مجهولة تفشل) |

## 16. الافتراضات والمخاطر

- **A1** 0008 يبلغ `accepted` مع `assigned_worker_id`؛ 0010 يربط `workers.user_id` بالجلسة.
  بدونهما تُختبر الدوال بـ`test_as` والبذر، ولا تُختبر الشاشات بجلسة حقيقية.
- **A2** 0003 مغلق: نافذة «وصلت» ومقارنات NULL. إن لم تكن فتُنفَّذ هنا (§5.6) بالتنسيق.
- **A3** سجل قوالب 0013 يضم الأسماء الخمسة (D-4، §8)؛ وأنواع `fn_audit_system_event` في 0014 تضم `photo_sign_denied` و`access_code_denied` (§6.2).
- **A4** 0007 يقرأ `guest_present`/`guest_left_after_wait` لإيقاف النافذة (§8، D-14).
- **A5** رسوم الانتظار والإلغاء المتأخر ليست هنا.
- **R1 (مرتفعة)** S1/S2: قد لا يمكن تحقيق «≤ 10 دقائق» على Supabase؛ الخطة جاهزة (§6.4).
- **R2 (متوسطة)** iOS يقتل الصفحة وقت الكاميرا؛ الاستعادة من `sessions` + إعادة عدّ الصور (§2).
- **R3 (متوسطة)** إخلاء Safari لـIndexedDB بعد 7 أيام خمول: الصور غير المرسلة تضيع؛ التنبيه عند ساعتين
  وبطاقة «لم نجد N صورة» ومسار إعفاء في 0014.
- **R4 (منخفضة)** جوال بساعة خاطئة: لا أثر على الحسابات (الزمن زمن الخادم).
- **قيد مقبول:** إنهاء بلا اتصال لا يُبلِّغ المضيف إلا عند أول اتصال (الإنهاء قبل الصور، لكن بعد
  الاتصال). متطلب «المضيف يُبلَّغ فوراً» يخصّ عدم انتظار **الرفع**، لا قدرة الإرسال بلا شبكة.
- **قيد مقبول:** تسجيل «وصلت» وكشف الكود يحتاجان اتصالاً (§4) — أمنياً، لا كسلاً.

## 17. الأسئلة المفتوحة

1. **محتوى قوالب التحقق** (غرف وبنود وعدد الشرائح لكل نوع وحدة) — افتراض §5.3 يحتاج اعتماد المنتج.
2. **صورة الملاءات:** `design/stitch/worker/README.md` يقول «بصورة»، والأساس يقول عدّاد فقط. اخترنا
   اختيارية (غير محسوبة في المطلوب). يُراجَع بعد أول تجربة ميدانية.
3. **بند أضافه المضيف بالعربية فقط**: يُعرَض بالعربية + أيقونة عامة (مطلب مكتوب). هل يُترجم تلقائياً؟ مؤجَّل.
4. ~~حذف الصور بعد 12 شهراً~~ **صار ملك 0019** (D-11: مهمة احتفاظ موحّدة بوظيفة `pg_cron` واحدة وسجل)؛ نوفّر البادئة `tasks/{id}/` فقط.
5. **مهمة صارت `disputed` وفيها صور لم تصل**: سياسة الإدراج ترفضها (اتساقاً مع RLS)، فتبقى معلّقة؛
   هل يُسمح بالإدراج المتأخر لها؟ قرار العمليات/الحماية (0014).
6. **لقطة `lastModified`** القديمة للصورة: استشارية الآن؛ هل تصير رفضاً بعد التجربة؟
7. **خروج العامل** غير موجود في أي شاشة قائمة؛ وضعناه في ورقة إعدادات «مهامي». يحتاج اعتماد التصميم.
