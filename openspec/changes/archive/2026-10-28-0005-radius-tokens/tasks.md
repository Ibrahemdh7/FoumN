# Tasks — 0005 ربط سلّم الحواف بالكود

المالك: `engineering-frontend-developer` للتنفيذ، `design-brand-guardian` لاتساق التوكنز،
`testing-evidence-collector` للّقطات قبل/بعد.

## 1. خط الأساس

- [x] 1.1 لقطات «قبل» للصفحة التسويقية: نهار/ليل × 1440/390، بعد تمرير الصفحة برمجياً
      حتى النهاية (القاعدة 16) — وانتظار انتهاء كل `Reveal` (لا عنصر بشفافية < 1)

## 2. الاختبار أولاً

- [x] 2.1 `packages/ui/src/styles/tokens.test.ts` يفشل: `--fn-radius-sm|md|lg|full` في
      `:root` بقيم `foumn-tokens.json` → `radii` و`DESIGN.md` → `rounded:`، و`--radius-sm|md|lg`
      في `@theme inline` تشير إلى `var(--fn-radius-*)` (7 فشلت لغياب التعريف، 1 نجح: حارس
      `DESIGN.md` ↔ JSON القائم)

## 3. الربط

- [x] 3.1 `--fn-radius-*` في `:root` و`--radius-sm|md|lg` في `@theme inline` — الاختبار يمرّ؛
      وتغيير `md` إلى 10px مؤقتاً يُفشله
- [x] 3.2 CSS المبني: `.rounded-md{border-radius:var(--fn-radius-md)}`،
      `.rounded-lg{…var(--fn-radius-lg)}`؛ `rounded-full` = `calc(infinity*1px)` و`rounded-2xl`
      = `var(--radius-2xl)` (1rem) كما هما

## 3ب. مكوّنات `@foumn/ui` مصدرٌ لـ Tailwind (نطاق أُضيف — راجع `proposal.md`)

- [x] 3ب.1 اختبار يفشل: `tokens.css` يعلن `@source` يُحلّ إلى مجلد مكوّنات `@foumn/ui`
- [x] 3ب.2 `@source "../components"` في `tokens.css` — الاختبار يمرّ، وCSS الصفحة التسويقية
      و`apps/web` المبنيّين يحويان `w-fit` و`bg-status-active-soft` و`size-3.5`
      و`transition-[width]` (غائبة عن النسخة المنشورة اليوم)

## 4. الأسطح المتأثرة

- [x] 4.1 جرد كل `rounded-*` في `apps/web` و`apps/landing` و`packages/ui` يتغيّر شكله
      (`design.md`)
- [x] 4.2 لقطات «بعد» بنفس المصفوفة + معرض ثابت لمكوّنات `@foumn/ui` وسلاسل `apps/web`،
      والحكم على كل سطح متغيّر
- [x] 4.3 تصحيح ما انكسر بأصناف السلّم: `IconTile` `sm` وأربعة عناصر في `Evidence` →
      `rounded-sm`؛ زر `LangSwitch` الداخلي → `rounded-sm` (متّحد المركز مع حاوية 12px)

## 5. التحقّق والتوثيق

- [x] 5.1 `npm run typecheck` (7/7) و`npm run lint` (7/7، صفر تحذيرات) و`npm run test`
      (469 اختباراً) خضراء؛ `next build` ينجح للتطبيقين
- [x] 5.2 `openspec validate 0005-radius-tokens --strict` يمرّ
- [x] 5.3 إزالة ملاحظة «انجراف معروف» من `DESIGN.md` → Shapes
- [x] 5.4 تعليم البند 6.5 في `openspec/changes/archive/2026-10-28-0004-agent-tooling-baseline/tasks.md`
- [x] 5.5 سطر في سجل `PROGRESS.md`، ومُدخل `LESSONS.md` (Tailwind لا يفحص الحزم المرتبطة)
- [x] 5.6 أرشفة هذا التغيير بعد الدمج (`/opsx:archive`) — دُمج في فرع `claude/super-power-ui-ux-skills-73e058` وأُرشف 2026-10-28 بعد typecheck 7/7 · lint 7/7 · 474 اختباراً · `next build` للتطبيقين، وقياس الحواف المحسوبة على الصفحة التسويقية (8/16px)

## 6. المتابعة المذكورة في `design.md` (أُغلقت قبل الأرشفة)

- [x] 6.1 حقول `apps/web` (`login` ×2، `DisputeAction`، `PropertySettingsForm`، `DisputeDecision`)
      `rounded-md` → `rounded-sm` (8px) كما يخصّها DESIGN.md — باختبار
      `apps/web/src/components/field-radius.test.ts` يفشل أولاً، ويفشل أيضاً إن ظهر حقل في ملف خارج القائمة
