# Tasks — 0009 أساس الواجهة: الطباعة، الأرقام السعودية، والمكوّنات المشتركة

> **مُحدَّث بعد مراجعة الهوية البصرية** (`docs/product/05-mvp-change-review.md` §3 V-1…V-8 وبنود «0009» في §4):
> القسم 6 صار ملحق V-3 الكامل، والقسم 9 جديد لتثبيت `DESIGN.md` (V-8)، وصار التحقق والإغلاق القسم 10.
> **ترتيب التنفيذ:** 0 ← 1 ← 2 ← 3 ← 4 ← 5 ← 6 ← 9 ← 7 ← 8 ← 10 (القسم 9 قبل 7 و8 رغم ترقيمه، لتُرى
> اللقطات واللجان مقابل `DESIGN.md` النهائي).

المالكون: `design-ui-designer` للمواصفات والقيم، `design-brand-guardian` لاتساق التوكنز،
`engineering-frontend-developer` للمكوّنات والخطوط، `engineering-i18n-engineer` لدوال التنسيق،
`testing-accessibility-auditor` للتباين والتركيز. الجدول الكامل: «توجيه الوكلاء» في آخر الملف.

**قواعد التنفيذ:** (1) كل بند تنفيذي يسبقه بند اختبار فاشل مكتوب ومُجرَّب (يُنقل مخرج الفشل).
(2) لا `npm install` من وكيل فرعي — المنسّق وحده يثبّت (إن أُذن بالبند 0.1). (3) الأقسام 3 و4 و5
متسلسلة على وكيل واحد (تحرّر `tokens.css` و`DESIGN.md` معاً)؛ بعد دمجها يجوز تفريع القسم 6 على
شجرات عمل معزولة لكلٍّ منها (القاعدة 17)، ونقاط التعارض المشتركة — `packages/ui/src/index.ts`
و«مخزون المكوّنات» في `DESIGN.md` — يدمجها المنسّق.

## 0. الأسئلة المسبقة (بنود «اسأل أولاً»)

- [x] 0.1 أسئلة س1–س10 (`design.md` §9) **أُجيبت: الافتراضات كلها مقبولة** (المنسّق، 2026-10-30) — تُنفَّذ.
      بنود «اسأل أولاً» الرسمية الثلاثة تبقى تمرّ بإذن التنفيذ عند بلوغها: **س7** devDependencies لاختبار
      التفاعل (6.0)، **س8** تعديل `.github/workflows` (الافتراض: لا تعديل، 5.8)، **س6** `sonner` (الافتراض:
      Radix، لا تبعية). قبول الافتراض لا يغني عن إذن التثبيت.

## 1. خط الأساس (قبل أي تعديل)

- [ ] 1.1 لقطات «قبل» للصفحة التسويقية: نهار/ليل × 1440/390، بعد تمرير الصفحة برمجياً حتى
      النهاية وانتظار انتهاء كل `Reveal` (القاعدة 16)
- [ ] 1.2 معرض ثابت مؤقت (خارج المستودع، في `scratchpad`) للمكوّنات الـ13 القائمة بكل حالاتها،
      و«قبل» بالمصفوفة نفسها (+ `ur` لـ`StatusBadge`/`IssueButton`/`WorkerCard`)
- [ ] 1.3 قياس بايتات `woff2` المحمّلة لكل من `apps/web` و`apps/landing` من مخرج `next build`،
      وزمن LCP للهبوط، وتسجيلها في `design.md` §1.3
- [ ] 1.4 `npx @google/design.md lint DESIGN.md` — تسجيل المخرج الحالي حرفياً (المتوقع 0 أخطاء
      وتحذيرات `orphaned-tokens` المذكورة في رأس `DESIGN.md`)؛ وتشغيل `typecheck`/`lint`/`test` لتسجيل
      عدّ الاختبارات الأساسي
- [ ] 1.5 جرد خط الأساس لحارس الاستعمال: قائمة ملفات `apps/web` التي تكتب `text-xs|sm|base|lg|
      xl|2xl|3xl|4xl`، وأصناف `font-*` على كل عائلة (تغذّي 3.2 و3.8)، وأصناف `*-kit*` (تغذّي 6.2)

## 2. اعتماد التصميم — كتابة المواصفات (`draft`)

بوابة Stitch (`AGENTS.md` سير العمل 6). المكوّنات الأربعة مبنية في الكود ولا تصدير Stitch لها
(`design.md` §6)، فالمواصفة عكسية.

- [ ] 2.1 `design/stitch/shared-components/status-badge/spec.md` من `_TEMPLATE/spec.md`:
      الحالات الإحدى عشرة وتجميعها على النغمات الخمس، لون + نص + أيقونة، الفاتح والداكن (الأزواج
      المقيسة في `design.md` §5)، 360px، لا «لا ينطبق» بلا سبب
- [ ] 2.2 `task-card/spec.md` — بطاقة المهمة في الأدوار الثلاثة (مضيف/شريك/عمليات)، أطرافها
      الاختيارية (عامل/قائمة تحقق/حقيبة/تذييل)، التفاف سطرين على 360px
