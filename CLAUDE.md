# CLAUDE.md — تعليمات العمل لـ Claude Code في مستودع FoumN

## ما هو FoumN

FoumN (فوم ان) هو **طبقة تشغيل الدوران** (turnover operations) للشقق المفروشة يومياً في
السعودية (السوق الأول: المدينة المنورة). يقرأ تقويم كل وحدة (جاذر إن / Airbnb عبر iCal)،
يحوّل كل مغادرة إلى مهمة تنظيف موثّقة بالصور، يوزّعها على **شريك أساسي ثابت** (شركة تنظيف
مرخّصة) مع شريك احتياطي، يضيف حقيبة مستهلكات اختيارية، يصدر فاتورة واحدة شاملة الضريبة
للمضيف، ويسوّي مستحقات الشركاء أسبوعياً. أربعة أدوار: **مضيف** (host)، **شريك** (partner)،
**عامل** (worker)، **عمليات** (ops).

المواصفة الكاملة (عربي) في scratchpad الجلسة التي أنشأت هذا الملف؛ إن لم تكن متاحة، اعتبر
هذا الملف و`AGENTS.md` و`DESIGN.md` المصدر المرجعي القائم.

## الثوابت غير القابلة للتفاوض

1. **العربية أولاً، RTL أولاً.** `dir="rtl"` افتراضي، اللغة الافتراضية `ar`. عربي/أردو
   للعامل فقط بالإضافة للعربي والإنجليزي؛ المضيف والشريك عربي فقط في الـ MVP.
2. **خصائص CSS منطقية فقط.** `ms-*` `me-*` `ps-*` `pe-*` `start-*` `end-*` — ممنوع نهائياً
   `ml-*` `mr-*` `pl-*` `pr-*` `left-*` `right-*` `text-align:left/right`. هذا مفروض بـ ESLint.
3. **الأسعار بالهللة، شاملة الضريبة.** كل مبلغ integer بالهللات (halalas)، والضريبة 15%
   محسوبة داخل السعر المعروض دائماً، لا تُضاف لاحقاً.
4. **Asia/Riyadh لكل حساب نافذة.** أي حساب نافذة زمنية، slack، أو مهلة SLA يمر عبر
   `packages/core/src/time/riyadh.ts` و`sla-calendar.ts` — لا حساب توقيت يدوي متفرق.
5. **لا بيانات ضيوف أبداً.** لا اسم، لا هاتف، لا بريد ضيف يُخزَّن. وصف iCal يُخزَّن كـ hash
   فقط (Airbnb يضع فيه رابط الحجز وآخر 4 أرقام هاتف — هذه بيانات حساسة، لا تُخزَّن نصاً).
6. **الكتابة عبر دوال قاعدة البيانات، لا UPDATE مباشر.** تغيير حالة المهمة أو سعرها يمر عبر
   دوال RPC في `packages/db/sql` تتحقق من الحالة السابقة وتسجّل في `task_events`. سياسات RLS
   تمنع أي UPDATE مباشر من العميل على الحالة أو السعر — هذا مُختبَر بـ pgTAP.
7. **RLS هو حد العزل، لا الكود.** كل جدول له سياسة لكل دور (`host_owner`, `partner_admin`,
   `worker`, `ops`). كل معاملة تُفتح بصلاحيات المستخدم (`app.role` / `app.user_id` /
   `app.org_id` عبر `SET LOCAL`, أو `auth.uid()` من Supabase Auth كاحتياطي عبر
   `current_app_user()`). لا تكتب مساراً يتجاوز RLS "لأنه أسهل".

## البنية الأساسية (Stack)

منتجان من **كرانل**، لا تخلط بينهما:

- **CranL Applications** — تطبيق Next.js واحد. Dockerfile، المنفذ **80** (`PORT` محجوز
  عند كرانل)، لا أقراص دائمة، 4 غيغابايت على Pro. الصورة تُبنى على GitHub Actions
  وكرانل تسحبها.
- **CranL BaaS** — **Supabase مُدارة بالكامل** داخل المملكة: Postgres + Auth (GoTrue)
  + Storage. «Fully managed by CranL» و«Full data residency» — فالنسخ الاحتياطي
  والترقيات **ليست مسؤوليتنا**، والافتراض A10 يبقى قائماً.

