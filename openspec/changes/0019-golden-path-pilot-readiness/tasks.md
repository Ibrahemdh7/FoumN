# Tasks — 0019 السيناريو الذهبي وجاهزية التجربة

> **قراءة الوسوم:** `[A]` يبدأ في الأسبوع 3 (قبل اكتمال أي من 0008–0018) · `[B]` يُنفَّذ مع
> هبوط التغيير المالك للخطوة (الموجات 1–4) · `[C]` الموجة 5 (الأسبوعان 10–11) · `[قراءة]` اكتشاف
> بلا أي كتابة، يجوز مبكراً · `[اسأل]` يحتاج إذناً صريحاً من المؤسس في الدردشة قبل التنفيذ.
> **ترتيب TDD:** كل بند تنفيذ يسبقه بند يكتب الاختبار الفاشل. لا `[x]` بلا مخرج أمر مُلصق.
> **ويندوز (القاعدة 29):** أوامر التحقق بصيغة bash/npm؛ على PowerShell تُضبط المتغيرات بـ
> `$env:NAME = "…"` (كما في `CONSTRAINTS.md`). سكربتات `scripts/ci/*.sh` تُحفَظ بنهايات LF
> (`.gitattributes`: `*.sh text eol=lf`) — يُتحقَّق في 1.2.

## 0. قرارات «اسأل أولاً» (تُجمع بسؤال واحد للمؤسس قبل البدء)

- [ ] 0.1 تعديل `.github/workflows/`: `ci.yml` (استدعاء `prepare-db.sh` + مهمة `e2e`) وثلاثة ملفات
  جديدة (`deploy-web.yml`، `golden-path-soak.yml`، `ops-heartbeat.yml`) — بيئة GitHub `production`
  بمراجِع إلزامي
- [ ] 0.2 `npm install` (يتولاه المنسّق وحده): `pino` بالإصدار المثبّت في `openspec/project.md`
  (10.3.1)؛ **لا تبعية أخرى**. `eslint-plugin-playwright` و`@sentry/nextjs` و`msw` مرفوضة/مؤجَّلة (design §8.1، §13)
- [ ] 0.3 قراءات الحيّ المسموحة بلا سؤال: `provision:verify` · `GET /auth/v1/settings` ·
  `GET /applications/<id>/deployments` · لقطة `restore-verify snapshot`. **كتابات الحيّ التي تحتاج إذناً
  منفصلاً لكلٍّ منها:** ضبط `app.base_url`/vault (6.6) · `purge-seed --apply` (4.6) · تغيير عنوان الخطّاف
  في BaaS (6.9) · استعادة إلى مشروع اختباري وحذفه (5.3، 5.9)
- [ ] 0.4 كرانل: إنشاء التطبيق `foumn-web` (فرع `deploy-web`، `--build-type dockerfile`)، النطاق
  `app.foumn.sa` وDNS، ومشروع BaaS اختباري، وحزمة GHCR **خاصة** ببيانات اعتماد سجل (عامة كحلّ أخير إن لم تقبل كرانل — Q-F)
- [ ] 0.5 **محسومة من المنسّق (مراجعة التغييرات):** Q-A ضمان عدم الحضور آلي بدالة 0017 و«بلا تدخل يدوي» = بلا تدخل خارج المنتج · Q-B `pino` ولا Sentry في التجربة · Q-F حزمة خاصة وإلا عامة · Q-G النطاق `app.foumn.sa` افتراض. **مفتوحة:** Q-D (RPO/RTO) · Q4 (الحيّان والشريكان). 
  Q-C وQ-E تُحسمان بقراءة 0010/0015 وباكتشاف 5.1

## 1. هيكل السيناريو الذهبي `[A]` — ابدأ الأسبوع 3

- [ ] 1.1 **اختبار فاشل:** اختبار vitest يقرأ `.github/workflows/ci.yml` ويفشل إن وجد `create role
  foumn_app` أو حلقة `packages/db/sql/*.sql` سطرياً (حارس القاعدة 21)
  — تحقق: `npm run test --workspace=@foumn/web` ⇒ فشل أحمر على هذا الاختبار تحديداً
- [ ] 1.2 `scripts/ci/prepare-db.sh` (إنشاء الدور ← هجرة Drizzle ← `sql/*.sql` ← مساعدات pgTAP ←
  طباعة `select version()` و`rolsuper`) + تحويل `lint-typecheck-test` ليستدعيه + `.gitattributes`
  لـLF — تحقق: الاختبار 1.1 أخضر، وCI القائم أخضر بلا تغيير في عدد تأكيدات pgTAP (15 ملفاً/297)
- [ ] 1.3 `[قراءة]` **قياس A1:** مهمة `e2e` تجريبية تشغّل `supabase start -x …` وتطبع `rolsuper` لـ`postgres`
  وهل يصل الخطّاف إلى `host.docker.internal:3000`؛ تُدوَّن النتيجة في `design.md` §0 (يُصحَّح الافتراض إن سقط)
- [ ] 1.4 **اختبارات فاشلة** (vitest في `apps/web`، مجلد `e2e/support/__tests__/`):
  (أ) حارس `clock.ts` يرفض `FOUMN_E2E` غائباً أو مضيفاً غير محلي (كود الخروج/الاستثناء)؛
  (ب) `clock.ts` لا يحوي `status` ولا `price_` ولا `insert into task_events`؛
  (ج) `landed.ts` بادئة متصلة من `registry.ts`، ويفشل مع `GOLDEN_PATH_COMPLETE=1` إن نقصت خطوة؛
  (د) لا `waitForTimeout` ولا `networkidle` ولا نصوص حالات حرفية في `e2e/**`؛
  (هـ) `env.ts` يقرأ مقابس الاختبار الخمسة بأسمائها (`FOUMN_ICAL_ALLOW_HOSTS` `FOUMN_SMS_BASE_URL` `FOUMN_WHATSAPP_BASE_URL` `FOUMN_PAYMENTS_BASE_URL` `FOUMN_PAYOUTS_BASE_URL`)؛
  (و) `runCronSql(name)` يقرأ أمر الوظيفة من سجل `060` ولا يحمل أسماء بنفسه