- [ ] 2.3 `worker-card/spec.md` — «الثقة قبل الباب»: ± صورة ± موثّق، `Avatar` بدل المضمَّن
- [ ] 2.4 `progress-bar/spec.md` — قائمة التحقق وحالة الرفع، `Numeric` للعدّاد، `role="progressbar"`
- [ ] 2.5 كل `spec.md`: «رابط Stitch» = «لا ينطبق — لا تصدير؛ المرجع البصري لقطات معاينة حيّة للمكوّن
      (مهمة 1.2/8.2)» **(قاعدة V-7 تُسجَّل في 7.4)**، وقسم «أسئلة مفتوحة» إما فارغ أو مجاب (CHECKLIST §7)

## 3. الطباعة

### الاختبار أولاً

- [ ] 3.1 `packages/ui/src/styles/typography.test.ts` — يفشل: لكل من المستويات الاثني عشر (تشمل `numeric-lg` 20/28/600 و`numeric-xl` 30/40/600)، تطابق
      (عائلة · حجم · وزن · ارتفاع سطر · تباعد حروف) بين رأس YAML في `DESIGN.md` ↔ `typography.levels`
      في JSON ↔ `--fn-text-<n>*` في `:root` (تحويل `rem×16`) ↔ ربط `--text-<n>*` في `@theme inline`؛
      الأحجام ⊂ `typography.scale`؛ ارتفاع السطر مضاعف 4px عدا `body-ur`؛ نسبة ≥ 1.6 (نص ≤ 16px)
      و≥ 1.5 (تسميات) و≥ 1.4 (عناوين: 36/52 · 30/44 · 24/36 · 20/28 — V-4)؛ كتلة `:lang(ur)` تعيد
      تعريف `--fn-font-sans|display` وأوزان ارتفاع السطر **و`label-sm` بـ14px/600**؛ وسلسلة
      `--fn-font-naskh` = Noto Naskh ← Plex Sans Arabic ← serif. يُنقل
      مخرج الفشل (المتوقع: كل فحوص المستويات تفشل لغياب المفاتيح)
- [ ] 3.2 `type-usage.test.ts` — يفشل: لا `text-xs…4xl` في `packages/ui/src/components`؛ ratchet
      لـ`apps/web` بقائمة 1.5 (لا ملف جديد، ويفشل إن نُظّف ملف وبقي في القائمة)؛ لا `font-bold|light|
      extrabold|black|thin` ولا `tracking-*`؛ اقتران `text-display-*|headline-*` بـ`font-display`
      و`text-numeric|numeric-lg|numeric-xl` بـ`font-mono`
- [ ] 3.3 `packages/ui/src/lib/cn.test.ts` — يفشل: `cn("text-body-sm","text-muted")` يُبقي الاثنين،
      `cn("text-body-sm","text-label-sm")` يُبقي الأخير، `cn("text-display-lg","font-semibold")` يُبقيهما

### التنفيذ

- [ ] 3.4 كتابة القيم (`design.md` §1.1، **بقيم V-4 المعدَّلة للعناوين**) في المصادر الثلاثة: رأس YAML (`fontWeight` `lineHeight`
      `letterSpacing`)، `typography.levels` في JSON (مع إبقاء `scale`)، متغيّرات `--fn-text-*` في
      `:root` — اختبار 3.1 يمرّ، وتغيير ارتفاع سطر واحد مؤقتاً في نسخة واحدة يُفشله
- [ ] 3.5 ربط `--text-<n>*` في `@theme inline` وكتلة `:lang(ur)` (`design.md` §1.2: Naskh للـsans والـdisplay، `label-sm` 14px/600،
      ارتفاعات 1.9/1.6) وسلسلة احتياط `--fn-font-naskh`. `body-ur` يبقى 1.9 ولا يتغيّر
- [ ] 3.6 `extendTailwindMerge` في `cn.ts` بمجموعة `font-size` تضم الأسماء الاثني عشر — 3.3 يمرّ
- [ ] 3.7 **تحقّق CSS المبني** (`next build` ثم فحص ملف CSS الناتج، القاعدة 15): `.text-body-md`
      يحمل `font-size` و`line-height` و`font-weight`؛ `font-semibold` يتغلّب على وزن المستوى مهما
      كان الترتيب؛ تحت `:lang(ur)` تحلّ `font-display` إلى النسخي. يُثبَّت الأول والثالث باختبار.
      إن لم تُولَّد المفاتيح الفرعية في Tailwind 4.3.3: التراجع إلى `@utility` لكل مستوى (`design.md`
      §8) **وتحديث 3.1 قبل المتابعة**
- [ ] 3.8 **الخطوط:** تدقيق `grep` للأوزان المستعملة فعلاً على كل عائلة (من 1.5)؛ ضبط `weight` في
      `apps/web/app/[locale]/layout.tsx` و`apps/landing/app/layout.tsx` للمجموعة المبرَّرة
      (`design.md` §1.3) بتعليق يسمّي مصدر كل وزن؛ إضافة `IBM_Plex_Mono` للهبوط
      (`subsets:["latin"]`، `preload:false`)، وإبقاء `next/font/google`؛ قياس البايتات وLCP بعد
      ومقارنتها بـ1.3 — إن لم ينقص المجموع يُترك التقليص ويُسجَّل سبب الترك
- [ ] 3.9 ترحيل مكوّنات `@foumn/ui` القائمة من `text-xs|sm|base|lg|xl` إلى المستويات الجديدة
      (`StatusBadge` `TaskCard` `WorkerCard` `ProgressBar` `ChecklistItem` `IssueButton` `PhotoGrid`
      `CountdownTimer` `EmptyState` `LangSwitch` `Button`) مع الحفاظ على الارتفاعات الثابتة للأزرار؛
      3.2 يمرّ لـ`packages/ui`. (ترحيل `WorkerCard` الطباعي — الاسم `body-md/600` والشركة/«موثّق» `body-sm` — يتمّ في 6.3.2)
