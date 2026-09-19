# AGENTS.md — تعليمات العمل لأي وكيل ذكاء اصطناعي (Codex / Cursor / Gemini / …)

> هذا الملف مرآة (mirror) لـ `/CLAUDE.md`، بصياغة محايدة للأداة. **عند أي تعارض، `CLAUDE.md`
> هو الفيصل.** إن كنت Claude Code، اقرأ `CLAUDE.md` مباشرة بدل هذا الملف.

## ما هو FoumN

FoumN (فوم ان) طبقة تشغيل الدوران للشقق المفروشة يومياً في السعودية (السوق الأول: المدينة
المنورة). يقرأ تقويم كل وحدة (iCal من جاذر إن/Airbnb)، يحوّل كل مغادرة إلى مهمة تنظيف
موثّقة بالصور، يوزّعها على شريك أساسي ثابت مع احتياطي، يضيف حقيبة مستهلكات اختيارية، يصدر
فاتورة واحدة شاملة الضريبة للمضيف، ويسوّي مستحقات الشركاء أسبوعياً. أربعة أدوار: **host**
(مضيف), **partner** (شريك), **worker** (عامل), **ops** (عمليات).

## الثوابت غير القابلة للتفاوض

نفس ثوابت `CLAUDE.md` حرفياً — لا تُعِد اختراعها هنا، فقط طبّقها:

1. عربي أولاً، RTL أولاً (`dir="rtl"`, لغة افتراضية `ar`).
2. خصائص CSS منطقية فقط (`ms/me/ps/pe/start/end`) — لا `ml/mr/pl/pr/left/right` أبداً.
3. الأسعار integer بالهللة، شاملة ضريبة 15% دائماً.
4. كل حساب نافذة/مهلة عبر `Asia/Riyadh` (`packages/core/src/time`).
5. لا بيانات ضيوف تُخزَّن أبداً — وصف iCal يُخزَّن hash فقط.
6. الكتابة عبر دوال RPC في `packages/db/sql`، لا `UPDATE` مباشر من العميل.
7. RLS هو حد العزل — كل معاملة تُفتح بصلاحيات المستخدم، لا يوجد مسار "ينسى" التحقق.

## البنية التقنية

**CranL Applications** (تطبيق Next.js واحد، Dockerfile، المنفذ 80، بلا أقراص دائمة)
+ **CranL BaaS** (Supabase مُدارة بالكامل داخل المملكة: Postgres + Auth/GoTrue + Storage).
النسخ الاحتياطي والترقيات مُدارة من كرانل. القيود والأسئلة المفتوحة في
`infra/cranl/CONSTRAINTS.md`. Next.js 16 +
TypeScript 5.9.3 + Tailwind 4 + Drizzle + next-intl + Zod + Serwist (PWA) + Vitest +
Playwright + pgTAP. الإصدارات المثبّتة الدقيقة في `package.json` الجذر — لا ترفعها بدون
قرار موثّق في `LESSONS.md`.

## خريطة المستودع

```
apps/web (@foumn/web)       Next.js واحد، route groups: (host)(partner)(worker)(ops)
apps/landing (@foumn/landing) الموقع التسويقي
packages/core (@foumn/core)  منطق نطاق نقي: ical, turnover, dispatch, sla, pricing, state machine
packages/db (@foumn/db)      Drizzle schema + SQL خام (RLS, functions, triggers) + migrations
packages/ui (@foumn/ui)      مكوّنات React مشتركة + design tokens
packages/i18n (@foumn/i18n)  رسائل ar/en/ur
packages/config (@foumn/config) tsconfig/eslint/tailwind مشتركة
design/                       بوابة استقبال Google Stitch
openspec/                     تغييرات OpenSpec
supabase/                     migrations وconfig Supabase
.claude/agents/                الوكلاء المتخصصون
```

## الأوامر

```
npm run dev | npm run db:up | npm run db:push | npm run db:seed | npm run test | npm run typecheck | npm run lint
```

**ممنوع تشغيل `npm install`/`npm install`/`npm add` من أي وكيل فرعي** — التثبيت مركزي فقط.

## المفردات المعيارية

| الفئة | القيم |
|---|---|
| حالات المهمة | `scheduled → offered → accepted → en_route → in_progress → completed → verified → billed` + `escalated`/`cancelled`/`disputed` + `pending_upload` |
| أنواع المهمة | `turnover` `deep` `reclean` `manual` |
| وضع الدخول | `reception` `lockbox` `smart_lock` `handover` |
| وضع الملاءات | `host_stock` `partner_laundry` `none` |
| نوع الوحدة | `studio` `1br` `2br` `3br` |
| نوع الشريك | `network` `private` |
| الأدوار | `host_owner` `partner_admin` `worker` `ops` |
| مراحل الصور | `before` `after` `issue` `kit` `linen` |

## سير العمل

قبل ميزة جديدة: افتح تغيير OpenSpec في `openspec/changes/`. اكتب الاختبار قبل الكود (TDD).
حدّث `PROGRESS.md` عند تحرّك أي معلَم. أضف سطراً في `LESSONS.md` عند أي مفاجأة تقنية أو
قرار مُعدَّل. لتنفيذ تصميم Stitch راجع `design/README.md` و`DESIGN.md` — لا تنفّذ شاشة إلا
بحالة `approved`.

## قائمة الوكلاء الكاملة حسب القسم (`.claude/agents/`)

| القسم | استخدمه لـ |
|---|---|
| `business/` | التسعير، الضرائب، المحاسبة، الترجمة، المحتوى التسويقي، النمو، SEO |
| `design/` | نظام التصميم، تنفيذ Stitch، مراجعة الوصولية البصرية، الشخصيات، UX |
| `engineering/` | كل كود التطبيق: backend, frontend, db, i18n, payments, identity, devops, mobile, مراجعة كود |
| `ops/` | إدارة المشروع، تتبّع التجارب، التشغيل اليومي، سلاسل التوريد (الحقائب) |
| `product/` | تركيب الملاحظات، أولويات السبرنت، بحث الاتجاهات |
| `quality/` | اختبارات القبول، الوصولية، الأداء، فحص الواقع (reality check) |
| `security/` | الخصوصية PDPL، أمن التطبيق، الامتثال، إدارة الأسرار |

### قواعد إطلاق الوكلاء الفرعيين (subagents)

1. **النموذج: Sonnet، الجهد: High (Effort High)** لكل وكيل متخصص يُطلَق لمهمة بناء حقيقية —
   ليس نموذجاً أخف "لتوفير الوقت".
2. **مالك واحد لكل فرع شجرة (subtree).** لا يعمل وكيلان على نفس المسارات في نفس الوقت؛ كل
   وكيل يكتب فقط الملفات المذكورة صراحة في مهمته.
3. **ممنوع تشغيل `npm install` بالتوازي من أكثر من وكيل** — يكسر `package-lock.json`؛ التثبيت
   خطوة واحدة مركزية بعد انتهاء كل الوكلاء.
4. أي وكيل يحتاج ملفاً خارج نطاقه يذكر ذلك في تقريره النهائي بدل كتابته مباشرة.
5. راقب التنفيذ الموازي بمهارة `dispatching-parallel-agents`، والتنفيذ التسلسلي داخل جلسة
   واحدة بمهارة `subagent-driven-development` — كلتاهما من مجموعة superpowers.