- [ ] 1.5 تنفيذ `e2e/support/{clock,db,api,i18n,ready,factories,env,cron}.ts` و`golden-path/{registry,landed}.ts`
  حتى تخضرّ 1.4، وقاعدة `no-restricted-syntax` في `eslint.config.mjs` لمجلد `e2e/**`
  — تحقق: `npm run test --workspace=@foumn/web` و`npm run lint --workspace=@foumn/web` خضراوان
- [ ] 1.6 **اختبارات فاشلة** للخدمات الوهمية الأربع (`fake-ical`، `fake-sms`، `fake-whatsapp`،
  `fake-payments`): تسجيل النداءات، رفض الشكل الخاطئ بـ4xx، التوقيع الصحيح للـwebhook، `declineNext`
- [ ] 1.7 تنفيذ `e2e/fakes/*` (`node:http` بلا تبعية) — تحقق: اختبارات 1.6 خضراء
- [ ] 1.8 **اختبار فاشل:** `GET /api/health` ⇒ 200 `{ok:true,sha}` بلا قاعدة؛ `GET /api/health/ready` ⇒ 200 مع
  القاعدة و503 بلا تفاصيل بدونها؛ ووجود `html[data-hydrated="true"]` بعد التهجين (اختبار Playwright دخاني)
- [ ] 1.9 تنفيذ مسارَي الصحة وعلامة `data-hydrated` في `app/[locale]/layout.tsx` (مسّ المنتج الأول،
  قابلية اختبار لا سلوك) — تحقق: 1.8 أخضر
- [ ] 1.10 `playwright.config.ts`: `retries: 0`، `workers: 2` في CI، `trace/video: retain-on-failure`،
  `screenshot: only-on-failure`، `timezoneId: "Asia/Riyadh"`، `locale: "ar-SA"`، `globalSetup` يشغّل
  الوهميّات ثم يُقلع `next start` بعناوينها، `reporter: [github, html(never), json]`، `webServer` يفرّق
  CI (`start`) عن المحلي (`dev`)
- [ ] 1.11 مهمة `e2e` في `ci.yml` (مصفوفة `golden` و`scenarios`): `supabase start -x`، `prepare-db.sh`،
  `npm ci`، `playwright install --with-deps chromium`، `next build`، تشغيل الساق، رفع القطع تحت
  `if: failure()` (design §2.10) — تحقق: دفع فرع تجريبي ⇒ المهمة تخضرّ بخطوة G00 وحدها
- [ ] 1.12 **خطوة G00 (هيكل يمشي):** اختبار يُقلع التطبيق والوهميّات، يطلب `/api/health`، ينشئ منظمة
  ومضيفاً بالمصانع، ويتحقق من سلامة العزل (مضيف آخر لا يرى بياناته) — يثبت أن الهيكل كله موصول
  قبل أن تصل أي ميزة. يُسجَّل في `landed.ts`
- [ ] 1.13 `[قراءة]` تشغيل G00 عشر مرات محلياً: `npx playwright test golden-path --repeat-each=10`
  — المتوقع: `10 passed`، وكذلك 10 تشغيلات CI متتالية على الفرع قبل دمج الهيكل
- [ ] 1.14 `golden-path-soak.yml` (ليلي + يدوي، `--repeat-each=10`، ملخص النسبة في
  `GITHUB_STEP_SUMMARY`) — تحقق: `workflow_dispatch` يمرّ أخضر
- [ ] 1.15 `[B]` بعد 0011: `worker-3g-upload.spec.ts` (CDP، 14 صورة ثابتة < 3MB، تأكيد الحالة
  النهائية لا المدة) — اختبار فاشل ثم تنفيذ؛ + صور `e2e/fixtures/photos/` من سكربت حتمي
- [ ] 1.16 `[B]` مسار WebKit ليلي غير حاجب لتدفق العامل (إن لم يُطل الليلي) — وإلا يُسجَّل التأجيل في 9.7

## 2. الخطوات المتراكمة — كل تغيير يُضيف خطوته ضمن «منجز» عنده `[B]`

> كل بند هنا يُنفَّذ **في PR التغيير المالك** (البند 2 من DoD في `project.md`): اختبار الخطوة يُكتب
> فاشلاً أولاً ثم الميزة، ويُلحَق سطر في `landed.ts`، ويمرّ `--repeat-each=10` محلياً. هذا التغيير
> (0019) **لا ينفّذها** بل يتحقق في 9.2 أنها هبطت. أي فجوة في العقد (design §2.7) تُسجَّل بنداً في
> ذلك التغيير.

| # | الخطوة | التغيير المالك | الموجة | تحقق (المتوقع) |
|---|---|---|---|---|
| 2.1 | G03 توليد مهمة واحدة لحجز في تغذيتين (دمج) + حجب للتأكيد، على المسار البرمجي قبل واجهة المضيف | 0006 ثم 0007 | 1 | `npx playwright test golden-path` ⇒ `passed`، المهمة `scheduled` والسعر بالهللة يطابق `@foumn/core/pricing` |
| 2.2 | G04 عرض للشريك الأساسي + قالب في `fake-whatsapp` | 0008 + 0013 | 1–2 | القالب الملتقط باسم/لغة/معاملات صحيحة؛ حالة `offered` |
| 2.3 | G01 دخول المضيف بـOTP عبر `fake-sms` | 0010 | 1–2 | جلسة صالحة؛ رقم غير مؤكَّد لا يُنشئ جلسة (سلبي) |
| 2.4 | G05 قبول بالرد (webhook موقَّع) + تعيين عامل من اللوحة (`offer-card` · `offer-countdown` · `offer-accept` · `assign-worker-option` · `assign-worker-submit`) | 0012 + 0013 | 2 | `accepted` + إشعار العامل؛ توقيع خاطئ ⇒ 401 |
| 2.5 | G06–G07 «في الطريق»، «وصلت»، التنفيذ بالصور من 375px مع انقطاع (`worker-step` ×9 · `worker-primary-action` · `upload-queue-count` · `photo-tile` · `task-pending-upload`) | 0011 | 2 | `completed` + `pending_upload`؛ كود الدخول مخفي قبل «وصلت» |
| 2.6 | G08 تفريغ الطابور عند عودة الشبكة + واتساب الاكتمال | 0011 + 0013 + 0016 | 2–3 | زوال `pending_upload`؛ قالب اكتمال برابط تقرير |
| 2.7 | G02 إضافة وحدة وربط التقويم من واجهة المضيف ("متصل") | 0015 | 3 | الوحدة بشروطها؛ المزامنة اليدوية ترفع «متصل» |
| 2.8 | G09 تقرير المضيف (الصور أولاً) + اعتماد تلقائي بعد القدوم التالي + 24س | 0016 | 3 | `verified` بعد `fastForward`؛ الاعتراض يوقف الفوترة (سلبي) |
| 2.9 | G10 تحصيل + فاتورة QR وتسلسل ⇒ `billed` | 0017 | 4 | فاتورة بضريبة 15% مشمولة بالهللة؛ رقم التسلسل لا يتكرر |
| 2.10 | G11 تسوية أسبوعية ⇒ تحويل للشريك + خصم الحقيبة | 0018 | 4 | صف تحويل `paid` بمبلغ = مجموع المهام المعتمدة؛ دفتر المخزون ينقص |
| 2.11 | G12 العمليات ترى المسار كاملاً في التدقيق + تقرير المقاييس يحسب المهمة | 0014 + 0019 (7.9) | 2/5 | سجل التدقيق يسرد الأحداث بالترتيب؛ تقرير المقاييس بلا خطأ |

