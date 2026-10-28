# Design — 0005 ربط سلّم الحواف بالكود

## القرار

```css
:root {
  --fn-radius-sm: 8px;   /* حقول، شارات مربّعة */
  --fn-radius-md: 12px;  /* أزرار، عناصر تفاعلية */
  --fn-radius-lg: 16px;  /* بطاقات، أوراق */
  --fn-radius-full: 9999px;
}
@theme inline {
  --radius-sm: var(--fn-radius-sm);
  --radius-md: var(--fn-radius-md);
  --radius-lg: var(--fn-radius-lg);
}
```

في كتلة `@theme inline` نفسها التي تربط الألوان والخطوط، وبالنمط نفسه: متغيّر `--fn-*`
وقت التشغيل، وTailwind يشير إليه بـ`var()` لا ينسخ قيمته.

## البدائل المرفوضة

| البديل | لماذا رُفض |
|---|---|
| قيم حرفية في `@theme` (`--radius-md: 12px`) بلا `--fn-radius-*` | يكسر نمط الملف (كل توكن له `--fn-*` يقرؤه CSS مكتوب يدوياً وكود غير Tailwind)، ويترك `foumn-tokens.json` بلا مقابل اسمي في CSS. |
| ربط `--radius-full` أيضاً | `rounded-full` في Tailwind 4.3 يبحث في الثيم أولاً ثم يسقط إلى `calc(infinity * 1px)`. القيمتان متطابقتان بصرياً، وربطه يستبدل قيمة Tailwind المصمَّمة للأشكال الدائرية بعدد سحري بلا فائدة. `--fn-radius-full` يبقى لـCSS المكتوب يدوياً. |
| إعادة تعريف `--radius` (الصنف المجرّد `rounded`) | متغيّر مُهمَل في Tailwind 4 (`theme.css` → «Deprecated»)، و`rounded` المجرّد = 4px خارج سلّم DESIGN.md أصلاً. استخدامه الوحيد (`LangSwitch`) صُحّح إلى `rounded-sm` بدل إعادة تعريف متغيّر مُهمَل. |
| تغيير `--radius-xl|2xl|3xl` | خارج سلّم DESIGN.md (sm/md/lg/full فقط)، والصفحة التسويقية تعتمد عليها كما هي — `BorderBeam`/`BeamCardBody` تحديداً مبنيّان على `--radius-2xl` وفرق 1px (`LESSONS.md` 2026-09-20 mask-composite). |
| نسخ السلّم إلى `packages/config/src/tailwind-preset.ts` | لا مستهلك له اليوم (يُصدَّر فقط)، ولا ظلال فيه أيضاً. نسخة رابعة بلا حارس تكرّر الخطأ نفسه (القاعدة 21). |

## الحارس (القاعدة 21)

`packages/ui/src/styles/tokens.test.ts` يقرأ النسخ الثلاث ويفشل إن تباعدت:
`DESIGN.md` → `rounded:` = `foumn-tokens.json` → `radii` = `--fn-radius-*` في `:root`، و
`--radius-sm|md|lg` في `@theme inline` تشير إلى `var(--fn-radius-*)`. يعمل ضمن `npm run test`
فيصل إلى CI مع بقية اختبارات `@foumn/ui`.

## جرد الأسطح المتأثرة

القيم: `rounded-sm` 4→8px · `rounded-md` 6→12px · `rounded-lg` 8→16px. لا يوجد أي
`rounded-sm` في المصدر قبل هذا التغيير، ولا أصناف جانبية (`rounded-s-*`/`rounded-t-*`…) على
هذا السلّم. `rounded` المجرّد (4px) و`rounded-full` و`rounded-xl|2xl` و`rounded-[…]` لا تتغيّر
— مُثبت بمقارنة `border-radius` المحسوب لكل عنصر (207 عنصراً على 1440، 203 على 390).

### `packages/ui` (يظهر في التطبيقين)

| المكوّن | الصنف | قبل → بعد | الحكم |
|---|---|---|---|
| `Button` | `rounded-md` | 6 → 12px | مقبول — المقصود في DESIGN.md (أزرار = md) |
| `Card` ← `TaskCard` | `rounded-lg` | 8 → 16px | مقبول — المقصود (بطاقات = lg) |
| `WorkerCard`, `EmptyState` | `rounded-lg` | 8 → 16px | مقبول |
| `ChecklistItem`, `IssueButton`, `PhotoGrid`, `Skeleton` | `rounded-md` | 6 → 12px | مقبول (هياكل `Skeleton` بارتفاع 16px تصير كبسولات — مقبول لهيكل نصّي) |
| `LangSwitch` الحاوية | `rounded-md` | 6 → 12px | مقبول |
| `LangSwitch` الزر الداخلي | `rounded` | 4px (لم يتغيّر) | **صُحّح إلى `rounded-sm` = 8px**: زر 4px داخل حاوية 12px بحشوة 4px يخلط حادّاً بناعم؛ 12 − 4 = 8 متّحد المركز وعلى السلّم |

