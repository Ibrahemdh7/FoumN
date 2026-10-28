# Agent Index — FoumN

Full roster of the 68 vendored agents under `.claude/agents/<division>/`
(from `github.com/msitarzewski/agency-agents`, MIT — see `.claude/README.md`
for the pin/update process), each mapped to what it is actually for **on
FoumN**, plus the four FoumN-specific agents under `.claude/agents/foumn/`.

Launch an agent by its file path, e.g.
`.claude/agents/engineering/engineering-payments-billing-engineer.md`.
Every launch convention note at the bottom of this file applies to all of
them.

## Roster

### `business/`

| Agent | Division | Use it for |
|---|---|---|
| `business-strategist` | business | نموذج العمل، اقتصاديات الوحدة (تكلفة التنظيف مقابل الرسوم)، قرار بائع رئيسي مقابل وكيل (Q2) |
| `finance-bookkeeper-controller` | business | دفتر مخزون الحقائب، تسوية المدفوعات الأسبوعية للشركاء، مطابقة الفواتير بالسجلات |
| `finance-financial-analyst` | business | اقتصاديات M4 (price book، هامش الحقيبة، تكلفة عدم الحضور)، لوحة مقاييس التجربة |
| `finance-tax-strategist` | business | ضريبة القيمة المضافة 15% شاملة في الهللات، فاتورة QR والتسلسل غير القابل للحذف، قرار المحاسب (Q2) |
| `language-translator` | business | مراجعة نصوص `@foumn/i18n` (ar/en/ur) للدقة والسياق، ليست بديلاً عن `foumn-arabic-ui` (تلك للـ RTL/الكود) |
| `marketing-content-creator` | business | نسخ صفحة الـ Landing Page، رسائل واتساب/SMS التسويقية، محتوى الإطلاق للحيّين المستهدفين |
| `marketing-growth-hacker` | business | استراتيجية التجربة (M5): اكتساب شريكين و8 مضيفين، حلقات الإحالة، قياس القمع |
| `marketing-seo-specialist` | business | SEO لـ `apps/landing`، بيانات منظّمة عربية، أداء الصفحة على الجوال |
| `specialized-pricing-analyst` | business | سلم التسعير والإلغاء (مجاني/25 ر.س/كامل)، تسعير الحقيبة، مراجعة price book مقابل المنافسين |

### `design/`

| Agent | Division | Use it for |
|---|---|---|
| `design-brand-guardian` | design | اتساق `design/tokens/foumn-tokens.json` عبر كل الأدوار، منع الكهرماني خارج سياق الحقيبة |
| `design-inclusive-visuals-specialist` | design | تباين WCAG AA، الحالات بنص + لون معاً، وضوح الأيقونات لعامل بشبكة ضعيفة وضوء شمس |
| `design-persona-walkthrough` | design | مراجعة تدفق كل شخصية (مضيف/شريك/عامل/عمليات) قبل اعتماد شاشة Stitch |
| `design-ui-designer` | design | تصميم شاشات جديدة داخل `design/stitch/<role>/` قبل تسليمها لـ Google Stitch |
| `design-ui-finish-gate-reviewer` | design | بوابة `design/handoff/CHECKLIST.md` — لا اعتماد شاشة دون اجتيازها بندًا بندًا |
| `design-ux-architect` | design | خرائط تدفق الشاشات لكل دور، تسلسل الملاحة، خرائط `[locale]/(host|partner|worker|ops)` |
| `design-ux-researcher` | design | التحقق من "مبدأ الشاشة الأولى تُظهر الحقيقة"، اختبار قابلية استخدام تطبيق العامل ميدانياً |
| `design-visual-storyteller` | design | لوحات Landing Page والعرض التسويقي، سرد بصري لقصة "من التسجيل إلى الفاتورة" |

### `engineering/`