**مقابس الاختبار المطلوبة (متغيّرات بيئة، يملك كلاً منها التغيير صاحب المحوّل وفق مراجعة التغييرات):** 0006 `FOUMN_ICAL_ALLOW_HOSTS` (الاسم معتمد؛ الافتراضي الفارغ يرفض) · 0010 `FOUMN_SMS_BASE_URL` · 0013 `FOUMN_WHATSAPP_BASE_URL` · 0017 `FOUMN_PAYMENTS_BASE_URL` · 0018 `FOUMN_PAYOUTS_BASE_URL` (الأربعة الأخيرة أسماء مقترحة يعتمدها المالك). **المحدّدات المطلوبة بأسمائها:** من 0011 `worker-step` (التسع، `data-step-index` و`data-state`) · `worker-primary-action` · `upload-queue-count` · `photo-tile` · `task-pending-upload`، ومن 0012 `offer-card` · `offer-countdown` · `offer-accept` · `assign-worker-option` · `assign-worker-submit`. يتحقق 9.2 من وجودها كلها.

## 3. الحالات الثلاث `[B]/[C]` — بعد هبوط 0008 و0014 و0016 و0017

- [ ] 3.1 **اختبار فاشل** `no-show.spec.ts` الفرع (ب) «بديل خلال ساعتين»: الشريك الأساسي يقبل ولا
  يتحرك ⇒ `fastForward` ⇒ تصعيد وبث للاحتياطي ⇒ الاحتياطي ينفّذ ⇒ لا رصيد ولا إشعار دائن
- [ ] 3.2 **اختبار فاشل** `no-show.spec.ts` الفرع (ج) «رصيد»: لا أحد يقبل ⇒ بعد ساعتين رصيد للمضيف بمبلغ
  المهمة بالهللة (من `@foumn/core/pricing`) ويظهر في بوابته، ويُخصم من الشريك، ويُسجَّل أثره على نقاطه
- [ ] 3.3 التفعيل **آلي** بدالة `fn_sweep_no_shows(p_now)` (0017) يستدعيها الاختبار عبر `runCronSql` بعد `fastForward` — لا زر؛ وتأكيد «لا قيد يدوي خارج المنتج» في `audit_log`
- [ ] 3.4 **اختبار فاشل** `dispute.spec.ts` بثلاثة فروع (اعتماد كامل · خصم جزئي بإشعار دائن بالهللة ·
  `reclean` على حساب الشريك) + فرع سلبي (اعتراض بعد النافذة مرفوض)
- [ ] 3.5 **اختبار فاشل** `failed-charge.spec.ts`: رفض دائم ⇒ محاولات 24س و72س ⇒ حظر المضيف (مهام جديدة
  لا تُولَّد/تُوزَّع + شارة في بوابته) ثم نجاح بعد تحديث البطاقة ⇒ رفع الحظر وتحصيل المتأخر
- [ ] 3.6 تنفيذ مصانع/مساعدات السيناريوهات حتى تخضرّ 3.1–3.5 (لا منطق منتج هنا؛ أي فشل سلوكي ⇒ بند
  في 0008/0014/0016/0017 لا إصلاح في هذا التغيير)
- [ ] 3.7 ساق `scenarios` في CI خضراء 10 تشغيلات متتالية — تحقق: `npx playwright test scenarios
  --repeat-each=10` ⇒ كل الفروع `passed`، ومتوازياً بلا تصادم (`--workers=4`)
- [ ] 3.8 `[قراءة]` تطابق جدول المحاولات (24س/72س) بين `00-runbook-first-month.md` وثابت 0017 — يُصحَّح الدليل إن اختلفا

## 4. مسح بيانات البذر من الحيّ `[C]` (التصميم والاختبار مبكراً `[A]` ممكن)

- [ ] 4.1 `[قراءة]` تصنيف جداول `public` الـ31 بقراءة الصفوف الحيّة (أيها مرجعي فعلاً: `price_book`،
  `kits`، `kit_items`، `checklist_templates`، `plans`؟ هل قيم الحقائب المبذورة 2500/4500 مقصودة للإنتاج؟)
  وتحديد مصير تسلسل الفواتير؛ مراجعة المؤسس لقيم الصفوف المرجعية الباقية
- [ ] 4.2 **اختبارات فاشلة** (vitest): الحارس يفشل عند جدول غير مصنَّف؛ `--dry-run` لا يكتب؛ `--apply` بلا
  `--confirm-host` مطابق أو بغير دور المالك ⇒ كود 2؛ بصمة استخدام حقيقي ⇒ كود 2؛ تحقق ما بعد المسح
  فاشل ⇒ `ROLLBACK`؛ التشغيل الثاني بلا أثر
- [ ] 4.3 `packages/db/scripts/table-classes.json` + `purge-seed.mjs` (دوال نقية مصدَّرة + `run({env,argv,connect})`
  كما `pgtap.mjs`) حتى تخضرّ 4.2
