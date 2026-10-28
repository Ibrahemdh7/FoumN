# 0005 — ربط سلّم الحواف بالكود

## Why

بند المتابعة 6.5 في التغيير 0004: المراجعة الشاملة للفرع وجدت أن سلّم الحواف موثَّق في
`DESIGN.md` (قسم Shapes و`rounded:` في رأس الملف) وفي `design/tokens/foumn-tokens.json`
→ `radii` (`sm=8px` · `md=12px` · `lg=16px` · `full=9999px`)، لكن
`packages/ui/src/styles/tokens.css` لا يربطه بمتغيّرات Tailwind 4 `--radius-*` أبداً.
النتيجة: `@foumn/ui` يرسم قيم Tailwind الافتراضية — الزر `rounded-md` = 6px بدل 12px،
والبطاقة `rounded-lg` = 8px بدل 16px. هذا نمط القاعدة 21 في `LESSONS.md` حرفياً: نسخة
ثانية من حقيقة بلا آلية تفرض التطابق، فتباعدت بصمت. و`DESIGN.md` يحمل اليوم ملاحظة
«انجراف معروف» تمنع مطابقة تصاميم Stitch بـ`rounded-[12px]` يدوياً حتى يُربط السلّم.

## What Changes

- `--fn-radius-sm|md|lg|full` في `:root` داخل `tokens.css` بقيم `foumn-tokens.json`.
- ربط `--radius-sm|md|lg` في كتلة `@theme inline` القائمة بجانب الألوان والخطوط، فتصبح
  `rounded-sm|md|lg` قيم FoumN في `apps/web` و`apps/landing` معاً.
- اختبار Vitest في `@foumn/ui` يفرض تطابق النسخ الثلاث (`DESIGN.md` ↔ `foumn-tokens.json`
  ↔ `tokens.css`) للحواف — الحارس الذي غاب عند إنشاء النسخة الثانية.
- جرد كل استخدام `rounded-*` يتغيّر شكله، وتحقّق بصري قبل/بعد على الصفحة التسويقية (نهار/
  ليل، 1440/390)، وتصحيح أي سطح ينكسر فيه تدرّج الحواف.
- إزالة ملاحظة «انجراف معروف» من `DESIGN.md` → Shapes.
- **نطاق أُضيف أثناء التنفيذ:** `@source` لمكوّنات `@foumn/ui` داخل `tokens.css`. التحقّق
  البصري كشف أن Tailwind في التطبيقين لا يفحص `packages/ui` أصلاً (الكشف التلقائي يبدأ من
  مجلد التطبيق ويتخطّى `node_modules` حيث الرابط الرمزي)، فأي صنف يستعمله مكوّن مشترك ولا
  يستعمله التطبيق نفسه لا يُولَّد. اليوم: `w-fit` في `TaskCard`، وألوان أربع من حالات
  `StatusBadge` الخمس، و`font-mono`/`transition-[width]` في `ProgressBar` — غائبة عن CSS
  الصفحة التسويقية المنشورة. وزرّ `@foumn/ui` وبطاقته يرثان حوافهما مصادفةً من استعمال
  التطبيق للصنف نفسه، فبدون هذا الإصلاح لا يصل الربط إلى المكوّنات المشتركة بثبات.

## Capabilities

### New Capabilities

لا شيء — توكنز تصميم وأدوات فقط (`skip_specs: true`).

### Modified Capabilities

لا شيء. لا سلوك وظيفي يتغيّر؛ الحواف المرئية وحدها.

## Impact

- **ملفات:** `packages/ui/src/styles/tokens.css`، `packages/ui/src/styles/tokens.test.ts`
  (جديد)، `DESIGN.md`، `openspec/changes/archive/2026-10-28-0004-agent-tooling-baseline/tasks.md` (6.5)،
  `PROGRESS.md`، وربما مكوّنات في `apps/landing` إن انكسر تدرّج الحواف فيها (`design.md`).
- **أسطح مرئية:** كل مكوّن `@foumn/ui` بـ`rounded-md`/`rounded-lg`/`rounded` (زر، بطاقة،
  `TaskCard`، `WorkerCard`، حقول، `IssueButton`، `PhotoGrid`، `Skeleton`، `LangSwitch`)،
  وكل شاشة في `apps/web` و`apps/landing` تستعمل هذه الأصناف مباشرة. الجرد الكامل في
  `design.md`.
- **لا كود منتج وظيفي، لا قاعدة بيانات، لا تبعيات npm.**
- **قواعد `LESSONS.md` المعتمَد عليها:** 15 (اللقطة هي الدليل)، 16 (مرّر الصفحة قبل
  اللقطة الكاملة)، 21 (نسختان من حقيقة ⇒ حارس وقت الإنشاء).