المصادقة: رقم جوال + OTP عبر **Send SMS Hook** إلى بوابة سعودية (Unifonic/Msegat) —
لا عبر مزوّد GoTrue الافتراضي (اكتشاف H9/C9). الجدولة: `pg_cron` إن توفّر، وإلا
GitHub Actions مجدولة تنادي `/api/cron/*`. التفاصيل والأسئلة المفتوحة في
`infra/cranl/CONSTRAINTS.md`.

Next.js 16 (App Router) + TypeScript 5.9.3 + Tailwind 4 + Drizzle ORM + next-intl + Zod +
react-hook-form + Serwist (PWA) + Vitest + Playwright + pgTAP. راجع الإصدارات المثبّتة
الدقيقة في جذر `package.json` وكل `package.json` فرعي — **لا ترفع/تخفض إصداراً بدون سبب
موثّق في `LESSONS.md`**.

## خريطة المستودع

```
apps/web        @foumn/web      — تطبيق Next.js واحد، route groups لكل دور: (host)(partner)(worker)(ops)
apps/landing    @foumn/landing  — الموقع التسويقي (Landing Page)
packages/core   @foumn/core     — منطق النطاق النقي: ical, turnover, dispatch, sla, pricing, state machine
packages/db     @foumn/db       — Drizzle schema + SQL خام (RLS, functions, triggers) + migrations
packages/ui     @foumn/ui       — مكوّنات React مشتركة + design tokens (TaskCard, StatusBadge, WorkerCard...)
packages/i18n   @foumn/i18n     — قوائم رسائل ar/en/ur
packages/config @foumn/config   — إعدادات tsconfig/eslint/tailwind مشتركة
design/         — بوابة استقبال تصاميم Google Stitch (راجع design/README.md و DESIGN.md)
openspec/       — تغييرات OpenSpec (project.md, specs/, changes/)
docs/           — موجز المنتج، ADRs، دليل التشغيل
supabase/       — migrations وconfig لـ Supabase الذاتي الاستضافة
.claude/agents/ — الوكلاء المتخصصون (راجع قسم "الوكلاء" بالأسفل)
```

الحزم الداخلية (`core`, `db`, `ui`, `i18n`, `config`) بلا خطوة بناء — `exports` تشير مباشرة
لملفات `.ts`. لا تُضف `tsup`/`build` لها بدون سبب.

## الأوامر

```
npm run dev          # يشغّل كل التطبيقات عبر turbo
npm run db:up        # يرفع بيئة Supabase المحلية (docker compose / supabase start)
npm run db:push      # drizzle-kit push على المخطط الحالي
npm run db:seed      # بيانات بذر واقعية
npm run test         # vitest على كل الحزم
npm run typecheck    # tsc --noEmit على كل الحزم
npm run lint         # eslint على كل الحزم
```

**لا تُشغّل `npm install` / `npm install` / `npm add` أبداً** ضمن أي مهمة وكيل فرعي —
التثبيت مركزي عبر المنسّق فقط، والتشغيل المتوازي يكسر `package-lock.json`.

## توقعات سير العمل

- **قبل أي ميزة جديدة (لا إصلاح صغير)، افتح تغيير OpenSpec** تحت `openspec/changes/` قبل أول
  سطر كود. الميزة بلا OpenSpec change = لا تُبنى.
- **TDD عبر مهارات superpowers.** استدعِ `test-driven-development` قبل كتابة كود تنفيذ، و
  `systematic-debugging` عند أي فشل غير متوقع، و`verification-before-completion` قبل ادّعاء
  الانتهاء. لا تكتب اختباراً بعد الكود "للتوثيق فقط".
- **حدّث `PROGRESS.md` عند تحرّك أي معلَم (milestone)** — ليس فقط عند اكتماله، بل عند أي
  تحديث ذي معنى لقائمة المهام أو حالة قرار.