- [ ] 4.4 خطوة CI: `db:seed` ثم `purge-seed --apply` على قاعدة CI ثم تأكيد المرجعي كما هو والتشغيلي فارغ ثم
  إنشاء مهمة جديدة عبر المصانع تنجح — تحقق: الخطوة خضراء، وحالة سلبية (عضوية حقيقية) تُرفض بكود 2
- [ ] 4.5 **وضع البيانات العابرة في `provision.mjs --verify-only`** (design §6.3): اختبار فاشل أولاً
  (قاعدة ممسوحة ⇒ 5/5 بدل ⛔)، ثم تنفيذ، مع حارس أن `ROLLBACK` وقع (عدد المنظمات قبل = بعد)
- [ ] 4.6 `[اسأل]` **تشغيل على الحيّ بعد 5.9 و6.8:** `purge-seed --dry-run` ⇒ مراجعة المخرج مع المؤسس ⇒
  `purge-seed --apply --confirm-host=<مضيف الحيّ>` بدور المالك من جهاز المشغّل. المتوقع: المرجعي بالعدد
  نفسه، التشغيلي 0، ثم `provision:verify` ⇒ `FOUMN_PROVISION_VERIFY result=` ناجحاً 5/5
- [ ] 4.7 تدوين إجراء مسح مستخدمي `auth.users` الناشئين من دخان الإطلاق (قائمة صريحة، عبر إدارة GoTrue، يدوي)
- [ ] 4.8 **بند منقول من 0003 — تصريف الـ36 إشعاراً العالقة** (سطر «تصريف الـ36 إشعاراً…» في `0003/tasks.md`، يوسمه المنسّق «منقول إلى 0019»): **اختبار فاشل** أولاً على قاعدة CI (بذر ثم `purge-seed --apply` ⇒ `select count(*) from notifications where status = 'pending'` يعيد 0 ولا إشعار لنطاقَي أرقام البذر)، ثم يتحقق على الحيّ بعد 4.6 بالاستعلام نفسه — المتوقع `0`
- [ ] 4.9 **قاعدة ترتيب مُلزِمة:** لا تُفعَّل وظيفة `foumn_notify` ولا يُضبط `WHATSAPP_*` الحقيقي (6.9) قبل نجاح 4.8 على الحيّ؛ وتفحصها بوابة `launch:gates` (8.4). و«بيانات البذر تُمسح» في بوابات `PROGRESS.md` تُؤشَّر عندها

## 5. تمرين الاستعادة على CranL BaaS `[قراءة]` مبكراً · `[C]` للتمرين

- [ ] 5.1 `[قراءة]` **الاكتشاف:** ما تعرضه كرانل لنسخة BaaS (تواتر، احتفاظ، نسخة عند الطلب، استعادة إلى
  مشروع آخر أم فوق القائم، PITR) عبر الأداة المرتبطة بالحساب وCLI v1.7.0 واللوحة — **قراءة فقط**. يقيس
  A3 وA4 ويحسم Q-E؛ يُدوَّن في `04-restore-drill.md` وفي بند 6 من `CONSTRAINTS.md` (يُغلق «⏳ التواتر
  وإجراء الاستعادة»). **إن لم تتح كرانل الاستعادة إلى مشروع آخر: يتوقف البند ويُرفع للمؤسس — لا نجرّب استعادة فوق الإنتاج**
- [ ] 5.2 `[اسأل]` قرار المسار (أ: مُدارة · ب: منطقية `pg_dump`/`pg_restore` · ج: كلاهما) وإنشاء مشروع BaaS اختباري
- [ ] 5.3 **اختبارات فاشلة** لـ`restore-verify.mjs` (vitest مع اتصالات محقونة): `snapshot` يخرج JSON مستقراً؛
  `compare` يفشل (كود 1) عند: نقص صفوف إلحاقي حتى القطع، بصمة مختلفة، عدد سياسات مختلف، `relforcerowsecurity`
  مختلف، دور `foumn_app` بـ`bypassrls`، تسلسل فواتير أقل من الأقصى المستعمل؛ فحص «لم يُجرَ» ⇒ ⛔ وكود 1؛
  `--source` = `--target` ⇒ رفض (كود 2)؛ لا يطبع أي سرّ (`redact`)
- [ ] 5.4 تنفيذ `restore-verify.mjs` (`snapshot` · `compare`) حتى تخضرّ 5.3 (قراءة فقط على الطرفين)
- [ ] 5.5 اختبار الأداة على CI نفسه: `snapshot` من قاعدة CI ← `pg_dump | pg_restore` إلى قاعدة ثانية ← `compare` ⇒ نجاح؛
  وبعد تخريب مقصود (حذف صف إلحاقي) ⇒ فشل (ضابط سلبي)
- [ ] 5.6 `[قراءة]` لقطة المصدر على الحيّ: `restore-verify snapshot --source "$DIRECT_URL"` ⇒ `drill-<date>-source.json`
  (بيانات البذر — لا بيانات شخصية تنتقل)
- [ ] 5.7 `[اسأل]` **التنفيذ:** T0 ← طلب النسخة/اختيار الأحدث ← استعادة إلى المشروع الاختباري ← تسجيل T1/T2
- [ ] 5.8 التحقق على الهدف: `restore-verify compare`، ثم `provision:verify` و`test:rls` على الهدف
  (`$env:DIRECT_URL`=الاختباري)، رابط موقّع لعيّنة صور، `cron.job`، سرّ vault، إعدادات GoTrue — **وتدوين ما
  لم يُستعَد وخطوات إعادته بأزمنتها** (design §5.1 الخطوة 5)
- [ ] 5.9 `[اسأل]` حذف المشروع الاختباري؛ كتابة `docs/operations/04-restore-drill.md` (جدول ما تتيحه كرانل،
  RPO/RTO المقيسان بمراحلهما، نتيجة كل فحص، ما لا يعيده الاستعادة، قرار الأهداف Q-D، تكرار شهري وأسبوع
  2 من التجربة ببيانات حقيقية في منطقة سعودية بمراجعة `data-privacy-officer`)