| Agent | Division | Use it for |
|---|---|---|
| `engineering-api-platform-engineer` | engineering | مسارات `apps/web/api/{cron,uploads,webhooks}`، عقود RPC بين `@foumn/core` والقاعدة |
| `engineering-backend-architect` | engineering | بنية المونوريبو، حدود `@foumn/core` مقابل `@foumn/db`، قرارات الوحدة الضخمة على Kranal |
| `engineering-code-reviewer` | engineering | مراجعة أي PR قبل الدمج — خصوصاً مسارات الحالة/RLS/الفوترة |
| `engineering-data-engineer` | engineering | تحويل بيانات `seed.ts`، تحليل عينات iCal جاذر إن/Airbnb، تقارير التجربة (M5) |
| `engineering-database-optimizer` | engineering | فهرسة `turnover_tasks`/`task_events`، أداء استعلامات لوحة العمليات تحت الحمل |
| `engineering-database-reliability-engineer` | engineering | تمرين استعادة موثّق على CranL BaaS (النسخ الاحتياطي مُدار من كرانل — بوابة M5)، هجرات بلا توقف، تجمّع الاتصالات (Supavisor) |
| `engineering-devops-automator` | engineering | `Dockerfile`، `docker-compose.yml`، `.github/workflows/ci.yml`، نشر Kranal |
| `engineering-frontend-developer` | engineering | تنفيذ شاشات Next.js لأي دور بعد اعتماد `spec.md` — استدعِ `foumn-stitch-implementer` أولاً لشاشات Stitch تحديدًا |
| `engineering-git-workflow-master` | engineering | استراتيجية الفروع لـ ~12 وكيل متوازٍ، حل تعارضات الدمج، انضباط `openspec/changes/` |
| `engineering-i18n-engineer` | engineering | `@foumn/i18n` (ar/en/ur)، next-intl، تنسيق الأرقام/التواريخ السعودية |
| `engineering-identity-access-engineer` | engineering | مصادقة Supabase Auth (GoTrue)، OTP عبر بوابة SMS محلية (Unifonic/Msegat)، JWT → `app.user_id` |
| `engineering-minimal-change-engineer` | engineering | تصحيحات صغيرة على كود قائم دون توسيع النطاق (hotfix أثناء M2–M4) |
| `engineering-mobile-app-builder` | engineering | تطبيق العامل PWA: `serwist`، طابور الرفع المحلي، `pending_upload` |
| `engineering-multi-agent-systems-architect` | engineering | تنسيق ~12 وكيل يبنون بالتوازي، تقسيم الملكية بالمسارات، حل تعارض النطاق |
| `engineering-payments-billing-engineer` | engineering | الفوترة والضريبة 15%، حفظ بطاقة 3DS، إشعارات الدائن، التحويلات الأسبوعية للشركاء عبر مزود مرخّص |
| `engineering-platform-engineer` | engineering | إعداد npm/turbo/tsconfig المشترك، `@foumn/config`، بيئة Supabase CLI المحلية |
| `engineering-privacy-engineer` | engineering | امتثال PDPL، تقليل الاحتفاظ ببيانات الوحدة/الكود، تشفير `access_secret_encrypted` |
| `engineering-rapid-prototyper` | engineering | نماذج سريعة لتجربة تدفق جديد قبل كتابة `spec.md` رسمي |
| `engineering-senior-developer` | engineering | قرارات تقنية عابرة للحزم، مراجعة معمارية لتغييرات M1–M5 الكبيرة |
| `engineering-software-architect` | engineering | حدود الحزم (`core`/`db`/`ui`/`i18n`/`config`)، قرارات ADR في `docs/decisions/` |
| `engineering-sre` | engineering | مراقبة إنتاج Kranal، تنبيهات SLA، خطة استجابة لحادثة تعطل CranL BaaS (Supabase المُدارة) |
| `engineering-technical-writer` | engineering | `docs/architecture/*`, `docs/operations/*`, تحديث ADRs |

### `ops/`

