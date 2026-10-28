# Design — 0004 أساس أدوات الوكلاء

## Context

المستودع يُبنى بوكلاء كثيرين (Claude Code أساساً، وCodex/Cursor أحياناً — على جهاز المؤسس
أوامر Codex عامة لـ `opsx`). المجموعات المورَّدة كانت بلا تسجيل نسخة، والمرآتان
`CLAUDE.md`/`AGENTS.md` انجرفتا. نتائج البحث (2026-10-27) مُقاسة لا مفترضة:

| المجموعة | قبل | المصدر الآن | الدليل |
|---|---|---|---|
| Superpowers | v6.3.0 (`b36e082`) — مطابقة بتجزئة المجلدات | **v7.0.1** (`2ce8aa1`) | `gh api repos/obra/superpowers` + `diff -rq` |
| agency-agents | `ad9264e` (66 ملفاً مطابقاً حرفياً) | HEAD `b37b5bb` (29 ملفاً تغيّر) | tarball + `diff -rq` |
| OpenSpec CLI | 1.6.0 — يرفض `0003-…` | **1.15.0** يقبل البادئة الرقمية | `openspec status` على نسخة تجريبية |
| UI/UX Pro Max | نسخة `main` بلا #548، مسار `.agents/` مكسور | `main` `28b3b8d` (≥ v2.15.0) | `diff -rq` مقابل tarball |

## Goals / Non-Goals

**Goals:**
- كل مهارة تُستدعى من مسارها الموثّق، وكل مجموعة مورَّدة مسجَّلة بنسختها.
- مصدر واحد لتعليمات الوكلاء (`AGENTS.md`) بدل مرآتين.
- `DESIGN.md` يقرؤه Stitch ويُفحص آلياً.
- وكيل تدقيق ومراجعة يناسب نمط عيوبنا المتكرر (الانجراف بين النسخ).

**Non-Goals:**
- لا ترقية لـ29 وكيلاً تغيّرت في المصدر — تبقى عند `ad9264e` (بند متابعة منفصل).
- لا تحويل لمواصفات التغيير 0003 إلى صيغة الدلتا — يتم عند أرشفة كلٍّ منها.
- لا حارس CI لـ `openspec validate` بعد — يفشل حالياً على التغييرات الثلاثة القديمة.
- لا تغيير على إضافات المستخدم العامة (plugins) — نوصي فقط.

## Decisions

### D1 — توريد المهارات في `.claude/skills/` كنسخ حقيقية مُتتبَّعة، لا روابط رمزية

البديل المرفوض: تخطيط `npx skills` (المصدر في `.agents/skills/` ورابط رمزي في
`.claude/skills/`). في نسخة المستودع الرئيسية الروابط **مطلقة** إلى
`/f/IPA Deveoloper/FoumN App/FoumN/.agents/...` فتنكسر في أي شجرة عمل أو استنساخ آخر أو
جلسة سحابية — وهذا بالضبط سبب كسر مسار UI/UX Pro Max هنا. والنسخة الواحدة المُتتبَّعة
تمنع «نسختين من حقيقة». الاستثناء القائم: مهارتا supabase تبقيان على `skills-lock.json`.

### D2 — Superpowers من المصدر مباشرة لا من الإضافة

الـ README الرسمي يوصي بالإضافة (plugin)، وعلى الجهاز إضافة عامة قديمة (6.1.1) تضيف خطّاف
`SessionStart`. نُبقي النسخ المورَّدة لأنها تجعل الجلسات السحابية وأي مستنسخ جديد يرى نفس
المهارات بنفس النسخة. التوصية للمؤسس: تحديث الإضافة العامة إلى 7.0.1 كي تتطابق النسختان،
والخطّاف يبقى من الإضافة.

### D3 — OpenSpec: الملف المرجعي القديم يُنقل لا يُحذف

`openspec init` في 1.15 يعامل `openspec/AGENTS.md` كملف إرث ويحذفه **بلا فحص محتواه**
(`legacy-cleanup.ts`، حتى بلا `--force` في جلسة غير تفاعلية — مُثبت بالتجربة). نُقل إلى
`openspec/WORKFLOW.md` قبل التهيئة. خيارات التهيئة: `--tools claude --profile core
--language ar`. القياس عن بُعد معطّل للمستودع عبر `OPENSPEC_TELEMETRY=0` في
`.claude/settings.json` (الخيار الأكثر حفاظاً على الخصوصية).

### D4 — صيغة الدلتا الرسمية للتغييرات الجديدة، والقديمة تُحوَّل عند الأرشفة

OpenSpec 1.x يتوقّع في `changes/<id>/specs/` أقسام `## ADDED|MODIFIED|REMOVED|RENAMED
Requirements`. التغيير 0003 كُتبت مواصفاته بصيغة المستند الكامل فيرفضه `openspec validate
--strict`، و0001/0002 بلا مواصفات أصلاً فأُعطيا `.openspec.yaml` بـ`skip_specs: true` (يمرّان
الآن). المواصفات الأساسية الإحدى عشرة تمرّ كلها. القرار: كل تغيير من 0004 فصاعداً بالصيغة الرسمية، و`foumn-openspec-flow` صار
غلافاً لـ`/opsx:*` يضيف قواعد FoumN. والأرشفة صارت `openspec archive` →
`changes/archive/YYYY-MM-DD-<id>/` بدل `archive/<id>/`.