- [ ] 3.10 `DESIGN.md` → Typography: حذف «الأوزان وارتفاعات السطر غير مثبّتة بعد»، جدول المستويات
      الكامل، قواعد الاقتران وتباعد الحروف و«Mono للمبالغ والعدّادات فقط»، وقاعدة الأردية و`headline-md` لعناوين الأقسام / أسماء القوائم `body-md/600` (V-8 يجمعها في القسم 9)؛ تحديث
      `design/tokens/foumn-tokens.json` → `meta.note` للإشارة إلى `levels`

## 4. الأرقام والتواريخ السعودية

### الاختبار أولاً

- [ ] 4.1 `packages/i18n/src/format.test.ts` — يفشل: لكل لغة من الثلاث، `formatSar(8500)` →
      رقم `85.00` + رمز (`ر.س`|`SAR`) بلا علامات `U+200E/200F/061C` ولا نقطة ختامية؛ الصفر؛ السالب
      `-85.00`؛ ملايين `1,234,567.00`؛ غير صحيح يُرفض؛ `formatSarParts` يطابق `text`؛ `formatDate`
      «الخميس 10 سبتمبر» (بلا فاصلة، بلا سنة لسنة الرياض الجارية بـ`now` مُحقَن) وبالسنة لغيرها؛
      منتصف الليل في الرياض (21:00 UTC) يقع في يوم الرياض؛ `formatTime` بنمط `4:00 م` / `12:00 م` /
      `11:40 ص` في `ar` وبـ`AM`/`PM` (`4:00 PM`) في `en` و`ur` (V-4)؛ `formatPercent(0.15)` → `15%`؛ **لا رقم هندي-عربي في أي مخرج**؛ التقويم ميلادي حتى
      حين يُمرَّر وسم يفرض غيره. الاختبارات تثبّت البنية بـregex حيث يتفاوت ICU
- [ ] 4.2 `intl-chokepoint.test.ts` — يفشل (يجد `core/pricing/vat.ts`): لا `Intl.NumberFormat|
      DateTimeFormat` ولا `toLocale(Date|Time)?String` خارج `packages/i18n/src/format.ts`
- [ ] 4.3 `numerals.test.ts` — لا `[٠-٩۰-۹]` في كتالوجات `ar`/`ur` ولا مصدر `packages/ui` و`apps/web`
      و`apps/landing` (يمرّ من البداية — حارس لا مُصلح؛ يُقال ذلك في المخرج)

### التنفيذ

- [ ] 4.4 `format.ts`: تثبيت `ca-gregory` و`nu-latn` في وسم واحد، `formatSar` الجديد (بناء من
      `formatToParts`، حذف `toArabicNumerals`)، `formatSarParts`، `formatDate`، `formatTime`،
      `formatNumber`، `formatPercent`؛ تحديث `formatDateTime`/`formatTimeWindow`؛ تصدير من
      `packages/i18n/src/index.ts`
- [ ] 4.5 حذف `formatSar` من `packages/core/src/pricing/vat.ts` ونقل اختبارها إلى 4.1؛ تحقّق أن
      `core` لا يُصدّرها من `index.ts` ولا مستدعي لها (`grep` يثبّت) — 4.2 يمرّ
- [ ] 4.6 اختبار `Money.test.tsx` و`Numeric.test.tsx` يفشلان (بنية `renderToStaticMarkup`: `<bdi>`،
      `font-mono` للرقم و`font-sans` للرمز، `tabular-nums`، `dir="ltr"` للرموز، الصنف `text-numeric`، **وخاصية `size` `md|lg|xl` ← `text-numeric|-lg|-xl` بالوزنين 500/600 ويتبعها الرمز**)
      ثم `Money.tsx` و`Numeric.tsx` وتصديرهما؛ ترحيل `ProgressBar` و`CountdownTimer` إلى `Numeric`
- [ ] 4.7 `DESIGN.md` → فقرة «الأرقام والتواريخ»: سياسة §2.1 كاملة (الأرقام، التقويم، الرمز، الوقت،
      التاريخ، النسبة) وقاعدة «التنسيق من `@foumn/i18n` فقط»؛ تحديث `foumn-arabic-ui/SKILL.md`
      (مثال `ar-SA-u-nu-latn` ينقصه `ca-gregory`) — مهارة محلية (`foumn-*`) لا مورَّدة، فتعديلها جائز؛
      تُذكر في التقرير

## 5. اللون والوصولية آلياً

### الاختبار أولاً

- [ ] 5.1 `packages/ui/src/styles/colors.test.ts` — يفشل: (أ) تطابق `colors:` في `DESIGN.md` ↔
      `color.light` ↔ `:root`؛ `color.dark` ↔ كتلتي الداكن (وبينهما)؛ ↔ `foumnColors|foumnColorsDark`
      في `tailwind-preset.ts` (**المتوقع: يفشل على `ink` الداكن `#E7EEEF`**)؛ (ب) AA لكل زوج
      `components` في `DESIGN.md`؛ (ج) قائمة الأزواج الفعلية في الوضعين (`design.md` §5.1.3)
      بحدّ 4.5 للنص و3 لغير النص؛ (د) **تأكيد V-1:** `kit-soft|kit-text` = `status-needs-attention-soft|-text` فاتحاً، و`kit` = `status-needs-attention` وكذلك `soft`/`text` داكناً — يوثّق التساوي مقصوداً ويفشل إن تغيّر أحدهما وحده (`design.md` §5.4)