- [ ] 5.10 إغلاق: بند 0001 «Real backup/PITR procedure documented and tested» وبند M5 في `PROGRESS.md`
  بدليل = رابط التقرير وأرقامه

## 6. نشر `apps/web` على كرانل `[قراءة]` مبكراً · `[C]` للنشر

- [ ] 6.1 `[قراءة]` **قياس A2:** `cranl apps create --help` وخيارات `--build-type`، هل يُنشر فرع غير الأساسي،
  هل `FROM ghcr.io/…` يُسحب ببيانات اعتماد سجل لحزمة **خاصة** (المعتمد) أم يلزم جعلها عامة (الحلّ الأخير)، هل يتاح فحص صحي ومتغيرات بيئة بالواجهة، زمن النشر من
  `GET /applications/<id>/deployments` لتطبيق الهبوط. يُدوَّن في `CONSTRAINTS.md` ويحدّد المسار F2 (فرع نشر) أو بديله
- [ ] 6.2 **اختبار فاشل:** اختبار الجرد (design §7.4) يفشل لأن `.env.example` أو جدول `05-release-and-rollback.md`
  ينقصهما متغير يقرؤه الكود (`HEALTH_SECRET`، `LOG_LEVEL`…)
- [ ] 6.3 تحديث `Dockerfile.web` (`ARG NEXT_PUBLIC_*`، `HEALTHCHECK`، حذف تعليق «غير مستخدَم»، 3000)، و`.env.example`،
  وكتابة `05-release-and-rollback.md` (الجرد، ترتيب الإطلاق، الهجرات من جهاز المشغّل قبل الصورة، التراجع)
  — تحقق: اختبار 6.2 أخضر؛ `docker build -f Dockerfile.web …` محلياً ينجح وحجم الصورة مسجَّل
- [ ] 6.4 **دخان الصورة:** سكربت `scripts/ci/smoke-image.sh` (`docker run` بمتغيرات وهمية ⇒ `/api/health` 200، `/ar/login`
  200، وجود `sw.js` و`manifest.webmanifest`) — اختبار فاشل ثم تنفيذ؛ ومسح الصورة بحثاً عن أسماء الأسرار
- [ ] 6.5 `deploy-web.yml`: `workflow_run` بعد نجاح `CI` على الفرع الأساسي + `workflow_dispatch`؛ يبني الصورة بكاش `gha`،
  يشغّل 6.4، يدفعها إلى GHCR بالوسم والـdigest، ثم (بيئة `production` بمراجِع) يكوّت `Dockerfile` من سطرين و`.deploy-sha`
  على فرع `deploy-web` — تحقق: تشغيل تجريبي حتى خطوة الموافقة دون الدفع
- [ ] 6.6 `[اسأل]` **قياس `app.base_url` (design §7.6)** على الحيّ بمعاملة تجريبية؛ إن رُفض: **اختبار pgTAP فاشل** ثم
  تعديل `fn_cron_call` لقراءة العنوان من vault (`foumn_base_url`) + `npm run supabase:migrations` + مراجعة
  `foumn-rls-guardian`؛ وإلا يُدوَّن أنه مقيس ومسموح
- [ ] 6.7 `[اسأل]` إنشاء تطبيق `foumn-web` على كرانل (فرع `deploy-web`، منطقة الرياض) وضبط البيئة (design §7.4)
  والنطاق/DNS/TLS
- [ ] 6.8 `[اسأل]` أول نشر بموافقة البيئة ⇒ تحقق حيّ: `/api/health/ready` 200 و`sha` الصحيح؛ تسجيل زمن النشر؛
  **تجربة التراجع:** دفع الـdigest السابق وقياس الزمن وتسجيله
- [ ] 6.9 `[اسأل]` **شرط مسبق: 4.8 منفَّذ على الحيّ فلا إشعار بذر في الطابور** — تعيين عنوان خطّاف SMS في BaaS إلى `https://<النطاق>/api/auth/hooks/send-sms` وسرّه، وضبط
  `app.base_url`/vault، وتفعيل وظائف الجدولة؛ ثم مراقبة `net._http_response` لا حالة الوظائف (دقيقة
  `notify` تردّ 2xx)
- [ ] 6.10 تحديث `CONSTRAINTS.md` بكل ما قيس، وADR جديدة في `docs/decisions/` (ثمّ الرقم الحرّ التالي) لخط النشر

## 7. الرصد ومقاييس التجربة والاحتفاظ `[قراءة]` للتصميم · `[B]/[C]`

- [ ] 7.1 `[اسأل]` تثبيت `pino` (0.2) ثم **اختبار فاشل** لـ`log.ts`: التنقيح يخفي رقم جوال، OTP، رابط iCal برمزه،
  كود دخول، `authorization`/`cookie` (يغذّي خطأً يحملها جميعاً ويؤكد غيابها) — ثم التنفيذ
- [ ] 7.2 **اختبار فاشل** ثم تنفيذ `instrumentation.ts` (`register` + `onRequestError`) ومعرّف الطلب في `middleware.ts`
  — تحقق: خطأ مفتعل في مسار اختبار ⇒ سطر JSON واحد بحقول `event,requestId,route,digest` بلا جسم الطلب
- [ ] 7.3 **اختبار pgTAP فاشل** (دور `foumn_app`) لـ`fn_health_snapshot()`: تعيد مجاميع فقط، لا معرّفات ولا نصاً حراً،
  `search_path` مثبّت، `SECURITY DEFINER`، منحة لدور التطبيق وحده، تعمل بلا هوية دور — ثم الدالة في ملف SQL جديد
  `084_function_health_snapshot.sql` (ملف pgTAP رقم `101`، ويشمل حقلَي `retention_failed` و`retention_oldest_overdue_days`) + `npm run supabase:migrations --workspace=@foumn/db` + مراجعة `foumn-rls-guardian`
  — تحقق: `npm run test:rls --workspace=@foumn/db` كود 0؛ حارس الانجراف نظيف
- [ ] 7.4 **اختبار فاشل** ثم تنفيذ `GET /api/ops/heartbeat` (`HEALTH_SECRET` بمقارنة ثابتة الزمن كـ`cron-guard.ts`، 401 بلا
  سرّ، لا تسرّب في الخطأ)