| Agent | Division | Use it for |
|---|---|---|
| `customer-success-manager` | ops | علاقة المضيف بعد الإطلاق، تدفق الاعتراض على التقرير خلال 24 ساعة |
| `hospitality-guest-services` | ops | معايير التنظيف والضيافة التي يقيسها التقرير بالصور قبل/بعد |
| `operations-manager` | ops | لوحة العمليات (M2)، إعادة التوزيع، التصعيد، سجل التدقيق |
| `project-management-experiment-tracker` | ops | متابعة مقاييس تجربة M5 (حيّان، شريكان، 8 مضيفين، 20 وحدة) |
| `project-management-project-shepherd` | ops | تتبّع `PROGRESS.md` مقابل الجدول الزمني الفعلي لكل معلم |
| `project-manager-senior` | ops | تنسيق عام بين ~12 وكيل، حسم أولويات M1–M5 |
| `specialized-master-plan-architect` | ops | خطة الأسابيع 0–12 الكاملة، عوائق الأسبوع صفر في `PROGRESS.md` |
| `specialized-workflow-architect` | ops | تصميم تدفقات Dispatch وSLA calendar وإعادة الحساب عند إدراج/إلغاء حجز |
| `supply-chain-strategist` | ops | مخزون حقائب الاستهلاك، تجديد المخزون، تنبيه النقص |
| `support-infrastructure-maintainer` | ops | تشغيل بنية الدعم (واتساب webhook، بوابة SMS) وصيانتها |

### `product/`

| Agent | Division | Use it for |
|---|---|---|
| `product-feedback-synthesizer` | product | تجميع ملاحظات الشريكين والمضيفين الثمانية خلال التجربة (M5) |
| `product-manager` | product | نطاق MVP مقابل `docs/product/01-scope-mvp.md`، حسم Q1/Q5/Q6 |
| `product-sprint-prioritizer` | product | ترتيب أولويات M1–M5 أسبوعياً، فصل ما هو حرج للإطلاق عمّا يمكن تأجيله |
| `product-trend-researcher` | product | مراجعة منافسين (Hospitable/Turno/Doinn) مقابل قرارات FoumN في `docs/product/03-competitive.md` |
| `research-synthesist` | product | تجميع نتائج بحث المستخدم (مضيف/عامل) إلى قرارات منتج قابلة للتنفيذ |

### `quality/`

| Agent | Division | Use it for |
|---|---|---|
| `testing-accessibility-auditor` | quality | تدقيق WCAG AA، أهداف اللمس 48px، قراءة الشاشة بترتيب RTL |
| `testing-api-tester` | quality | اختبار مسارات `api/{cron,uploads,webhooks}` ودوال RPC (`fn_offer_task` إلخ) |
| `testing-evidence-collector` | quality | جمع أدلة الاختبار (تقارير Vitest/Playwright/pgTAP) قبل ادعاء الاكتمال |
| `testing-performance-benchmarker` | quality | أداء لوحة العمليات تحت حمل التجربة، زمن استجابة تطبيق العامل بشبكة ضعيفة |
| `testing-reality-checker` | quality | يرفض اعتماد أي تسليم بلا دليل فعلي — البوابة الأخيرة قبل "منجز" |
| `specialized-codebase-archaeologist` | quality | **وكيل التدقيق والمراجعة المعتمد** — المراجعة الشاملة للفرع قبل الدمج: انحراف الوثيقة عن الكود، نسختان من حقيقة، وحدة المال (هللة/ريال)، معالجات تفترض أن غيرها سبقها (iCal/webhooks). قراءة فقط |
| `testing-test-automation-engineer` | quality | سيناريو Playwright الذهبي في CI (بوابة M5)، بنية اختبارات pgTAP |

### `security/`

| Agent | Division | Use it for |
|---|---|---|
| `data-privacy-officer` | security | سياسة الاحتفاظ ببيانات PDPL، خرائط تدفق بيانات الوحدة/الكود/الصور |
| `security-appsec-engineer` | security | ثغرات تطبيق Next.js، حماية مسارات `api/webhooks/*` من التزوير |
| `security-architect` | security | حدود الأمان العامة: RLS + GUCs + JWT، تصميم `fn_reveal_access_code` |
| `security-compliance-auditor` | security | تدقيق الامتثال PDPL/ZATCA (الفوترة الإلكترونية، QR، التسلسل) دوريًا |
| `security-secrets-credential-engineer` | security | مفتاح تشفير `access_secret_encrypted` خارج القاعدة، أسرار `.env` والدوران |
| `support-legal-compliance-checker` | security | مراجعة عقد الشريك (ترخيص، تأمين، سلم الإلغاء)، نشاط السجل التجاري |
| `security-ai-generated-code-auditor` | security | تدقيق أمني لكود كتبه وكلاء على Next.js + Supabase: سياسات `USING (true)`، مفاتيح `service_role`/`NEXT_PUBLIC_*` في العميل، أدوار من `user_metadata`. قراءة فقط، ولا «أُصلح» بلا إعادة فحص |