- [ ] 5.2 `elevation.test.ts` — تطابق `shadows` و`overlay` (`scrim`) و`motion` في JSON ↔ `tokens.css`
      (يفشل لغياب `--fn-scrim`)
- [ ] 5.3 حارس التركيز: لا `outline-none|focus:outline-none|focus-visible:outline-none` في
      `packages/ui` إلا مع `focus-ring`؛ وكتلة `prefers-reduced-motion: reduce` في `tokens.css` تضبط
      `animation-duration` و`transition-duration` و`scroll-behavior` (يمرّ — حارس)

### التنفيذ

- [ ] 5.4 إصلاح انجراف `tailwind-preset.ts` (`ink` الداكن `#E7EEF0`) — أو حذف النسخ المكرَّرة منه إن
      ثبت أن لا مستهلك لها؛ 5.1 (أ) يمرّ. القرار يُسجَّل في `design.md` كتعديل لا يخالف §5.1
- [ ] 5.5 `--fn-scrim` (فاتح/داكن) في JSON `overlay` و`tokens.css` (+ `--color-scrim` في `@theme
      inline`) وجدول Elevation في `DESIGN.md` — 5.2 يمرّ
- [ ] 5.6 `@utility focus-ring` (outline قائم) في `tokens.css`؛ ترحيل `Button` `LangSwitch`
      `IssueButton` `ChecklistItem` إليه واستبدال السلسلة المنسوخة — لقطات التركيز ± `forced-colors`
- [ ] 5.7 إضافة مداخل `components` في رأس `DESIGN.md` للجديد المرئي (`field-input` · `dialog` ·
      `toast-error` · `data-table-header`) ليفحصها `design.md lint` وتفحصها 5.1 (ب)، ثم
      `npx @google/design.md lint DESIGN.md` — المتوقع 0 أخطاء
- [ ] 5.8 (مشروط بإذن س8) إدراج `design.md lint` في `.github/workflows/ci.yml`؛ بلا إذن: يبقى
      الاختبار الآلي 5.1 هو المنفّذ في CI، ويُكتب هذا في `PROGRESS.md`

## 6. المكوّنات المشتركة — ملحق V-3

كل مكوّن: اختبار فاشل (`renderToStaticMarkup`: بنية، ARIA، الأصناف، كل الحالات) ← تنفيذ ← تصدير من
`index.ts` ← سطر في «مخزون المكوّنات» بـ`DESIGN.md` ← فحص فاتح/داكن في لقطة المعرض. لا نص مضمَّن في
أي منها. **ملحق 0009 يُوقَّع كاملاً قبل بدء الموجة 2** (0011/0012/0014 تستورده) — فالأولوية داخل
القسم: 6.1 ثم 6.2 ثم 6.5 ثم 6.4 ثم 6.8–6.9. مسموح تفريعها على شجرات عمل معزولة بعد دمج الأقسام 3–5
في أربع مجموعات: **أ** (6.2 6.3)، **ب** (6.4)، **ج** (6.1 6.5 6.6 6.7)، **د** (6.8 6.9 6.10 6.11 6.12)؛
وتبقى 6.1 سابقة للمجموعتين ب وج.

- [ ] 6.0 (اسأل أولاً — س7، الافتراض مقبول من المؤسس لكنه يمرّ بإذن التنفيذ) تثبيت `jsdom` +
      `@testing-library/react` + `user-event` كـdevDependencies في `@foumn/ui` **بيد المنسّق**،
      وتهيئة `environment` لملفات `*.dom.test.tsx` وحدها. إن لم يُؤذن: سلوك التفاعل يُقاس بـPlaywright
      على المعرض (يُدوَّن في 8.2)
- [ ] 6.1 `DirectionProvider` — اختبار ثم تنفيذ؛ لفّه في `apps/web/app/[locale]/layout.tsx` بقيمة
      `dir` المحسوبة هناك
- [ ] 6.2 `StatusPill` و`Banner`:
  - [ ] 6.2.1 اختبارات تفشل: `StatusPill` يُصدّر خمس نغمات بأصناف `status-*-soft/-text` الصحيحة، و`label`
        و`icon` إلزاميان (نوع + عدم عرض بدونهما)؛ `Banner` يرسم النغمة والأيقونة الافتراضية والعنوان
        والوصف والإجراء، و`role="alert"` لـ`failed` و`status` لما عداه
  - [ ] 6.2.2 تنفيذ `StatusPill` ثم جعل `StatusBadge` غلافاً رفيعاً فوقه (خريطة الحالات الإحدى عشرة
        بلا تغيير، وخاصية `label?` اختيارية)؛ اختبار `StatusBadge.test.ts` القائم يبقى أخضر
  - [ ] 6.2.3 تنفيذ `Banner`