- [ ] 7.5 `ops-heartbeat.yml` (جدول مقترح كل 10 دقائق) يفشل عند تجاوز العتبات؛ يُدوَّن حدّ جدولة GitHub في الدليل
- [ ] 7.6 **لا Sentry في التجربة (قرار المنسّق):** تقرير أخطاء العميل بـ`POST /api/client-errors` (جلسة مطلوبة، حدّ معدّل، حجم محدود، تنقيح — اختبار فاشل ثم تنفيذ، ويؤجَّل إن لم يثبت لزومه في أسبوع الاستخدام الداخلي)، وتعديل صياغة DoD رقم 4 في `01-scope-mvp.md` إلى «سجل الأخطاء المنظَّم»، وADR يسجّل القرار وشرط إعادة فتحه بعد التجربة (موافقة المؤسس + `data-privacy-officer`)
- [ ] 7.7 **اختبارات فاشلة** لـ`pilot-metrics.ts`: ثمانية استعلامات ببيانات مولَّدة بالمصانع (المهمة الذهبية ⇒ 1=100%،
  3=100%، 7=100% عند حقيبة؛ فرع اعتراض ⇒ 8 يحسبه؛ تدخّل يدوي ⇒ 6) + مؤشرات مبكرة أربعة + حارس
  المعرّفات ضد جدول `02-pilot-metrics.md`
- [ ] 7.8 تنفيذ `pilot-metrics.ts` و`pilot-report.mjs` (`npm run pilot:report -- --from --to`، بهوية `ops` عبر
  `withOps` لا مالك، مجاميع بلا بيانات شخصية) وتصحيح أسماء الأعمدة في `02-pilot-metrics.md` حيث انحرفت
- [ ] 7.9 خطوة G12: تقرير المقاييس على بيانات المهمة الذهبية ضمن السيناريو (يُلحَق في `landed.ts`)
- [ ] 7.10 ADR للرصد (pino، ولا Sentry في التجربة) في `docs/decisions/`
- [ ] 7.11 `[قراءة]` **اعتماد قيم الاحتفاظ (A9):** قراءة مخطط صور المهام و`auth_events` (0010) و`calendar_sync_runs` (0006) و`whatsapp_inbound` (0013)؛ `data-privacy-officer` يعتمد جدول المدد (صور 12 شهراً · `auth_events` 12 شهراً · نص `whatsapp_inbound` غير المطابق 30 يوماً وصفّه 12 شهراً · `calendar_sync_runs` 30 يوماً) ويُسجَّل في `docs/architecture/04-security-and-compliance.md`؛ وتحديد عمود وسم الحذف (أو إضافة `purged_at`) — تحقق: الوثيقة تحوي الجدول نفسه الذي ستعيده `fn_retention_policy()`
- [ ] 7.12 `[قراءة]` **قياس A8:** على Supabase المحلي في CI، حذف كائن صورة بواجهة Storage بمفتاح الخدمة ثم طلب رابط موقّع له ⇒ `404`؛ ويُدوَّن أن حذف صف `storage.objects` من SQL لا يزيل الملف (تأكيد سبب التصميم)
- [ ] 7.13 **اختبارات pgTAP فاشلة** (دور `foumn_app`، ملف `100`): `fn_retention_policy()` تعيد القيم المعتمدة؛ `fn_retention_purge(p_now)` يحذف الصف الأقدم من العتبة بيوم ويُبقي الأحدث منها بيوم لكل من الجداول الثلاثة، لا يمسّ جدولاً آخر، يعمل بهوية `system:cron:foumn_retention` ويكتب حدث تدقيق بالأعداد فقط، ودور التطبيق لا ينفّذه مباشرة، ودفعة ≤ 1000؛ `fn_retention_photo_candidates` تستثني صور المهام `disputed` أو ذات الاعتراض المفتوح؛ `fn_retention_mark_photos_purged` تُعلّم ولا تحذف
- [ ] 7.14 تنفيذ `085_function_retention.sql` (الدوال الأربع + العمود إن لزم + استثناء الحذف من الجداول الإلحاقية بنمط `fn_grant_row_write` لا بتعطيل المشغّل) + إدخال `foumn_retention` (نوع `sql`، يومياً قبل الفجر بتوقيت الرياض) و`foumn_retention_photos` (نوع `http` `/api/cron/retention`) في سجل `060` + `npm run supabase:migrations --workspace=@foumn/db` — بمراجعة `foumn-rls-guardian`؛ تحقق: `npm run test:rls --workspace=@foumn/db` كود 0، وحارس الانجراف نظيف
- [ ] 7.15 **اختبار تكامل فاشل** ثم تنفيذ `/api/cron/retention` (محمي بـ`CRON_SECRET`): مهمة بصور ← `fastForward` 13 شهراً ← نداء المسار ⇒ الرابط الموقّع يردّ `404` والصف موسوم، وصور مهمة معترَض عليها سليمة، وفشل حذف كائن مفتعل ⇒ الصف بلا وسم ويظهر في `fn_health_snapshot()` (لا مخرج صامت)
- [ ] 7.16 **إغلاق التبعيات:** طلب من 0006 و0010 و0013 (عبر المنسّق) حذف تقليمهم/تنظيفهم الفرعي أو الإحالة إلى هذه الوظيفة؛ حذف `TASK_PHOTO_RETENTION_MONTHS` من `.env.example` (اختبار الجرد 6.2)؛ تصنيف `auth_events` و`calendar_sync_runs` و`whatsapp_inbound` في `table-classes.json` (4.2)؛ وسطر الاحتفاظ في `00-runbook-first-month.md` — تحقق: `grep -rn "TASK_PHOTO_RETENTION_MONTHS" .` لا يعيد شيئاً

## 8. بيانات التجربة، دليل التشغيل، وبوابات الإطلاق `[C]`

- [ ] 8.1 **اختبار فاشل:** Zod لـ`pilot-manifest.ts`: شريكان، 8 مضيفين، 20 وحدة، حيّان، كل أوضاع الدخول الأربعة
  والملاءات والمصدران لوحدتين على الأقل، وحدات كل حيّ ≥ 6، لا حقل ضيف إطلاقاً — ثم التنفيذ و
  `pilot/pilot-manifest.example.json` (وهمي) و`pilot/pilot-manifest.local.json` في `.gitignore`
