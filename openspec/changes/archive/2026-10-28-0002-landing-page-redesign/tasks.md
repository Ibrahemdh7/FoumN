# Tasks — 0002 Landing Page Redesign

## OpenSpec & design direction

- [x] `proposal.md`, `design.md`, `tasks.md`
- [x] `visual-direction.md` من وكيل `design-visual-storyteller` (سرد، قصة الـ Hero،
      خريطة أيقونات Phosphor لكل عنصر، توقيت الحركة، الممنوعات)

## Dependencies (المنسّق فقط — لا وكيل فرعي يشغّل npm install)

- [x] `motion` + `@phosphor-icons/react` مضافتان إلى `apps/landing/package.json`
      و`package-lock.json` محدَّث

## Primitives — `apps/landing/src/components/ui/`

- [x] `SectionHeading` (eyebrow + heading + subheading، محاذاة start/center)
- [x] `IconTile` (Phosphor duotone فوق بلاطة accent-soft / kit-soft)
- [x] `DotPattern` / `GridPattern` (SVG pattern، منطقي الاتجاه)
- [x] `BorderBeam` (شعاع حدّ للبطاقة المميّزة، CSS keyframes + conic-gradient)
- [x] `Reveal` (`motion` whileInView + stagger + reduced-motion)
- [x] ~~`StatusPill`~~ — أُلغي: النماذج تستخدم `StatusBadge` الحقيقي من `@foumn/ui` (design.md §3b)
- [x] `DeviceFrame` (إطار هاتف CSS للنماذج)
- [x] `MotionProvider` (`MotionConfig reducedMotion="user"`)

## Sections — `apps/landing/src/components/`

- [x] `Nav` — زجاجي لاصق، أيقونات duotone للروابط في قائمة الجوال، CTA بسهم معكوس RTL
- [x] `Hero` — توهج شعاعي + نمط نقاط، عنوان مُبرز، CTAs بأيقونات، شريط ثقة بأيقونات،
      نموذج «لوحة اليوم» الحي (تقويم → بطاقة مهمة تمرّ بالحالات الست → إشعار واتساب)
- [x] `Integrations` (شريط «يعمل مع»: جاذر إن · Airbnb · iCal · واتساب كعلامات نصية)
- [x] `Problem` — 3 بطاقات بمشاهد SVG مصغّرة + أيقونة duotone
- [x] `HowItWorks` — رحلة 6 خطوات بخط تدفّق متحرك (شبكة 3 أعمدة / خط زمني عمودي على الجوال)
- [x] `Evidence` — نموذج هاتف للتقرير المصوّر (قبل/بعد، قائمة تحقق، ملاءات، حقيبة، فاتورة
      QR) + 3 فوائد بأيقونات + فقاعة إشعار
- [x] `Audiences` — بطاقتان (مضيف/شريك) برمز مكاني (مبانٍ / سيارة شركة) وقوائم بأيقونات
- [x] `Pricing` — 3 باقات برموز مخطط الوحدة، الباقة الوسطى بـ BorderBeam، بطاقة «شريكك
      الخاص»، بطاقة الحقيبة برسم حقيبة كهرماني
- [x] `Guarantee` — درع مرسوم + سلم إلغاء بصري من 3 درجات (بدلالات جدول/قائمة سليمة)
- [x] `Faq` — أكورديون `<details>` بأيقونة لكل سؤال
- [x] `WaitlistSection` — عمودان: «ماذا يحدث بعد التسجيل» (3 خطوات) + النموذج (منطقه كما هو)
- [x] `Footer` — داكن بنمط نقاط خفيف، الشعار، الروابط، سطر التجربة

## Content — `src/content/ar.ts` (إضافة فقط)

- [x] eyebrows للأقسام، نصوص نموذج الـ Hero وتقرير الهاتف (بيانات توضيحية)، شريط
      «يعمل مع»، فوائد قسم الدليل، خطوات «ماذا يحدث بعد التسجيل»، تسميات aria
- [x] إصلاح الرقم العربي-الهندي في `waitlist.subheading` («٨» → «8»)

## Tests (تُكتب قبل التنفيذ)

- [x] `src/content/landing-content.test.ts` — اكتمال خريطة الأيقونات، لا أرقام عربية-هندية،
      الأسعار بصيغة «ر.س»
- [x] `src/lib/hero-timeline.test.ts` — تسلسل حالات الـ Hero يطابق آلة الحالة المعيارية
- [x] اختبارات `waitlist-schema` الحالية تبقى خضراء

## Verification (دليل قبل الادّعاء)

- [x] `npm run typecheck -w @foumn/landing`
- [x] `npm run lint -w @foumn/landing` (قاعدة الاتجاه المنطقي)
- [x] `npm run test -w @foumn/landing` (21 اختباراً)
- [x] `npm run build -w @foumn/landing`
- [x] Lighthouse (mobile, navigation): Accessibility 100 · Best Practices 100 · SEO 100 (`.playwright-mcp/lighthouse/report.html`، غير متتبَّع)
- [x] `apps/web` يبني بنجاح بعد إضافة توكنز الظلال إلى `tokens.css`؛ typecheck + lint على المستودع كله (7/7)
- [x] لقطات: 1440 فاتح، 1440 داكن، 390 فاتح، 390 داكن، حركة مخفّضة، تركيز لوحة المفاتيح
      على FAQ والنموذج، منتصف حلقة الـ Hero
- [x] بوابة `design-ui-finish-gate-reviewer`: **PASS** (finish-gate.md, 2026-09-20) — HOLD ببند واحد (تكرار عنوان «قائمة التحقق» في نموذج الهاتف — `ProgressBar` يرسمه أصلاً) → أُصلح؛ التحسينات الاختيارية للـ Nav نُفِّذت؛ بقية الانحرافات موثّقة في `design.md §3c` (`finish-gate.md`)

## Docs & close-out

- [x] `LANDING.md` — قواعد التصميم المطبَّقة + جدول الوكيل المسؤول (Visual Storyteller قائداً)
- [x] `PROGRESS.md` — سطر في سجل التحديثات
- [x] `LESSONS.md` — درس: يد واحدة للتصميم البصري + استثناء مكتبة الأيقونات للتسويق
- [x] `design/stitch/landing/README.md` — ملاحظة أن التنفيذ الحالي هو المرجع البصري (لا Stitch بعد)