- [ ] 6.3 `Avatar` و`KitBadge` وترحيل `WorkerCard`/`TaskCard`:
  - [ ] 6.3.1 اختبارات: `Avatar` (ثلاثة أحجام 32/44/64، حرفان أوليان، أيقونة عند غياب الاسم والصورة)؛
        `KitBadge` (`ok` دائماً `PackageCheck` + نص غير فارغ بألوان `kit`؛ `short` دائماً `AlertTriangle` +
        نص بنغمة `needs-attention` **وليس** ألوان `kit`)؛ **اختبار تمايز V-1:** أيقونة `KitBadge ok` ≠
        أيقونة `StatusPill needsAttention`/`Banner needsAttention`/`KitBadge short`، والنص غير فارغ في الأربعة
  - [ ] 6.3.2 تنفيذ، ثم ترحيل `WorkerCard` إلى `Avatar` مع **الاسم `body-md` بـ600 واسم الشركة و«موثّق»
        `body-sm`** (يُحكَم باللقطة — تغيّر مرئي مقصود)، وترحيل `TaskCard` إلى `KitBadge`
  - [ ] 6.3.3 حارس حصر أصناف `*-kit*` بقائمة الملفات المسموحة (من 1.5)
- [ ] 6.4 عائلة `Field` + `Checkbox`/`RadioGroup`/`SegmentedControl`:
  - [ ] 6.4.1 اختبارات: `Field` (ربط `label for`، `aria-describedby` للتلميح ثم الخطأ، `aria-invalid`،
        `aria-required`، أيقونة+نص للخطأ سطري، `md`/`lg`، حجم الخط 16px، `border-muted`)، **`adornment`**
        (`start`/`end` منطقيان، `aria-hidden` ما لم يُسمَّ، حلقة التركيز على الغلاف، `Numeric` بداخله)،
        `Checkbox` (الصف `min-h-touch`، التسمية مربوطة، المحدَّد بعلامة لا لون وحده)، `RadioGroup`،
        `SegmentedControl` (`aria-label` إلزامي، المحدَّد `accent-soft` لا `accent` مصمتاً)
  - [ ] 6.4.2 تنفيذ الستة
  - [ ] 6.4.3 اختبار يفشل: لا `<input|textarea|select>` مرئي في `apps/web` خارج `@foumn/ui` (يستثني
        `type="file"` المخفي كما يفعل `field-radius.test.ts`)
  - [ ] 6.4.4 ترحيل `login/page.tsx` (×2) و`DisputeAction` و`PropertySettingsForm` و`DisputeDecision`
        إلى `Field`؛ حذف `field-radius.test.ts` **بعد** نجاح 6.4.3. ينبّه التقرير مالك 0012 إلى حذف
        `AddWorkerSheet` من قائمة ذلك الاختبار بدل إضافته (انتفى الاختبار)
- [ ] 6.5 `Dialog` بالشكلين:
  - [ ] 6.5.1 اختبارات: يطلب `title`؛ `description` اختياري؛ `hideTitle` يبقي القارئ؛ `variant="dialog"`
        (مركزي `max-w-md`) و`variant="drawer"` (سفلي < `md` بـ`inset-x-0 bottom-0 rounded-t-lg`
        وجانبي من `md` بـ`inset-y-0 end-0`)؛ زر الإغلاق `size-touch` عند `end-3`؛ `bg-scrim`؛ الطبقات
        `z-40/50`؛ ± اختبار تفاعل (حبس التركيز/إرجاعه/`Esc`) حسب 6.0
  - [ ] 6.5.2 تنفيذ؛ وكتابة ملاحظة في تقريره: **`Sheet`/`TaskDrawer`/`ImpactSheet` لا تُبنى** (0012/0014/0016
        تستعمل `Dialog variant="drawer"`)
- [ ] 6.6 `Toast` + `ToastProvider` + `useToast`: اختبارات (النبرات الثلاث بنص+أيقونة، `role=status|
      alert`، المهلتان، أقصى 3، التموضع أعلى) ثم تنفيذ
- [ ] 6.7 `Tabs`: اختبارات (`role=tablist|tab|tabpanel`، `min-h-touch`، النشط) ثم تنفيذ؛ ± تفاعل سهم RTL
      حسب 6.0 (يعتمد على 6.1)
- [ ] 6.8 `DataTable` بالخصائص الخمس:
  - [ ] 6.8.1 اختبارات: `caption` إلزامي في النوع، `th scope`، عمود `numeric` بـ`text-end` و`Numeric`؛
        `cardsBelow` (`md` افتراضي/`lg`/`never`) يعرض الجدول والبطاقات بأصناف الإخفاء الصحيحة؛ `density`
        (40/48px)؛ `stickyHeader`؛ `rowAction` (عمود أخير برأس `sr-only` وتذييل بطاقة)؛ `loadMore` بـ`href`
        وبـ`onClick` وحالة `loading`؛ `emptyState`؛ `primary` عنوان البطاقة
  - [ ] 6.8.2 تنفيذ (مكوّن خادم، وزر «تحميل المزيد» وحده جزء عميل)
- [ ] 6.9 `BottomBar` الموسَّع: اختبارات (`sticky`، الحشوة الآمنة، `primary` إلزامي بعرض كامل،
      `secondary` و`summary` اختياريان، لا يُرسم مع `RoleNav` — فحص بنيوي على `layout.tsx` الأربعة)،
      تنفيذ؛ **لا ترحيل `WorkerTaskFlow` هنا** (0011) — يُذكر في تقريره
- [ ] 6.10 `EmptyState` + `illustration`: اختبار (الخانة `aria-hidden`، ارتفاع أقصى 160px، الأيقونة بديل)،
      ثم الرسوم الأربع `NoTasks` `NoUnits` `AllCovered` `NoInvoices` في `packages/ui/src/illustrations/`
      مع **اختبار يفشل على أي hex حرفي أو `fill`/`stroke` بلون خارج التوكنز أو صنف `kit`**