- [ ] 8.2 `load-pilot` عبر مسارات 0010/0015 (Q-C) مع `--dry-run` افتراضي؛ اختباره في CI على المانيفست الوهمي
  ثم تشغيل G-scenario عليه (تعمل المهام المولَّدة)
- [ ] 8.3 `[اسأل]` الحيّان والشريكان (Q4) من المؤسس ⇒ `pilot-manifest.local.json` (خارج git) ⇒ تحميل على الحيّ بعد المسح
- [ ] 8.4 **اختبارات فاشلة** لـ`launch-gates.mjs` (اتصال/جلب محقونان): كل بوابة ⛔/❌/✅ بكود خروج صحيح؛ بوابة لم تُفحَص ⇒
  كود 1 لا 0؛ لا سرّ في المخرج؛ وبوابة «لا إشعار `pending` موجّه لنطاقَي أرقام البذر (`+96650000000x` و`+96650111111x`) ولا أقدم من عتبة» (4.9). ثم التنفيذ (design §10) و`docs/operations/03-launch-gates.md` (الجزء اليدوي)
  — يقيس A5
- [ ] 8.5 تحديث `00-runbook-first-month.md` (الأسبوع −1، يوم الإطلاق، الأسابيع 1–4، الحوادث، الإيقاف الطارئ، تدوير
  الأسرار، التراجع) على ما بُني فعلاً (0014)، و`02-pilot-metrics.md` (أمر التقرير + قواعد القرار)
- [ ] 8.6 `[اسأل]` الاختبار اليدوي للبند 2 من «جاهز»: جوال متوسط حقيقي بشبكة 3G وانقطاع أثناء مهمة — تقرير مع لقطات
- [ ] 8.7 أسبوع الاستخدام الداخلي ببيانات بذر واقعية (البند 4 من «جاهز»): قبل المسح؛ سجل الأخطاء المنظَّم بلا أخطاء غير معالجة
  لسبعة أيام ⇒ يُلصق مخرج الاستعلام

## 9. التحقق والإغلاق

- [ ] 9.1 **كل أوامر «منجز» خضراء** — يُلصق المخرج:
  `npm run typecheck` (المتوقع: كل الحزم ناجحة، كود 0) · `npm run lint` (كود 0) · `npm run test` (كود 0، وعدد
  الاختبارات ≥ 474 + الجديد) · `npm run test:rls --workspace=@foumn/db` (كود 0) · `npm run build` (التطبيقان) ·
  `openspec validate --all --strict` · `openspec validate 0019-golden-path-pilot-readiness --strict`
- [ ] 9.2 **تحقق من اكتمال الخطوات:** `GOLDEN_PATH_COMPLETE=1 npx playwright test golden-path` ⇒ `1 passed` بكل الاثنتي عشرة
  خطوة (القسم 2)، ثم `--repeat-each=10` ⇒ `10 passed`؛ ويتحقق نفس البند من وجود مقابس الاختبار الخمسة بأسمائها ومحدّدات `data-testid` المطلوبة من 0011 و0012 (`grep -rn "worker-step|upload-queue-count|offer-accept|assign-worker-submit" apps/web/app apps/web/src` ⇒ كلها حاضرة)
- [ ] 9.3 معيار الثبات: آخر **20** تشغيلاً حاجباً على الفرع الأساسي خضراء بلا إعادة، و**5 ليالٍ** متتالية خضراء
  من الـsoak — رابط/قائمة التشغيلات في الإغلاق
- [ ] 9.4 **تطبيق على الحيّ بعد الموجة (القاعدة 23):** `provision:verify` + `test:rls` على الحيّ وتسجيل خاتمتيهما
- [ ] 9.5 `npm run launch:gates` على الحيّ ⇒ كود 0 (كل بوابة ✅)، والجزء اليدوي مُقرّ في `03-launch-gates.md`
- [ ] 9.6 **تحديث `PROGRESS.md` (M5 كاملاً):** تأشير البنود الأربعة بدليلها (الذهبي: رابط التشغيلات؛ الاستعادة:
  التقرير؛ التجربة: المانيفست المحمَّل وعدد الوحدات الحيّة؛ الحالات الثلاث: ساق `scenarios`)، تحديث صفّ M5 في اللوحة
  السريعة، إغلاق بوابتَي «بيانات البذر» و«phone_autoconfirm/SMS Hook» بإحالة إلى `launch:gates`، وسطر في «سجل التحديثات»
- [ ] 9.7 **`LESSONS.md`:** مُدخل لكل مفاجأة حقيقية (متوقَّع: `app.base_url` على BaaS، استعادة لا تعيد ما خارج
  القاعدة، `provision:verify` بعد المسح، سلوك `supabase start` على runner، تأخر جدولة GitHub) + سطر في «القواعد المستخلصة»
  (القاعدة 31+)؛ وتسجيل أي بند مؤجَّل (WebKit، الذهبي على الصورة المعبّأة، لوحة مقاييس كشاشة)
- [ ] 9.8 **إغلاق بنود 0001 المؤجَّلة الثمانية** (كل بند بدليله ثم تأشيره في `0001-monorepo-foundation/tasks.md`):
  1) `npm install` وقفل التبعيات مكوّت — `git ls-files package-lock.json` ⇒ المسار موجود ·
  2) محتوى صفحات `apps/web` وجلب بياناتها — `grep -rn "dev-data" apps/web/app apps/web/src` ⇒ لا استيراد (0011–0018) ·
  3) النسخ الاحتياطي/PITR موثّق ومُختبَر — 5.10 ·
  4) `docs/decisions/` ADRs فردية — قائمة ADRs المضافة عبر M1–M5 بما فيها ADR 0019 ·
  5) محتوى `docs/operations/` — `00`–`05` موجودة ومحدّثة ·
  6) منطق تجاري عامل (iCal، دوران، توزيع، PWA، فوترة، تحويلات، إشعارات) — 0006–0018 مؤرشفة/مدموجة ·
  7) السيناريو الذهبي يمرّ في CI — 9.2 و9.3 ·
  8) شاشة Stitch واحدة على الأقل منفَّذة — `grep -l "implemented" design/stitch/*/*/spec.md` ⇒ ≥ 1