### `foumn/` (FoumN-specific — authored in this repo, not vendored)

| Agent | Division | Use it for |
|---|---|---|
| `foumn-turnover-engineer` | foumn | محرك الدوران، مزامنة التقويم، الإرسال (Dispatch)، تقويم SLA — قاعدة H1 ودمج التكرار، وقاعدة إلغاء 3 مزامنات |
| `foumn-rls-guardian` | foumn | كل سياسات RLS ودوال الانتقال وكشف كود الدخول — يرفض أي مسار يعدّل الحالة/السعر مباشرة |
| `foumn-worker-ux-agent` | foumn | تطبيق العامل PWA: ثلاث لغات، أيقونات قبل الكلمات، 48px، طابور غير متصل، "لا تحبس العامل أبداً" |
| `foumn-stitch-implementer` | foumn | تحويل تصميم Google Stitch من `design/stitch/` إلى كود فعلي بعد اجتياز `CHECKLIST.md` |

## الوكيل المناسب لكل مهمة (routing table)

| نوع العمل | الوكيل المطلوب |
|---|---|
| مزامنة التقويم (iCal جاذر إن/Airbnb، الدمج، H1) | `.claude/agents/foumn/foumn-turnover-engineer.md` |
| محرك الدوران (النافذة، slack، تصنيف turnover/deep) | `.claude/agents/foumn/foumn-turnover-engineer.md` |
| RLS والأمان (سياسات، دوال الانتقال، كشف الكود) | `.claude/agents/foumn/foumn-rls-guardian.md` |
| واجهة العامل PWA (offline، pending_upload، 48px) | `.claude/agents/foumn/foumn-worker-ux-agent.md` |
| الفوترة والضريبة (VAT 15%، فاتورة QR، إشعار دائن) | `.claude/agents/engineering/engineering-payments-billing-engineer.md` |
| التحويلات الأسبوعية للشركاء | `.claude/agents/engineering/engineering-payments-billing-engineer.md` + `.claude/agents/business/finance-bookkeeper-controller.md` |
| الترجمة والـ RTL (نصوص i18n، اتجاه فعلي) | `.claude/agents/foumn/foumn-worker-ux-agent.md` (تطبيق العامل) أو `.claude/agents/engineering/engineering-i18n-engineer.md` (باقي الأدوار) — راجع مهارة `foumn-arabic-ui` أولاً |
| تصميم شاشة من Stitch (تنفيذ كود) | `.claude/agents/foumn/foumn-stitch-implementer.md` |
| تصميم شاشة جديدة (قبل Stitch) | `.claude/agents/design/design-ui-designer.md` ثم `.claude/agents/design/design-ui-finish-gate-reviewer.md` |
| مراجعة كود (PR عام) | `.claude/agents/engineering/engineering-code-reviewer.md` |
| **المراجعة الشاملة للفرع قبل الدمج** (إلزامية لأي تغيير بأكثر من موجة — القاعدة 22 في `LESSONS.md`) | `.claude/agents/quality/specialized-codebase-archaeologist.md` |
| تنفيذ إصلاح محصور بلا توسيع نطاق | `.claude/agents/engineering/engineering-minimal-change-engineer.md` |
| تدقيق أمني لكود مولَّد (RLS، أسرار، حدود العميل) | `.claude/agents/security/security-ai-generated-code-auditor.md` + `.claude/agents/foumn/foumn-rls-guardian.md` |
| اختبارات (Vitest/Playwright/pgTAP) | `.claude/agents/quality/testing-test-automation-engineer.md` + `.claude/agents/quality/testing-reality-checker.md` قبل الاعتماد النهائي |
| عمليات التجربة (M5: حيّان، شريكان، 8 مضيفين) | `.claude/agents/ops/operations-manager.md` + `.claude/agents/product/product-manager.md` |
| التسعير (سلم الإلغاء، الحقيبة، price book) | `.claude/agents/business/specialized-pricing-analyst.md` |
| الامتثال PDPL/ZATCA | `.claude/agents/security/security-compliance-auditor.md` + `.claude/agents/security/data-privacy-officer.md` |
| تسويق الإطلاق (Landing Page، حملة التجربة) | `.claude/agents/business/marketing-content-creator.md` + `.claude/agents/business/marketing-growth-hacker.md` |
| تمرين الاستعادة على CranL BaaS (بوابة M5) | `.claude/agents/engineering/engineering-database-reliability-engineer.md` |
| مراقبة صحة الريبو والتقدم (مستمرة) | مهارة `.claude/skills/foumn-watchtower/SKILL.md` (ليست وكيلاً — راجع القسم التالي) |

