# Tasks — 0004 أساس أدوات الوكلاء

## 1. البحث والقياس

- [x] 1.1 قياس نسخة كل مجموعة مورَّدة مقابل مصدرها (Superpowers، agency-agents، OpenSpec، UI/UX Pro Max)
- [x] 1.2 تجربة `openspec init` 1.15 على نسخة تجريبية من `openspec/` (كشف حذف `AGENTS.md`)
- [x] 1.3 تجربة `ui-ux-pro-max-cli init --ai claude` في مجلد تجريبي (كشف المهارات الست الإضافية)

## 2. التثبيت

- [x] 2.1 Superpowers v7.0.1 — 15 مجلداً منسوخة كاملة، `diff -rq` صفر فروق مع المصدر
- [x] 2.2 ترقية OpenSpec CLI إلى 1.15.0 ونقل `openspec/AGENTS.md` ← `openspec/WORKFLOW.md`
- [x] 2.3 `openspec init --tools claude --profile core --language ar` — 6 مهارات + 6 أوامر + `config.yaml`
- [x] 2.4 UI/UX Pro Max من `main` المصدر + تصحيح مسار السكربت، وتشغيل `search.py` بنجاح
- [x] 2.5 وكيلا `specialized-codebase-archaeologist` و`security-ai-generated-code-auditor` + `INDEX.md`
- [x] 2.6 `__pycache__/` في `.gitignore`، و`OPENSPEC_TELEMETRY=0` في `.claude/settings.json`

## 3. مواءمة سير OpenSpec

- [x] 3.1 `openspec/config.yaml`: سياق FoumN + قواعد لكل وثيقة + إرشاد apply/archive
- [x] 3.2 `openspec/WORKFLOW.md` و`foumn-openspec-flow` و`/newchange` و`changes/README.md` على صيغة الدلتا و`/opsx:*`
- [x] 3.3 هذا التغيير نفسه مُنشأ بـ `openspec new change` و`skip_specs: true`

## 4. الوثائق

- [x] 4.1 `AGENTS.md` مرجع وحيد (أوامر، ثوابت، حدود «دائماً/اسأل أولاً/أبداً»، مهارات، وكلاء)
- [x] 4.2 `CLAUDE.md` يستورد `@AGENTS.md` ويضيف ما يخصّ Claude Code
- [x] 4.3 `LESSONS.md`: جدول «القواعد المستخلصة» + حقل «القاعدة» في القالب + مُدخل هذا التغيير
- [x] 4.4 `PROGRESS.md`: «لوحة سريعة» + تصحيح بند النسخ الاحتياطي في M5 + سطر سجل
- [x] 4.5 `DESIGN.md` بصيغة Google Stitch + قسم الأيقونات + `npx @google/design.md lint`
- [x] 4.6 `.claude/README.md`: جدول النسخ المثبّتة (SHA/tag) وطريقة التحديث لكل مجموعة

## 5. التحقّق

- [x] 5.1 `openspec validate 0004-agent-tooling-baseline --strict` يمرّ
- [x] 5.2 تطابق ألوان `DESIGN.md` ↔ `foumn-tokens.json` ↔ `tokens.css` (سكربت مقارنة)
- [x] 5.3 مراجعة شاملة للفرع بوكيل `specialized-codebase-archaeologist` ومعالجة نتائجه (0 حرجة · 5 متوسطة عولجت · 7 من 8 تجميلية عولجت؛ «Sonnet/High بلا استثناء» في `INDEX.md` قائم قبل التغيير فتُرك)
- [x] 5.4 أرشفة هذا التغيير بعد الدمج (`/opsx:archive`) — PR #1 دُمج في `78763f4` بعد نجاح CI (`Lint, Typecheck & Unit Tests` و`Build`)، وأُرشف 2026-10-28

## 6. متابعات خارج النطاق (لا تُنفَّذ هنا)

> أُرشف التغيير وهذه البنود مفتوحة، ثم أُغلقت كلها في 2026-10-28 على فرع
> `claude/super-power-ui-ux-skills-73e058` (PR التالي لـ #1).

- [x] 6.1 ترقية 29 وكيلاً تغيّرت في agency-agents (`ad9264e` ← `b37b5bb`) بمراجعة الفروق — الفرق قُرئ كاملاً، الـ68 تطابق `b37b5bb` (صفر فروق)، التعارضات في `agents/INDEX.md` «حيث يغلب `AGENTS.md`»
- [x] 6.2 تحويل مواصفات 0003 إلى صيغة الدلتا قبل أرشفته (0001/0002: `skip_specs` — أُنجز هنا) — `## ADDED Requirements` في الملفات الأربعة؛ `openspec validate 0003-runtime-integrity --strict` يمرّ
- [x] 6.3 حارس CI: `openspec validate --specs --strict` (المواصفات الأساسية تمرّ اليوم) — صار `validate --all --strict` (المواصفات والتغييرات النشطة؛ 15/15 يومها، والعدد يتغيّر مع كل أرشفة)
- [x] 6.4 (المؤسس) تحديث الإضافتين العامتين `superpowers` (6.1.1) و`ui-ux-pro-max` (2.5.0) — `claude plugin update`: 7.0.0 و2.15.0
- [x] 6.5 ربط سلّم الحواف (`rounded` 8/12/16) بمتغيّرات Tailwind `--radius-*` في `tokens.css` — نُفّذ في التغيير `0005-radius-tokens` (اختبار تطابق + لقطات قبل/بعد)
- [x] 6.6 مهارتا supabase مرآتهما في `.claude/skills/` مُستثناة من git — الاستنساخ الجديد والجلسة السحابية لا تريانهما في Claude Code — نسخة متعقَّبة + خطوة CI تفشل عند الانجراف