- [ ] 9.9 تصحيح فقرة «النسخ الاحتياطي مسؤوليتنا» القديمة في `openspec/project.md` (تسبق قرار BaaS) بإحالة إلى
  `04-restore-drill.md` — `openspec validate --all --strict` يبقى أخضر
- [ ] 9.10 **مراجعة شاملة للفرع** بـ`specialized-codebase-archaeologist` (القاعدة 22، قراءة فقط): يُعطى قائمة الملفات
  المتغيّرة وتنبيهاً أن ما عداها قد يكون عمل وكلاء إخوة؛ ويُركَّز على: خارج النطاق (مسّ منتج غير الثلاثة المسموحة)،
  أدوات التحقق (هل تفشل فعلاً؟ — يُجرَّب كل حارس بطفرة)، الحالة المشتركة (`ci.yml`، `playwright.config.ts`، `package.json`).
  تُعالَج النتائج الحرجة والمتوسطة قبل الدمج
- [ ] 9.11 **البوابة الأخيرة:** `testing-reality-checker` بحزمة أدلة (مخرجات 9.1–9.5، تقرير الاستعادة، تقرير المقاييس
  التجريبي، قائمة التشغيلات) — القرار الافتراضي «NEEDS WORK» ولا يُؤرشف التغيير قبل «READY»
- [ ] 9.12 الأرشفة: `/opsx:archive 0019-golden-path-pilot-readiness` بعد الدمج وتحقق من نشر كرانل لـ`apps/web` (القاعدة
  30: قارن `GET /applications/<id>/deployments` ولا تستنتج)، ثم `/opsx:archive 0001-monorepo-foundation` (مكتمل البنود) —
  `skip_specs` فلا طيّ؛ ثم `openspec validate --specs --strict` وسطر مؤرَّخ في «سجل التحديثات»

## توجيه الوكلاء

> قواعد الإطلاق (`AGENTS.md`): **Sonnet، الجهد High** لكل وكيل بناء · مالك واحد لكل مسار · وكلاء يكتبون ملفات
> مصدرية بالتوازي ⇒ `isolation: worktree` ودمج المنسّق (القاعدة 17) · لا `npm install` من وكيل فرعي · لا وكيل يتصل
> بالنسخة الحيّة (التطبيق عليها للمنسّق بعد كل موجة — القاعدة 23). ملفات **مشتركة بمالك متسلسل** (لا تُلمس بالتوازي):
> `ci.yml`، `playwright.config.ts`، `eslint.config.mjs`، `package.json`، `PROGRESS.md`، `LESSONS.md`.

| القسم | الوكيل (المعرّف في `.claude/agents/`) | المسار الذي يملكه |
|---|---|---|
| 1، 2 (الهيكل، سجل الخطوات، المصانع، الوهميّات، الـsoak) | `testing-test-automation-engineer` | `apps/web/e2e/**`، `playwright.config.ts`، `eslint.config.mjs` (قاعدة e2e) |
| 1.2، 1.11، 1.14، 6.5، 7.5 (سير العمل والبناء) | `engineering-devops-automator` | `.github/workflows/*`، `scripts/ci/*`، `Dockerfile.web` |
| 1.8–1.9 (مسارا الصحة وعلامة التهجين) | `engineering-frontend-developer` / `engineering-minimal-change-engineer` | `apps/web/app/api/health/**`، `app/[locale]/layout.tsx` (تغيير ضيّق) |
| 3 (الحالات الثلاث) | `testing-test-automation-engineer` (ويراجع `engineering-payments-billing-engineer` جانب الخصم/الرصيد) | `apps/web/e2e/scenarios/**` |
| 4 (مسح البذر) | `engineering-database-reliability-engineer` | `packages/db/scripts/{purge-seed,table-classes,provision}*` |
| 4.5، 7.3، 6.6 (أي لمس لـ`packages/db/sql` أو pgTAP) | `foumn-rls-guardian` | `packages/db/sql/*`، `packages/db/tests/pgtap/*`، `supabase/migrations` المولَّد |
| 5 (الاستعادة) | `engineering-database-reliability-engineer` (+ `engineering-sre` للقياس والتقرير) | `packages/db/scripts/restore-verify*`، `docs/operations/04-restore-drill.md` |
| 6 (النشر) | `engineering-devops-automator` (+ `security-secrets-credential-engineer` لجرد الأسرار ومراجعة فرع النشر) | `Dockerfile.web`، `deploy-web.yml`، `05-release-and-rollback.md` |
| 7.1–7.6 (الرصد) | `engineering-sre` (+ `engineering-backend-architect` للمسارات، `data-privacy-officer` للتنقيح) | `apps/web/src/lib/log.ts`، `instrumentation.ts`، `app/api/ops/**`، `ops-heartbeat.yml` |
| 7.11–7.16 (الاحتفاظ) | `engineering-backend-architect` (المسار والتكامل) + `foumn-rls-guardian` (SQL وسجل `060` واستثناء الجداول الإلحاقية) + `data-privacy-officer` (القيم 7.11) | `packages/db/sql/085_*`، `tests/pgtap/100_*`، `apps/web/app/api/cron/retention/**` |
| 7.7–7.10 (المقاييس) | `engineering-data-engineer` / `project-management-experiment-tracker` (قواعد القرار) | `packages/db/src/pilot-metrics.ts`، `pilot-report.mjs`، `02-pilot-metrics.md` |
| 8.1–8.3 (بيانات التجربة) | `engineering-backend-architect` (+ `engineering-identity-access-engineer` للدعوات) | `pilot/**`، `packages/db/src/pilot-manifest.ts`، `load-pilot` |
| 8.4–8.5، 5.9، 6.3 (الوثائق) | `engineering-technical-writer` (+ `engineering-sre` لدليل الحوادث) | `docs/operations/**` |
| 9.10 (مراجعة الفرع الشاملة) | `specialized-codebase-archaeologist` (قراءة فقط) | — |
| 9.11 (البوابة الأخيرة) | `testing-reality-checker` | — |
| تتبّع التقدّم والمعالم | `project-management-project-shepherd` | `PROGRESS.md` (عبر المنسّق) |