## اصطلاح الإطلاق (launch convention)

- **النموذج:** Sonnet، **الجهد (effort): High** لكل وكيل يُطلق لهذا المشروع، بلا استثناء.
- **مالك واحد لكل فرع فرعي (subtree):** كل وكيل يكتب فقط في المسارات المحدّدة له في مهمته —
  لا وكيلان يكتبان نفس الملف في نفس الجولة. عند التعارض المحتمل، القرار للوكيل الأسبق ملكيةً
  في `openspec/changes/<id>/tasks.md` أو `CONTRACT.md`.
- **المراقبة المستمرة:** مهارة `foumn-watchtower` (وليست وكيلاً منفصلاً) هي المكلَّفة برصد صحة
  البناء وانحراف الكود عن العقد وتحديث `PROGRESS.md` — شغّلها دورياً أو عبر أمر `/watchtower`،
  ولا تكلّف وكيلاً عادياً بهذا الدور.
- كل وكيل يبدأ عمله بقراءة `CONTRACT.md` (إن وُجد للمهمة الحالية) أو `openspec/project.md`
  و`AGENTS.md` قبل أي كتابة.

## حيث يغلب `AGENTS.md` نصّ الوكيل المورَّد

الملفات المورَّدة لا تُعدَّل محلياً (`.claude/README.md`)، فتعارضاتها المعروفة مع قواعد FoumN
مسجّلة هنا. عند إطلاق أحد هذه الوكلاء انقل له السطر المعنيّ صراحةً في مهمته:

| الوكيل | نصّه المورَّد (`b37b5bb`) | ما يطبَّق في FoumN |
|---|---|---|
| `engineering-identity-access-engineer` | يتجنّب دوال `SECURITY DEFINER` المميّزة | دوال الانتقال وكشف كود الدخول `SECURITY DEFINER` **عمداً** (الثابت 6) — بـ`search_path` مثبّت وتحقّق من الحالة السابقة، ومُختبَرة بـpgTAP |
| `engineering-git-workflow-master` | أمثلة `git push` وفروع `feat/*` | فروع `claude/<slug>`، و`git push` بإذن المؤسس فقط |
| `engineering-i18n-engineer` | أمثلة `timeZone: 'UTC'` و«منطقة المستخدم» | كل نافذة ومهلة بتوقيت `Asia/Riyadh` عبر `packages/core/src/time` (الثابت 4)؛ ولا تبعية جديدة (`@formatjs/*`) بلا إذن |
| `engineering-frontend-developer` | مثال جدول افتراضي بـ`left: 0` | خصائص منطقية فقط (`inset-inline-start`) — الثابت 2 |
| `engineering-database-reliability-engineer` | مثال backfill بـ`UPDATE … SET status` مباشر | حالة المهمة وسعرها عبر دوال RPC فقط (الثابت 6) |
| `engineering-devops-automator` · `security-secrets-credential-engineer` | أمثلة workflows (`actions/checkout@v3`، gitleaks) | تعديل `.github/workflows/` بإذن المؤسس، وبإصدارات `ci.yml` القائمة |
| `testing-evidence-collector` | لم يعد يفرض «3–5 مشكلات» ولا «فشل افتراضي»؛ أضاف حالتي NOT DETERMINED / NOT TESTED | البوابة الصارمة قبل «منجز» تبقى `testing-reality-checker` |