- [ ] 6.11 `TaskCard` — الواجهة الأساسية: اختبارات (`alert {tone,label}` بنغمتين فقط وبنص+أيقونة،
      `kind {value,label}` للقيم الأربع، `kit {label,state}` عبر `KitBadge`، التوافق مع `kitTier`
      القائم، تذييل بإجراء أساسي واحد) ثم تنفيذ؛ وإضافة `TaskKind` إلى `lib/types.ts` بتعليق
      «التزامن اليدوي» مع `@foumn/core`
- [ ] 6.12 `PhotoGrid` + `pairs`: اختبارات (صفوف أزواج بـ**قبل أولاً** عند `start`، التسمية فوق الزوج،
      فتحة ناقصة بإجراء الإضافة نفسه، `beforeLabel`/`afterLabel` بخاصية، الوضع القائم `slots` لا يتغيّر)
      ثم تنفيذ
- [ ] 6.13 تصدير الكل من `packages/ui/src/index.ts`، ثم سطر لكل مكوّن في «مخزون المكوّنات» بـ`DESIGN.md`
      وتحديث قسم «كيف تضيف مكوّناً جديداً» إن لزم؛ فحص `design/handoff/CHECKLIST.md` §1–§6 لكل مكوّن
- [ ] 6.14 اختبار تكامل بسيط: كل ما في «مخزون المكوّنات» مُصدَّر من `index.ts` والعكس (يمنع
      قائمة وثيقة منجرفة — القاعدة 21)

## 7. اعتماد المكوّنات المشتركة (`approved`)

- [ ] 7.1 `design-persona-walkthrough` لكل مواصفة: `status-badge` ← أبو فهد وأحمد؛ `task-card` ← أبو
      فهد وأم سعود وأحمد؛ `worker-card` ← أبو فهد ورشيد؛ `progress-bar` ← رشيد. يُسجَّل كل ملاحظة
- [ ] 7.2 `design-ui-finish-gate-reviewer` على `design/handoff/CHECKLIST.md` بنداً بنداً لكل مواصفة؛
      أي بند «لا ينطبق» بسبب مكتوب. ويتحقق المراجِع من: عدم اجتماع `BottomBar` و`RoleNav`، وتمايز أيقونة
      الحقيبة عن أيقونة التحذير (V-1)، وأن `Dialog variant="drawer"` هو الورقة السفلية الوحيدة
- [ ] 7.3 تعديل الحالة إلى `approved` في الأربع، وتحديث `design/stitch/shared-components/README.md`
- [ ] 7.4 **قاعدة V-7:** تسجيل «يُقبل `spec.md` عكسي مع لقطات معاينة حيّة دليلاً عند غياب تصدير Stitch» في
      `design/README.md` (قسم «ماذا يرفقه المصمم») وفي `design/handoff/CHECKLIST.md` §7 (بندا الرابط والصورة
      يقبلان «لا ينطبق — لا تصدير» مع سبب سطر واحد)، مع حصرها بالمكوّنات المبنية والمعتمدة بالكود لا الشاشات
      الكاملة الجديدة

## 8. اللقطات «بعد» والحكم

- [ ] 8.1 إعادة 1.1 بالمصفوفة نفسها (1440/390 × فاتح/داكن) على الهبوط بعد تمريره، وجدول حكم
      «تغيّر / مقبول / صُحّح» لكل سطح متغيّر (`HeroMockup`، `Evidence`، `Pricing`)؛ تصحيح ما ينكسر
- [ ] 8.2 إعادة 1.2 + معرض المكوّنات الجديدة (فاتح/داكن × `ar`، و`en` للحقول والجدول والإشعار،
      و`ur` لما حُدِّد في `design.md` §7) — تحقّق: قصّ أطراف الحروف في الأسطر الملفوفة، تغطية الحروف
      الأردية في عنوان `headline-lg`، ارتفاع صف الشارة، `display-lg` بسطرين عند 390px، حدّ الحقل
      `muted` (س4)، تعتيم الحوار في الداكن، `forced-colors` للتركيز، **تمايز `KitBadge` عن `StatusPill needsAttention` جنباً إلى جنب (V-1)**،
      `Dialog drawer` (سفلي 390px / جانبي ≥ 768px) بموافقة مالكي 0014/0016 على الشكل الجانبي، وأزواج
      `PhotoGrid pairs`، و`Money|Numeric` بالأحجام الثلاثة، و`EmptyState` بالرسوم الأربع في الوضعين
- [ ] 8.3 تعديل القيم المقترحة في `design.md` §1.1 إن أثبتت اللقطات قصاً أو ازدحاماً — **بالترتيب:**
      الاختبار 3.1 أولاً ثم المصادر الثلاثة (لا تعديل في نسخة واحدة)
- [ ] 8.4 `implemented` للمواصفات الأربع بعد ترحيلها إلى المستويات وقبول اللقطات

## 9. تثبيت `DESIGN.md` دفعة واحدة (V-8)