### D5 — UI/UX Pro Max من `main` المصدر، لا من CLI

`ui-ux-pro-max-cli@2.15.0 init --ai claude` (المسار الموثّق) جُرِّب في مجلد تجريبي: يولّد
`SKILL.md` بـ739 سطراً / 55KB (نحو ثلاثة أضعاف حدّ 20,000 حرف الذي يقصّ Claude Code
عنده المهارة بعد الضغط — ملاحظات إصدار Superpowers v7.0.1) **وست مهارات إضافية** (slides, brand, banner-design,
design, design-system, ui-styling) تتعارض مع ملكية `DESIGN.md` للهوية. مجلد
`.claude/skills/ui-ux-pro-max/` في المصدر أحدث وأنحف (214 سطراً + `references/`). التعديل
المحلي الوحيد: استبدال `${CLAUDE_PLUGIN_ROOT}/.claude/skills/` بـ`.claude/skills/` في
`SKILL.md` — نفس صيغة قالب CLI لـ Claude — مسجَّل في `.claude/README.md`.

### D6 — وكيل التدقيق والمراجعة المعتمد: Codebase Archaeologist

قُرئت الملفات الفعلية للمرشّحين. `Code Reviewer` نحيف (76 سطراً بلا شرط دليل).
`Reality Checker` و`Evidence Collector` مبنيّان حول Laravel ولقطات الشاشة. `Senior
Developer` لـ Laravel/Three.js. `Codebase Archaeologist` مصمَّم للمستودعات التي يلمسها
عدة وكلاء وأدوات عبر الزمن، وفيه خطوات إلزامية تطابق عيوبنا المُسجَّلة حرفياً: الوثيقة مقابل
الكود، المسؤولية بأكثر من تنفيذ، **ما تمثّله قيمة المال** (هللة/ريال)، ومعالجات تفترض أن
غيرها سبقها. قراءة فقط — لا يُصلح بنفسه، فيبقى حكمه نظيفاً (نفس مبدأ watchtower). ويُضاف معه
`AI-Generated Code Security Auditor` (مكتوب لـ Next.js + Supabase: `USING (true)`،
`service_role` في العميل، `NEXT_PUBLIC_*`)، ويبقى `Minimal Change Engineer` للتنفيذ المحصور.

### D7 — `AGENTS.md` مرجع وحيد، و`CLAUDE.md` يستورده

Claude Code لا يقرأ `AGENTS.md` حين يوجد `CLAUDE.md`؛ التوصية الرسمية `@AGENTS.md` في رأس
`CLAUDE.md`. البديل المرفوض: رابط رمزي `CLAUDE.md → AGENTS.md` (هشّ على ويندوز). البديل
المرفوض الآخر: إبقاء المرآتين — انجرفتا فعلاً (`PORT=80`). محتوى `CLAUDE.md` نُقل كاملاً،
مع تصحيح الادّعاءين البائدين (المنفذ 3000، Supabase مُدارة لا ذاتية).

### D8 — `DESIGN.md` بصيغة Google Stitch الرسمية

الصيغة الرسمية (`google-labs-code/design.md`، v0.4.0 alpha): front matter YAML بالتوكنز
(`colors`, `typography`, `rounded`, `spacing`, `components`) ثم أقسام بترتيب ثابت. قيم
الوضع الفاتح في الـfront matter (Stitch يقرأ نظاماً واحداً)، والداكن جدول نثري.
`foumn-tokens.json` يبقى المرآة الآلية و`tokens.css` التطبيق — والثلاثة مُطابَقة بفحص.

## Risks / Trade-offs

- **صيغة DESIGN.md ألفا** — قد تتغيّر؛ نثبّت `version: alpha` ونعيد الفحص عند ترقية المُفحِص.
- **نسختان من Superpowers وUI/UX Pro Max على جهاز المؤسس** (مورَّدة + إضافة عامة قديمة)
  حتى يحدّث الإضافتين — تظهر المهارة مرتين في القائمة.
- **`openspec update` لاحقاً** قد يعيد توليد `.claude/skills/openspec-*` — مقصود؛ لا تعدّلها
  يدوياً.
- **`openspec-explore/SKILL.md` = 23KB** (فوق حدّ 20,000 حرف بعد الضغط) — مولَّد فلا نقصّه؛
  إن بدا أن `/opsx:explore` نسي خطوة بعد ضغط طويل، أعِد استدعاءه.
- **وكلاء عند نسختين** (`ad9264e` للقديم، `b37b5bb` للوكيلين الجديدين) — مسجَّل في
  `.claude/README.md`.
