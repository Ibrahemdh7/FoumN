@AGENTS.md

# CLAUDE.md — ما يخصّ Claude Code وحده

كل قواعد المشروع (الثوابت، الأوامر، الحدود، المهارات، الوكلاء، المفردات) في `AGENTS.md`
المستورَد أعلاه — **هو المرجع الوحيد**. هذا الملف يضيف فقط ما لا تفهمه أداة غير Claude Code.
لا تكرّر هنا قاعدة موجودة هناك؛ عدّلها في مكانها.

## المهارات

- **استدعِ المهارة بأداة `Skill` قبل أي فعل** — قاعدة `using-superpowers`. ترتيب الأولوية:
  مهارات العملية أولاً (`brainstorming`، `systematic-debugging`، `foumn-openspec-flow`) ثم
  مهارات التنفيذ (`foumn-arabic-ui`، `ui-ux-pro-max`، `supabase-postgres-best-practices`).
- المهارات المورَّدة ونسخها المثبّتة مسجّلة في `.claude/README.md`. إن ظهرت مهارة مرتين
  (`brainstorming` و`superpowers:brainstorming`، أو `ui-ux-pro-max` و`ui-ux-pro-max:ui-ux-pro-max`)
  فالثانية من إضافة عامة على الجهاز — **فضّل نسخة المستودع**؛ هي المثبّتة والمُختبَرة هنا.
- مهارات `openspec-*` وأوامر `/opsx:*` يولّدها `openspec init/update` — لا تعدّلها يدوياً.

## أوامر الشرطة المائلة (`.claude/commands/`)

| الأمر | ماذا يفعل |
|---|---|
| `/opsx:propose` `/opsx:explore` `/opsx:apply` `/opsx:update` `/opsx:sync` `/opsx:archive` | سير OpenSpec الرسمي (1.15) |
| `/newchange <slug>` | تغيير OpenSpec جديد بقواعد FoumN (يغلّف `/opsx:propose`) |
| `/stitch <role>/<screen>` | تنفيذ شاشة Stitch معتمدة عبر `foumn-stitch-implementer` |
| `/watchtower` | جولة صحة الريبو وتحديث `PROGRESS.md` |
| `/status` | ملخّص `PROGRESS.md` + حالة git |

## الوكلاء الفرعيون

- أطلق الوكيل بأداة `Agent` باسمه كما يظهر في قائمة الأنواع المتاحة (مثلاً
  `Codebase Archaeologist`، `FoumN RLS Guardian`) — ملفاتهم تحت `.claude/agents/`، والتوجيه
  في `.claude/agents/INDEX.md`. **قائمة الأنواع تُحمَّل عند بدء الجلسة:** وكيل أُضيف ملفه
  أثناءها لا يظهر حتى جلسة جديدة — حتى ذلك الحين أطلق `general-purpose` واطلب منه أن يقرأ
  ملف الوكيل أولاً ويتبنّى دوره.
- **المراجعة الشاملة قبل الدمج:** `Codebase Archaeologist` (قراءة فقط). أعطه قائمة الملفات
  المتغيّرة وتنبيهاً أن ما عداها قد يكون عمل وكيل شقيق.
- وكلاء يكتبون ملفات مصدرية بالتوازي ⇒ `isolation: "worktree"`؛ ولأكثر من وكيل مستقل
  استعمل `dispatching-parallel-agents`، ولتنفيذ خطة داخل الجلسة `subagent-driven-development`.
- لا `npm install` من وكيل فرعي — والمنسّق وحده يثبّت.

## الإعداد

- `.claude/settings.json`: `TZ=Asia/Riyadh`، `OPENSPEC_TELEMETRY=0`، وأذونات القراءة
  والفحص الشائعة. خادم `supabase` في `.mcp.json` مفعَّل لكن `/mcp` على BaaS يردّ `403 RBAC`
  (`LESSONS.md` 2026-09-20) — المسار المُثبت `packages/db/scripts/provision.mjs` عبر
  `DATABASE_URL`.
- `.claude/launch.json`: الهبوط على المنفذ **3011** في شجرات العمل (3001 غالباً محجوز
  بخادم النسخة الرئيسية).