مهمة واحدة مفصَّلة، تُنفَّذ **بعد** الأقسام 3–6 (لأنها توثّق ما تقرَّر وبُني) وقبل 8.1 كي تُرى اللقطات
مقابل الوثيقة النهائية. تعديل واحد متّسق على `DESIGN.md` (ورأس YAML حيث يلزم) و`foumn-tokens.json` و
`design/README.md`؛ وكل بند له قيمة آلية يمرّ بحارسه (3.1 · 5.1 · 5.2 · 6.14).

- [ ] 9.1 اختبار يفشل أولاً: `DESIGN.md` يحوي الأقسام المطلوبة (عناوين مرساة يفحصها اختبار صغير:
      جدول الطباعة، سياسة الأرقام، `--fn-scrim`، حدود الحقول، جدول النغمات، مقياس `z`، نقاط الكسر،
      شخصية العمليات، نمط التأكيد، سياسة البيانات القديمة، قاعدة `kit`/`needs-attention`)، وجدول
      «خريطة الشاشات» يحوي المسارات المصحَّحة، ولا يحوي جملة «غير مثبّتة بعد»
- [ ] 9.2 تنفيذ بنود `design.md` §10 كلها (16 بنداً) في `DESIGN.md`:
  - [ ] 9.2.1 جدول الطباعة النهائي (12 مستوى + الأردية + سلسلة الاحتياط) — يشمل `numeric-lg|xl`
  - [ ] 9.2.2 سياسة الأرقام والتواريخ (§2.1) و«التنسيق من `@foumn/i18n` فقط»
  - [ ] 9.2.3 `--fn-scrim` في جدول Elevation، وحدود الحقول `muted` ولماذا
  - [ ] 9.2.4 **جدول نغمات موحَّد:** كل مفردة (مهمة: الإحدى عشرة؛ فاتورة؛ كشف تحويل؛ شدّة SLA `risk_stage`)
        ← نغمة واحدة + أيقونة + نص. مفردات الفاتورة والكشف والشدّة تُقرأ من 0017/0018/0008 وقت التنفيذ
        (لا تُخمَّن)، وأي مفردة بلا نغمة تُسجَّل سؤالاً لمالكها. قاعدة V-2: التنبؤ `needs-attention`،
        و`failed` للمتعثر فعلاً؛ إجراء التعافي `primary` والهدّام وحده `danger`
  - [ ] 9.2.5 مقياس `z` (0 · 10 · 40 · 50 · 60)
  - [ ] 9.2.6 نقاط الكسر: `md=768` (بطاقات↔جدول) · `lg=1024` (غلاف مكتبي) · `xl=1280`، وجدول **عرض الغلاف
        لكل دور** (العامل `max-w-lg`؛ المضيف والشريك `max-w-2xl` ثم `max-w-5xl` من `lg`؛ العمليات
        `max-w-5xl` من `lg` و`max-w-7xl` من `xl`) — مقترح يعرضه المنسّق على مالكي 0011–0016 قبل الاعتماد
  - [ ] 9.2.7 **شخصية العمليات** (خامسة): اسم ووصف مقترحان يعتمدهما المؤسس
  - [ ] 9.2.8 **تصحيح خريطة الشاشات:** `/w/uploads` شاشة مستقلة، `/onboarding`، `/w/offline`، `/r/<token>`،
        «طريقة الدفع» (مضيف)، وقسم «تحويلات متعثرة» في `ops/partners`؛ ومحاذاة جدول التوجيه في
        `design/README.md` معه
  - [ ] 9.2.9 تفسير «إجراء أساسي واحد» **لكل بطاقة/صف/نافذة**
  - [ ] 9.2.10 نمط التأكيد: الخطأ سطري بجوار الحقل/البطاقة، النجاح `Toast` إن لم يغيّر القائمة
  - [ ] 9.2.11 سياسة البيانات القديمة: محتفظ بها (بشارة «قديمة») للشريك والعمليات، **ممنوعة** في «اليوم»
        للمضيف — وتسجيل أن `design/stitch/host/today/spec.md` (`draft`) يخالفها ويصحّحه 0016
  - [ ] 9.2.12 قاعدة `kit`/`needs-attention` (V-1، `design.md` §5.4)
  - [ ] 9.2.13 استثناء `Avatar` 44px (خارج سلّم التباعد، غير تفاعلي)
  - [ ] 9.2.14 قواعد الطباعة الاستعمالية: `headline-md` لعناوين الأقسام، أسماء القوائم `body-md` بـ600،
        `WorkerCard` اسم الشركة/«موثّق» `body-sm`
  - [ ] 9.2.15 «مخزون المكوّنات» الموسَّع (من 6.13) وقواعد `Dialog` الشكلين و`DataTable` والـ`BottomBar`
  - [ ] 9.3 اختبار 9.1 يمرّ؛ و`npx @google/design.md lint DESIGN.md` — المتوقع 0 أخطاء، وأي تحذير جديد غير
      `orphaned-tokens` المعروفة يُعالَج قبل المتابعة

## 10. التحقق والتوثيق والإغلاق