### `apps/web` (استعمال مباشر)

`rounded-lg` → 16px على حاويات بحدود: `(host)/calendar`، `(host)/page`، `(host)/tasks/[id]`،
`(ops)/ops/{audit,kits,partners,page}`، `(partner)/partner/inventory`، `(worker)/w/page`،
`WorkerTaskFlow` (صندوق التأكيد). `rounded-md` → 12px على الحقول: `login/page` (×2)،
`DisputeAction`، `PropertySettingsForm`، `DisputeDecision`، `WorkerTaskFlow` (زر)، و
`BoardSection` (صندوق العرض المتعثّر). لا تشغيل لـ`apps/web` بلا قاعدة بيانات، فالسلاسل نفسها
مرسومة في معرض مكوّنات ثابت ومحكومة بصرياً: مقبولة. **ملاحظة لا تُعالَج هنا:** DESIGN.md يخصّ
الحقول بـ`sm` (8px) والكود يستعمل `rounded-md` (12px) — متابعة منفصلة.

### `apps/landing`

| السطح | الصنف | لو تُرك | الحكم والقرار |
|---|---|---|---|
| `HeroMockup` ← `TaskCard`/`WorkerCard` | `rounded-lg` (من `@foumn/ui`) | 8 → 16px | مقبول — داخل إطار جهاز 16px |
| `IconTile` حجم `sm` (36px) ×26 في الأقسام evidence/partners/guarantee/faq/waitlist | `rounded-lg` | 8 → 16px: دائرة تقريباً | **انكسر:** البلاطة الصغيرة صارت أكثر استدارة من `md` (48px، 12px). صُحّح إلى `rounded-sm` = 8px (شارة مربّعة في DESIGN.md) — مطابق للشكل المعتمد |
| `Evidence` صفوف قائمة التحقق (36px) | `rounded-lg` | 8 → 16px: كبسولات | **انكسر:** صُحّح إلى `rounded-sm` = 8px |
| `Evidence` مربّعات الصح (20px) | `rounded-md` | 6 → 12px: دوائر (تُقرأ اختيار راديو لا مربّع تحقّق) | صُحّح إلى `rounded-sm` = 8px (أقرب قيمة على السلّم لـ6px) |
| `Evidence` بلاطتا الحقيبة وQR (36px) | `rounded-lg` | 8 → 16px داخل صفوف `rounded-xl` = 12px | **انكسر:** حافة داخلية أكبر من الحاوية. صُحّح إلى `rounded-sm` |
| `BorderBeam`/`BeamCardBody` (الباقة المميّزة) | `rounded-2xl` + `calc(var(--radius-2xl) - 1px)` | لم يتغيّر | حلقة 1px سليمة — لا تغيّر في أي عنصر بقسم التسعير |

### كشف جانبي: Tailwind لا يفحص `packages/ui`

بعد تصحيح الصفحة التسويقية اختفى `.rounded-lg` من CSS المبني كلياً، فصارت بطاقة `@foumn/ui`
بلا حواف. السبب: الكشف التلقائي في Tailwind 4 يبدأ من مجلد التطبيق ويتخطّى `node_modules`
حيث يصل `@foumn/ui` برابط رمزي، ولا `@source` في أي من التطبيقين. فكل صنف يستعمله مكوّن مشترك
ولا يكرّره التطبيق لم يُولَّد يوماً — والنسخة المنشورة تؤكّد (`/_next/static/chunks/*.css`):
لا `size-3.5` (أيقونات `StatusBadge`/`TaskCard`/`WorkerCard` تُرسم بحجم lucide الافتراضي
24px)، لا `w-fit` (شريحة الحقيبة بعرض البطاقة)، ولا خلفيات/نصوص أربع من حالات `StatusBadge`
الخمس — والـ Hero يمرّ بها كلها قبل `completed`.

**القرار:** `@source "../components";` داخل `tokens.css` نفسه، لا في `globals.css` لكل تطبيق
— الملف الوحيد الذي يستورده كل مستهلك، فلا يحتاج تطبيق جديد أن يتذكّر (القاعدة 20: الحارس عند
نقطة الاختناق المشتركة). المرفوض: `@source` في كل `globals.css` (نسختان تُنسى الثالثة)،
و`@source` لـ`../` كاملاً (يفحص الاختبارات بلا حاجة). الأثر المرئي مقصود: الشارات والأيقونات
والشريحة تُرسم كما كُتبت مكوّناتها (لقطة «مقبولة» قبل/بعد). الحارس: اختبار في
`tokens.test.ts` يفشل إن لم يُحلّ أي `@source` إلى مجلد فيه `Card.tsx`.