- **أضف إلى `LESSONS.md` عندما يفاجئك شيء** — قرار تقني عدلته، افتراض ثبت خطأه، سلوك مزوّد
  خارجي غير موثّق. سطر واحد أفضل من لا شيء.

## المفردات المعيارية (استخدمها حرفياً في كل مكان)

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

## بوابة استقبال التصميم (Google Stitch)

المصمم يعمل على [Google Stitch](https://stitch.withgoogle.com) ويضع كل تصدير في
`design/stitch/<role>/<screen-id>/`. دورة الحياة: `00-inbox → draft → approved → implemented`.
**لا تنفّذ شاشة إلا إذا كانت حالتها `approved`** في `spec.md` الخاصة بها.

خطوات تنفيذ شاشة Stitch (التفصيل الكامل في `design/README.md`):
1. اقرأ `spec.md` كاملاً أولاً — هو العقد، الصورة/الـ HTML مرجع بصري فقط.
2. لا تنسخ hex خام — طابق كل لون مع `design/tokens/foumn-tokens.json` / `--fn-*` في
   `packages/ui/src/styles/tokens.css`.
3. استبدل أي خاصية فيزيائية في HTML المُصدَّر بخاصية منطقية — Stitch لا يعرف أننا RTL.
4. استخدم مكوّنات `@foumn/ui` الموجودة بدل إعادة بنائها.
5. ضع الشاشة في مسارها من جدول التوجيه في `design/README.md`.
6. بعد الشحن، غيّر `الحالة` في `spec.md` إلى `implemented`.

## قبل أن تكتب كوداً — تحقّق من هذه القائمة

- [ ] هل يوجد تغيير OpenSpec معتمد لهذه الميزة؟
- [ ] هل كتبت الاختبار أولاً (TDD)؟
- [ ] هل كل خاصية CSS منطقية لا فيزيائية؟
- [ ] هل كل مبلغ integer بالهللة وشامل الضريبة؟
- [ ] هل أي حساب نافذة/مهلة يمر عبر `Asia/Riyadh` من `packages/core/src/time`؟
- [ ] هل الكتابة عبر دالة RPC لا UPDATE مباشر؟
- [ ] هل تحققت من سياسة RLS للأدوار المعنية (اختبار pgTAP جديد إن لزم)؟
- [ ] هل تستخدم مكوّن `@foumn/ui` موجود بدل بناء واحد جديد؟
- [ ] هل ستحدّث `PROGRESS.md` أو `LESSONS.md` عند الانتهاء؟

## الوكلاء

المستودع يحتوي وكلاء متخصصين جاهزين تحت `.claude/agents/{business,design,engineering,ops,
product,quality,security}/`. استدعِ الوكيل الأنسب للمهمة بدل تنفيذ كل شيء بنفسك:

| نوع المهمة | الوكيل |
|---|---|
| مخطط قاعدة بيانات، RLS، دوال SQL | `engineering-database-reliability-engineer`, `engineering-backend-architect` |
| منطق دوران/توزيع/تسعير نقي (`packages/core`) | `engineering-backend-architect`, `engineering-senior-developer` |
| واجهات Next.js وRTL | `engineering-frontend-developer`, `engineering-i18n-engineer` |
| تنفيذ تصميم Stitch | `design-ui-designer` ثم `design-ui-finish-gate-reviewer` قبل `implemented` |
| فوترة وضريبة وتحويلات شركاء | `engineering-payments-billing-engineer` |
| هوية ومصادقة وRLS للأدوار | `engineering-identity-access-engineer` |
| مراجعة كود قبل الدمج | `engineering-code-reviewer` |
| اختبار وصولية / أداء / E2E | `testing-accessibility-auditor`, `testing-performance-benchmarker`, `testing-test-automation-engineer` |
| خصوصية وامتثال PDPL | `security-privacy-officer` (`data-privacy-officer`) |
| تتبّع التقدّم والمعالم | `project-management-project-shepherd` |

راقب تنفيذ المهام الطويلة أو المتوازية بمهارة superpowers المناسبة (`dispatching-parallel-
agents` عند إطلاق أكثر من وكيل مستقل، `subagent-driven-development` عند تنفيذ خطة داخل
الجلسة نفسها).