- [ ] 10.1 الأوامر ومخرجها المتوقع (يُنقل المخرج الفعلي، لا الانطباع):

  | الأمر | المتوقع |
  |---|---|
  | `npm run typecheck` | 7/7 حزم ناجحة |
  | `npm run lint` | 7/7، صفر تحذيرات (الخصائص المنطقية مفروضة) |
  | `npm run test` | أخضر؛ العدد = خط الأساس (1.4) + الاختبارات الجديدة (يُسجَّل الرقم) |
  | `npm run build` | `next build` ينجح للتطبيقين؛ CSS الناتج يحوي `text-body-md` وأخواتها و`focus-ring` و`bg-scrim` |
  | `npx @google/design.md lint DESIGN.md` | **0 أخطاء**؛ التحذيرات `orphaned-tokens` المقصودة فقط |
  | `openspec validate 0009-ui-foundation-typography-numerals --strict` | `Change '0009-ui-foundation-typography-numerals' is valid` |
  | `openspec validate --all --strict` | كل التغييرات والقدرات صالحة (حارس CI) |

  `test:rls` غير ذي صلة (لا لمس لـ`packages/db`)، ويُذكر ذلك صراحةً في التقرير.
- [ ] 10.2 `PROGRESS.md`: سطر في «سجل التحديثات» (اللوحة السريعة أولاً)، علامة 0009 في الموجة 1،
      وبند «`design.md lint` غير مدرج في CI» إن لم يُؤذن (5.8)، وبنود مفتوحة جديدة: (أ) إزاحة `needs-attention` برتقالياً —
      قرار مؤسس لاحق (V-1)، (ب) اعتماد الشكل الجانبي لـ`Dialog drawer` مع 0014/0016، (ج) مفردات نغمات الفاتورة
      والكشف وشدّة SLA في جدول النغمات إن بقيت ناقصة
- [ ] 10.3 `LESSONS.md`: مُدخل + سطر في «القواعد المستخلصة» لكلٍّ مما فاجأ فعلاً. مرشّحان محتملان
      (يُثبَّتان أو يُسقطان بحسب ما يحدث): (أ) `tailwind-merge` يعامل أي `text-<مجهول>` لوناً فيُسقط
      الأصناف المخصّصة بصمت ⇒ عرّفها له عند إنشائها؛ (ب) `Intl` بوسم لغة يرث تقويم/ترقيم ICU ⇒
      ثبّتهما صراحةً، ونسختان من `formatSar` بسياستين = القاعدة 21 مرة أخرى؛ (ج) توكنان بقيمة واحدة (`kit` و`needs-attention`) لم
      يلاحظهما أحد لأن لا اختبار يقارن بينهما ⇒ التساوي المقصود يُوثَّق باختبار
- [ ] 10.4 **مراجعة شاملة للفرع** (القاعدة 22) بـ`Codebase Archaeologist` (قراءة فقط)، بقائمة الملفات
      المتغيّرة صراحةً وتنبيه أن ما عداها قد يكون عمل وكيل شقيق: النطاق، أدوات التحقق (هل تكشف
      الاختبارات الجديدة ما تدّعيه؟ — جرّب إفسادها)، الحالة المشتركة (`index.ts`، `DESIGN.md`،
      `tokens.css`)
- [ ] 10.5 معالجة ملاحظات المراجعة ثم إعادة 10.1 كاملةً
- [ ] 10.6 أرشفة التغيير بعد الدمج (`/opsx:archive`) — الدمج في الفرع الأساسي ينشر الهبوط (القاعدة
      30): يُنقل مخرج 8.1 إلى الوصف ويُنتظر إذن الدمج الصريح

## توجيه الوكلاء

| القسم | الوكيل (ملف `.claude/agents/`) | ملاحظة |
|---|---|---|
| 0 · 10.2 · 10.3 | `project-management-project-shepherd` / المنسّق | الأسئلة، `PROGRESS.md`، `LESSONS.md` |
| 1 · 8 (اللقطات والحكم) | `testing-evidence-collector` | القاعدتان 15 و16؛ المعرض الثابت خارج المستودع |
| 2 · 7 | `design-ui-designer` ← `design-persona-walkthrough` ← `design-ui-finish-gate-reviewer` | البوابة بهذا الترتيب؛ المراجِع يُعطى قائمة الملفات صراحةً |
| 3 (الطباعة والخطوط) | `engineering-frontend-developer` + مراجعة `design-brand-guardian` | `brand-guardian` يتحقق من اتساق المصادر الثلاثة ومن بقاء الكهرماني للحقيبة |
| 4 (الأرقام والتواريخ) | `engineering-i18n-engineer` | يملك `packages/i18n/src/format.ts` وحذف نسخة `core` |
| 5 (اللون والتباين) | `testing-accessibility-auditor` + `design-brand-guardian` | التباين وحدود الحقول وحلقة التركيز؛ `design-inclusive-visuals-specialist` اختيارياً للأيقونات |
| 6 (المكوّنات) | `engineering-frontend-developer` (شجرة معزولة لكل مجموعة: **أ** StatusPill+Banner+Avatar+KitBadge · **ب** Field+Checkbox/Radio/Segmented · **ج** DirectionProvider+Dialog+Toast+Tabs · **د** DataTable+BottomBar+EmptyState+TaskCard+PhotoGrid) | `index.ts` و`DESIGN.md` يدمجهما المنسّق |
| 9 (تثبيت `DESIGN.md`) | `design-ui-designer` + `design-brand-guardian` | شخصية العمليات وجدول النغمات وعرض الغلاف؛ `design-ux-architect` لخريطة الشاشات المصحَّحة |
| 6.13 (وصولية المكوّنات) | `testing-accessibility-auditor` | تركيز، اتجاه الأسهم في RTL، `forced-colors` |
| 10.4 | `specialized-codebase-archaeologist` | قراءة فقط |
| 10.1 (التحقق) | المنسّق | الدليل مخرج الأوامر نفسه |
