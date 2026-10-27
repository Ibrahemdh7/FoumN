# 0004 — أساس أدوات الوكلاء

## Why

طلب المؤسس (2026-10-27) تثبيت مهارات Superpowers وOpenSpec وUI/UX Pro Max وتجهيز
`AGENTS.md` و`LESSONS.md` و`PROGRESS.md` و`DESIGN.md` «وفق أحسن الممارسات». فحص الحالة
القائمة كشف أن الأدوات موجودة اسماً لكنها منجرفة فعلاً:

- **Superpowers** مثبّتة عند v6.3.0 بلا تسجيل للنسخة، والأحدث v7.0.1. والمهارة الخامسة
  عشرة (`diagnosing-superpowers`) غير مُتتبَّعة في git.
- **OpenSpec CLI** عند 1.6.0 الذي **يرفض** أسماء تغييراتنا (`0003-…` تبدأ برقم)، فكل أوامر
  `/opsx:*` كانت ستفشل على التغييرات الثلاثة. ولا مهارات OpenSpec مولَّدة في المستودع.
- **UI/UX Pro Max** نسخة غير مُتتبَّعة يشير `SKILL.md` فيها إلى `.agents/skills/…` غير
  الموجود في هذه الشجرة، فسكربت البحث لا يُستدعى من مساره الموثّق.
- **`AGENTS.md` مرآة يدوية لـ`CLAUDE.md`** — والمرآتان انجرفتا معاً عن الواقع: كلتاهما
  تقولان إن كرانل تحقن `PORT=80` بينما المُقاس 3000 (`LESSONS.md` 2026-09-20). هذا هو النمط
  المتكرّر نفسه: «مصدران للحقيقة يتباعدان بصمت» (القاعدة 21).
- **`DESIGN.md`** لا يتبع صيغة DESIGN.md الرسمية لـ Google Stitch (front matter بالتوكنز +
  أقسام بترتيب ثابت)، فلا يقرؤه Stitch ولا يُفحص آلياً بـ `@google/design.md lint`، ولا
  يوثّق مكتبات الأيقونات رغم استثناء Phosphor/Lucide المعتمد.

## What Changes

- تحديث 15 مهارة Superpowers إلى **v7.0.1** (نسخ كامل من المصدر، بلا تعديل محلي).
- ترقية OpenSpec CLI إلى **1.15.0** وتوليد مهاراته وأوامره لـ Claude Code
  (`/opsx:propose|explore|apply|update|sync|archive`)، و`openspec/config.yaml` بسياق FoumN
  وقواعده. نقل `openspec/AGENTS.md` إلى `openspec/WORKFLOW.md` لأن `openspec init` **يحذفه**.
- إعادة تثبيت UI/UX Pro Max من `main` المصدر (2.15.0 + إصلاح #548) بمسار سكربت يعمل
  من جذر المستودع.
- إضافة وكيلين من agency-agents: `specialized-codebase-archaeologist` (وكيل التدقيق
  والمراجعة الشاملة المعتمد) و`security-ai-generated-code-auditor`.
- **`AGENTS.md` يصبح المرجع الوحيد** المحايد للأداة، و`CLAUDE.md` يستورده بـ`@AGENTS.md`
  ويضيف ما يخصّ Claude Code وحده.
- `DESIGN.md` بصيغة Google Stitch الرسمية (v0.4.0 alpha)، و`LESSONS.md` بجدول «القواعد
  المستخلصة»، و`PROGRESS.md` بـ«لوحة سريعة».
- تسجيل نسخة كل مجموعة مُورَّدة (SHA/tag) في `.claude/README.md`.

## Capabilities

### New Capabilities

لا شيء — تغيير أدوات ووثائق فقط (`skip_specs: true`).

### Modified Capabilities

لا شيء.

## Impact

- **ملفات:** `.claude/skills/**`، `.claude/commands/opsx/*`، `.claude/agents/{quality,security}/`
  + `INDEX.md`، `.claude/README.md`، `.claude/settings.json`، `AGENTS.md`، `CLAUDE.md`،
  `DESIGN.md`، `LESSONS.md`، `PROGRESS.md`، `openspec/{config.yaml,WORKFLOW.md,project.md,changes/README.md}`،
  `.claude/skills/foumn-openspec-flow/`، `.claude/commands/newchange.md`، `.gitignore`،
  وتعليق قديم في `Dockerfile`.
- **لا كود منتج، لا قاعدة بيانات، لا تبعيات npm** في `package.json`/`package-lock.json`.
- **خارج المستودع:** OpenSpec CLI مُرقّى عالمياً على جهاز المؤسس (`npm i -g`).
- **قواعد `LESSONS.md` المعتمَد عليها:** 9 (ثبات الأدوات والترقية عبر OpenSpec)،
  12 (الدليل الحي يتقدّم على الوثيقة)، 21 (نسختان من حقيقة)، 22 (المراجعة الشاملة).
