# AGENTS.md — تعليمات العمل لأي وكيل ذكاء اصطناعي في مستودع FoumN

> **هذا هو المرجع الوحيد** لتعليمات الوكلاء (معيار [agents.md](https://agents.md) — يقرؤه
> Codex وCursor وGemini وغيرها مباشرة). `CLAUDE.md` يستورده بسطر `@AGENTS.md` ويضيف ما يخصّ
> Claude Code وحده. **لا تنسخ قاعدة من هنا إلى ملف آخر** — أحِل إليها. (السبب: كانت هنا مرآة
> يدوية لـ`CLAUDE.md` فانجرفت النسختان معاً عن الواقع — القاعدتان 21 و25 في `LESSONS.md`.)
> ملف `AGENTS.md` أقرب داخل مجلد فرعي، إن وُجد، يغلب هذا الملف لذلك المجلد.

## ما هو FoumN

FoumN (فوم ان) **طبقة تشغيل الدوران** (turnover operations) للشقق المفروشة يومياً في
السعودية (السوق الأول: المدينة المنورة). يقرأ تقويم كل وحدة (جاذر إن / Airbnb عبر iCal)،
يحوّل كل مغادرة إلى مهمة تنظيف موثّقة بالصور، يوزّعها على **شريك أساسي ثابت** (شركة تنظيف
مرخّصة) مع احتياطي، يضيف حقيبة مستهلكات اختيارية، يصدر فاتورة واحدة شاملة الضريبة للمضيف،
ويسوّي مستحقات الشركاء أسبوعياً. أربعة أدوار: **مضيف** (host)، **شريك** (partner)، **عامل**
(worker)، **عمليات** (ops). السياق الكامل: `openspec/project.md` · الحالة الآن: `PROGRESS.md`
(ابدأ بـ«اللوحة السريعة») · الدروس: `LESSONS.md` (ابدأ بـ«القواعد المستخلصة»).

## الأوامر

```bash
npm run dev                                   # كل التطبيقات عبر turbo (landing على 3001)
npm run typecheck                             # tsc --noEmit — 7 حزم
npm run lint                                  # eslint — 7 حزم، يفرض الخصائص المنطقية
npm run test                                  # vitest — كل الحزم
npm run test --workspace=@foumn/core          # حزمة واحدة (core|db|ui|i18n|web|landing)
npm run test:rls --workspace=@foumn/db        # pgTAP بدور foumn_app الأقل صلاحية (DIRECT_URL أولاً، وإلا DATABASE_URL)
npm run test:e2e --workspace=@foumn/web       # Playwright
npm run build                                 # next build للتطبيقين
npm run provision:verify                      # الاختبارات الأمنية الخمسة على النسخة الحيّة
npm run supabase:migrations --workspace=@foumn/db  # يعيد توليد supabase/migrations من packages/db/sql
npm run db:up && npm run db:seed              # Postgres محلي (docker compose) + بذر عبر دوال الانتقال
openspec validate <change-id> --strict        # فحص تغيير OpenSpec (CLI ≥ 1.15)
```

- `drizzle-kit push` يطلب طرفية تفاعلية — في جلسة آلية استعمل `npm run generate
  --workspace=@foumn/db` ثم طبّق الهجرة المولَّدة وكوّتها.
- **«منجز» = typecheck + lint + test خضراء محلياً**، ولأي مسّ بـ`packages/db/sql` أو RLS:
  `test:rls` أخضر أيضاً. الدليل هو المخرج نفسه، لا الانطباع.

## الثوابت غير القابلة للتفاوض

1. **العربية أولاً، RTL أولاً.** `dir="rtl"` افتراضي، اللغة الافتراضية `ar`. الأردية
   للعامل فقط بالإضافة للعربي والإنجليزي؛ المضيف والشريك عربي فقط في الـ MVP.
2. **خصائص CSS منطقية فقط.** `ms-*` `me-*` `ps-*` `pe-*` `start-*` `end-*` — ممنوع نهائياً
   `ml-*` `mr-*` `pl-*` `pr-*` `left-*` `right-*` `text-align:left/right`. مفروض بـ ESLint.
3. **الأسعار بالهللة، شاملة الضريبة.** كل مبلغ integer بالهللات، والضريبة 15% محسوبة داخل
   السعر المعروض دائماً، لا تُضاف لاحقاً.
4. **Asia/Riyadh لكل حساب نافذة.** أي نافذة زمنية أو slack أو مهلة SLA يمر عبر
   `packages/core/src/time/riyadh.ts` و`sla-calendar.ts` — لا حساب توقيت يدوي متفرق.
5. **لا بيانات ضيوف أبداً.** لا اسم ولا هاتف ولا بريد ضيف يُخزَّن. وصف iCal يُخزَّن hash
   فقط (Airbnb يضع فيه رابط الحجز وآخر 4 أرقام هاتف).
6. **الكتابة عبر دوال قاعدة البيانات، لا UPDATE مباشر.** تغيير حالة المهمة أو سعرها يمر
   عبر دوال RPC في `packages/db/sql` تتحقق من الحالة السابقة وتسجّل في `task_events`. سياسات
   RLS تمنع أي UPDATE مباشر من العميل على الحالة أو السعر — مُختبَر بـ pgTAP.
7. **RLS هو حد العزل، لا الكود.** سياسة لكل دور (`host_owner`, `partner_admin`, `worker`,
   `ops`). كل معاملة تُفتح بصلاحيات المستخدم (`app.role`/`app.user_id`/`app.org_id` عبر
   `SET LOCAL`، أو `auth.uid()` احتياطاً عبر `current_app_user()`). مسار الطلبات يتصل بدور
   `foumn_app` لا بالمالك — حارس إقلاع يرفض أي اتصال معفى من RLS.

## البنية (Stack)

منتجان من **كرانل**، لا تخلط بينهما (التفاصيل والقيود المُقاسة: `infra/cranl/CONSTRAINTS.md`):

- **CranL Applications** — `Dockerfile` الجذر يبني **`@foumn/landing`** اليوم (كرانل تقرأ ملف
  الجذر وحده)؛ `apps/web` له `Dockerfile.web` ولم يُنشر بعد. كرانل تحقن
  **`PORT=3000`** (مُقاس على الحساب — ليس 80). لا أقراص دائمة، 4 غيغابايت على Pro — لذا خطة
  التطبيق الثقيل: البناء على GitHub Actions وسحب الصورة من GHCR (`CONSTRAINTS.md` قيد 3).
- **CranL BaaS** — **Supabase مُدارة بالكامل** داخل المملكة (Postgres 17 + Auth/GoTrue +
  Storage). النسخ الاحتياطي والترقيات مُدارة من كرانل (الافتراض A10). `postgres` هناك
  ليس superuser: لا GUC بنطاق الدالة، المتاح `set_config(..., true)` فقط.

المصادقة: جوال + OTP عبر **Send SMS Hook** إلى بوابة سعودية (Unifonic/Msegat) — لا مزوّد
GoTrue الافتراضي (H9). الجدولة: `pg_cron` (متاح على النسخة). Next.js 16 (App Router) +
TypeScript **5.9.3** + Tailwind 4 + Drizzle + next-intl + Zod + react-hook-form + Serwist
+ Vitest + Playwright + pgTAP. الإصدارات الدقيقة في كل `package.json` — **لا ترفع/تخفض
إصداراً بلا سبب موثّق في `LESSONS.md` وتغيير OpenSpec**.

## خريطة المستودع

```
apps/web        @foumn/web      تطبيق Next.js واحد، route groups: (host)(partner)(worker)(ops)
apps/landing    @foumn/landing  الموقع التسويقي (Phosphor duotone + Motion — استثناء موثّق)
packages/core   @foumn/core     منطق نطاق نقي: ical, turnover, dispatch, sla, pricing, state machine
packages/db     @foumn/db       Drizzle schema + SQL خام (RLS, functions, triggers) + pgTAP
packages/ui     @foumn/ui       مكوّنات React مشتركة + tokens.css (TaskCard, StatusBadge, WorkerCard…)
packages/i18n   @foumn/i18n     رسائل ar/en/ur
packages/config @foumn/config   tsconfig/eslint/tailwind مشتركة
supabase/migrations             مولَّدة من packages/db/sql — حارس CI يفشل عند الانجراف؛ لا تحرّرها يدوياً
design/         بوابة Google Stitch (design/README.md) — DESIGN.md في الجذر هو نظام التصميم
openspec/       config.yaml · project.md · WORKFLOW.md · specs/ · changes/
docs/           موجز المنتج، ADRs (docs/decisions/)، دليل التشغيل، SETUP-WINDOWS.md
infra/cranl/    CONSTRAINTS.md — قيود كرانل المُقاسة (المرجع لأي ادّعاء عن المنصّة)
.claude/        skills/ · agents/ (INDEX.md) · commands/ — راجع .claude/README.md للنسخ المثبّتة
```

الحزم الداخلية بلا خطوة بناء — `exports` تشير لملفات `.ts` مباشرة. لا تُضف `tsup`/`build`.

## سير العمل

1. **ميزة جديدة (لا إصلاح صغير) ⇒ تغيير OpenSpec أولاً** — `/opsx:propose` عبر مهارة
   `foumn-openspec-flow` (أو `/newchange <slug>`). الميزة بلا تغيير = لا تُبنى. الصيغة في
   `openspec/WORKFLOW.md`. **تغييرات الـMVP 0006–0019 مكتوبة سلفاً** (تخطيط بلا كود):
   الترتيب والاعتماديات في `docs/product/04-mvp-change-map.md`، والقرارات D-1…D-17 وجدول
   ملكية كل دالة وملف SQL ورقم pgTAP في `docs/product/05-mvp-change-review.md` — **اقرأه
   قبل `/opsx:apply` لأي منها**، ولا تقرّر من جديد ما حسمه (القاعدة 31).
2. **TDD:** الاختبار الفاشل قبل كود التنفيذ. لا اختبار بعد الكود «للتوثيق».
3. **الدليل قبل الادّعاء:** شغّل أوامر التحقّق وانقل مخرجها قبل قول «انتهى».
4. **حدّث `PROGRESS.md`** عند أي تحرّك ذي معنى (اللوحة السريعة أولاً)، و**أضف إلى
   `LESSONS.md`** عند أي مفاجأة — مُدخل + سطر في «القواعد المستخلصة».
5. **تغيير بأكثر من موجة ⇒ مراجعة شاملة للفرع** قبل الدمج (القاعدة 22).
6. **شاشة Stitch لا تُنفَّذ إلا بحالة `approved`** في `spec.md` الخاص بها
   (`design/stitch/<role>/<screen-id>/`، دورة الحياة `00-inbox → draft → approved → implemented`):
   اقرأ `spec.md` كاملاً أولاً (هو العقد، والصورة/HTML مرجع بصري) · طابق كل hex مع توكن
   `--fn-*` (`design/tokens/foumn-tokens.json`) · حوّل كل خاصية فيزيائية في HTML المُصدَّر إلى منطقية (Stitch لا يعرف أننا RTL) ·
   أعِد استعمال `@foumn/ui` · ضع الشاشة في مسارها من `DESIGN.md` · ثم غيّر الحالة إلى
   `implemented`. التفصيل في `design/README.md`.

## الحدود

**✅ دائماً**
- خصائص منطقية، وتوكنز `--fn-*` من `DESIGN.md` — لا hex خام، لا spacing خارج السلّم.
- نصوص الواجهة من `@foumn/i18n`، لا عربي مُضمَّن في `.tsx`.
- مكوّن `@foumn/ui` موجود قبل بناء جديد.
- اختبار pgTAP بدور `foumn_app` مع أي تغيير سياسة أو دالة.
- مُدخل `LESSONS.md` حين يتبيّن أن وثيقة أو افتراضاً كان خاطئاً.

**⚠️ اسأل أولاً**
- إضافة/ترقية تبعية، أو `npm install` على المستوى المركزي.
- أي أمر يكتب على **النسخة الحيّة** (`provision`، `sql`/`apply-sql`، `db:seed` موجّهاً إليها). القراءة (`provision:verify`) مسموحة.
- `git push`، فتح PR، النشر على كرانل، تعديل `.github/workflows/`.
- حذف ملفات أو تغيير مسار في خريطة المستودع.

**🚫 أبداً**
- `npm install`/`npm add` من وكيل فرعي (يكسر `package-lock.json` بالتوازي).
- تكويت أسرار أو `.env` — المسموح `.env.example` بقيم وهمية فقط.
- تخزين بيانات ضيف، أو UPDATE مباشر على حالة/سعر مهمة، أو اتصال بدور المالك في مسار طلب.
- تعديل `openspec/specs/*` مباشرة لتغيير سلوك، أو إعادة إنشاء `openspec/AGENTS.md`
  (`openspec init` يحذفه — الملف صار `openspec/WORKFLOW.md`).
- تعديل الملفات المورَّدة محلياً: وكلاء `.claude/agents/{business,design,engineering,ops,product,quality,security}/`،
  مهارات Superpowers، `ui-ux-pro-max`، و`openspec-*` المولَّدة — راجع `.claude/README.md`.
- `--no-verify` أو تعطيل حارس/اختبار ليصير البناء أخضر.

## Git

- **الفرع الأساسي `claude/foumn-monorepo-setup-4uurcu`** هو الفرع الوحيد الدائم على GitHub،
  و**لا يُعاد تسميته** (تطبيق كرانل مربوط باسمه — `CONSTRAINTS.md` قيد 9). **كل دمج فيه ينشر
  الصفحة التسويقية فوراً** (القاعدة 30): إذن الدمج إذن نشر.
- فرع لكل عمل: `claude/<slug>`. لا كوميت على الفرع الأساسي مباشرة — PR ثم دمج، ثم يُحذف
  الفرع وشجرة عمله بعد التحقّق أنه مدموج.
- رسالة الكوميت: `type(scope): وصف عربي قصير` — `feat` `fix` `docs` `chore` `build`
  `refactor` `test`، والنطاق اسم الحزمة أو `openspec`/`landing`/`db` (راجع `git log`).
- تغيير OpenSpec واحد لكل PR قدر الإمكان، ويُذكر رقمه في العنوان أو الوصف.

## المهارات (`.claude/skills/`)

المهارات كلها في `.claude/skills/` — **اقرأها من هناك أياً كانت أداتك**. `.agents/skills/`
(ما يقرؤه Codex وأدوات `npx skills`) يُتتبَّع منه مرآتا `supabase*` فقط بحارس انجراف في CI؛
أي نسخة أخرى فيه نسخة محلية قديمة مُستثناة في `.gitignore` (القاعدة 32).

| الموقف | المهارة |
|---|---|
| بداية أي مهمة | `using-superpowers` — اكتشاف المهارة المناسبة قبل أي فعل |
| فكرة/ميزة قبل الكود | `brainstorming` ← `foumn-openspec-flow` (`/opsx:propose`) ← `writing-plans` |
| التنفيذ | `test-driven-development` · `subagent-driven-development` أو `executing-plans` · `dispatching-parallel-agents` |
| خلل أو فشل غير متوقع | `systematic-debugging` |
| قبل ادّعاء الانتهاء | `verification-before-completion` |
| المراجعة | `requesting-code-review` · `receiving-code-review` |
| إنهاء فرع | `finishing-a-development-branch` · `using-git-worktrees` |
| واجهة أو CSS | `foumn-arabic-ui` (RTL، الأرقام، الخطوط) + `ui-ux-pro-max` (قواعد UX والوصولية) |
| قاعدة بيانات | `supabase-postgres-best-practices` · `supabase` |
| صحة الريبو | `foumn-watchtower` (`/watchtower`) |
| جلسة وكيل ساءت | `diagnosing-superpowers` |

**`ui-ux-pro-max` يقترح ألواناً وخطوطاً عامة — لا تعتمدها.** الهوية محسومة في `DESIGN.md`؛
استعمل المهارة لقواعد UX والوصولية والأنماط وفحص ما قبل التسليم فقط. سكربت البحث:
`python ".claude/skills/ui-ux-pro-max/scripts/search.py" "<query>" --domain ux`
(لا تستعمل `python -I` — يكسر استيراده الداخلي).

## الوكلاء (`.claude/agents/` — الفهرس الكامل وجدول التوجيه: `INDEX.md`)

| القسم | استخدمه لـ |
|---|---|
| `foumn/` | المالكون المحليون: `foumn-rls-guardian` · `foumn-turnover-engineer` · `foumn-worker-ux-agent` · `foumn-stitch-implementer` |
| `engineering/` | كل كود التطبيق: backend, frontend, db, i18n, payments, identity, devops |
| `design/` | نظام التصميم، تنفيذ Stitch، بوابة `design-ui-finish-gate-reviewer` |
| `quality/` | **`specialized-codebase-archaeologist` — المراجع المعتمد للفرع كله قبل الدمج**، الاختبارات، الوصولية، الأداء |
| `security/` | PDPL، أمن التطبيق، `security-ai-generated-code-auditor` لكود الوكلاء |
| `business/` `ops/` `product/` | التسعير والضرائب والتسويق · إدارة المشروع والتشغيل · الأولويات والبحث |

| نوع المهمة | الوكيل |
|---|---|
| مخطط قاعدة بيانات، RLS، دوال SQL | `foumn-rls-guardian` · `engineering-database-reliability-engineer` · `engineering-backend-architect` |
| iCal، الدوران، التوزيع، SLA (`packages/core`) | `foumn-turnover-engineer` · `engineering-senior-developer` |
| واجهات Next.js وRTL | `engineering-frontend-developer` · `engineering-i18n-engineer` · `foumn-worker-ux-agent` (العامل) |
| تنفيذ تصميم Stitch | `foumn-stitch-implementer` ← `design-ui-finish-gate-reviewer` قبل `implemented` |
| تسعير نقي (`packages/core/pricing`) | `engineering-backend-architect` · `engineering-senior-developer` |
| فوترة وضريبة وتحويلات شركاء | `engineering-payments-billing-engineer` |
| هوية ومصادقة وأدوار | `engineering-identity-access-engineer` |
| إصلاح محصور بلا توسيع نطاق | `engineering-minimal-change-engineer` |
| مراجعة PR · **المراجعة الشاملة للفرع** | `engineering-code-reviewer` · **`specialized-codebase-archaeologist`** |
| تدقيق أمني لكود مولَّد | `security-ai-generated-code-auditor` + `foumn-rls-guardian` |
| وصولية / أداء / E2E | `testing-accessibility-auditor` · `testing-performance-benchmarker` · `testing-test-automation-engineer` |
| خصوصية وامتثال PDPL | `data-privacy-officer` |
| تتبّع التقدّم والمعالم | `project-management-project-shepherd` |

قواعد إطلاق الوكلاء الفرعيين:
1. **النموذج Sonnet، الجهد High** لكل وكيل متخصص يُطلَق لمهمة بناء حقيقية.
2. **مالك واحد لكل مسار.** كل وكيل يكتب فقط الملفات المذكورة صراحة في مهمته.
3. **وكلاء يكتبون ملفات مصدرية بالتوازي ⇒ `isolation: worktree` لكلٍّ منهم**، والدمج على
   المنسّق (القاعدة 17). والمراجِع يُعطى قائمة ملفات منفّذه صراحةً.
4. أي وكيل يحتاج ملفاً خارج نطاقه يذكره في تقريره بدل كتابته.
5. لا وكيل يتصل بالنسخة الحيّة؛ المنسّق يطبّق ويقيس بعد كل موجة (القاعدة 23).

## المفردات المعيارية (حرفياً في كل مكان)

| الفئة | القيم |
|---|---|
| حالات المهمة (المسار السعيد) | `scheduled → offered → accepted → en_route → in_progress → completed → verified → billed` |
| حالات جانبية | `escalated` `cancelled` `disputed` + علامة `pending_upload` (boolean) |
| أنواع المهمة | `turnover` `deep` `reclean` `manual` |
| وضع الدخول | `reception` `lockbox` `smart_lock` `handover` |
| وضع الملاءات | `host_stock` `partner_laundry` `none` |
| نوع الوحدة | `studio` `1br` `2br` `3br` |
| نوع الشريك | `network` `private` |
| الأدوار | `host_owner` `partner_admin` `worker` `ops` |
| مراحل الصور | `before` `after` `issue` `kit` `linen` |

## قبل أن تكتب كوداً

- [ ] تغيير OpenSpec لهذه الميزة موجود و`openspec validate --strict` يمرّ؟
- [ ] الاختبار الفاشل مكتوب أولاً؟
- [ ] كل خاصية CSS منطقية، وكل لون توكن؟
- [ ] كل مبلغ integer بالهللة وشامل الضريبة؟
- [ ] كل حساب نافذة/مهلة عبر `packages/core/src/time` (Asia/Riyadh)؟
- [ ] الكتابة عبر RPC لا UPDATE مباشر، وسياسة RLS مُختبَرة بـ pgTAP بدور `foumn_app`؟
- [ ] مكوّن `@foumn/ui` موجود بدل بناء جديد؟
- [ ] `PROGRESS.md` / `LESSONS.md` سيُحدَّثان مع الكوميت؟
