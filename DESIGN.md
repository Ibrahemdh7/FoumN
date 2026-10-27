---
version: alpha
name: FoumN
description: >-
  Arabic-first, RTL-first design system for FoumN's four role apps (host,
  partner, worker, ops) and its marketing site. Turquoise is the one action
  colour; amber is reserved for the FoumN kit. Light-mode values here; dark
  mode is in the Colors section. Machine mirror: design/tokens/foumn-tokens.json.
colors:
  primary: "#0B7A85"
  on-primary: "#FFFFFF"
  neutral: "#F5F8F8"
  surface: "#FFFFFF"
  on-surface: "#13252A"
  error: "#B9463A"
  accent: "#0B7A85"
  accent-ink: "#FFFFFF"
  accent-soft: "#D7EEF0"
  accent-text: "#0A6570"
  kit: "#B7811C"
  kit-soft: "#F6EBD2"
  kit-text: "#8A5F0E"
  ink: "#13252A"
  muted: "#566B70"
  bg: "#F5F8F8"
  surface-2: "#EAF1F1"
  line: "#D3DDDE"
  line-strong: "#B9C7C9"
  status-scheduled: "#566B70"
  status-scheduled-soft: "#E7EBEC"
  status-scheduled-text: "#3D4D51"
  status-active: "#0B7A85"
  status-active-soft: "#D7EEF0"
  status-active-text: "#0A6570"
  status-done: "#2B8A57"
  status-done-soft: "#DDF0E6"
  status-done-text: "#1F6B42"
  status-needs-attention: "#B9831B"
  status-needs-attention-soft: "#F6EBD2"
  status-needs-attention-text: "#8A5F0E"
  status-failed: "#B9463A"
  status-failed-soft: "#F7DFDB"
  status-failed-text: "#8F3527"
typography:
  display-lg:
    fontFamily: Readex Pro
    fontSize: 36px
  display-md:
    fontFamily: Readex Pro
    fontSize: 30px
  headline-lg:
    fontFamily: Readex Pro
    fontSize: 24px
  headline-md:
    fontFamily: Readex Pro
    fontSize: 20px
  body-lg:
    fontFamily: IBM Plex Sans Arabic
    fontSize: 18px
  body-md:
    fontFamily: IBM Plex Sans Arabic
    fontSize: 16px
  body-sm:
    fontFamily: IBM Plex Sans Arabic
    fontSize: 14px
  label-sm:
    fontFamily: IBM Plex Sans Arabic
    fontSize: 12px
  body-ur:
    fontFamily: Noto Naskh Arabic
    fontSize: 16px
    lineHeight: 1.9
  numeric:
    fontFamily: IBM Plex Mono
    fontSize: 14px
rounded:
  sm: 8px
  md: 12px
  lg: 16px
  full: 9999px
spacing:
  "0": 0px
  "1": 4px
  "2": 8px
  "3": 12px
  "4": 16px
  "5": 20px
  "6": 24px
  "8": 32px
  "10": 40px
  "12": 48px
  "16": 64px
  touch: 48px
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    height: 48px
    padding: 24px
  page:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: 16px
  row-alt:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.muted}"
    typography: "{typography.body-sm}"
  accent-chip:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent-text}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
  status-badge-scheduled:
    backgroundColor: "{colors.status-scheduled-soft}"
    textColor: "{colors.status-scheduled-text}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
  status-badge-active:
    backgroundColor: "{colors.status-active-soft}"
    textColor: "{colors.status-active-text}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
  status-badge-done:
    backgroundColor: "{colors.status-done-soft}"
    textColor: "{colors.status-done-text}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
  status-badge-needs-attention:
    backgroundColor: "{colors.status-needs-attention-soft}"
    textColor: "{colors.status-needs-attention-text}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
  status-badge-failed:
    backgroundColor: "{colors.status-failed-soft}"
    textColor: "{colors.status-failed-text}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
  kit-badge:
    backgroundColor: "{colors.kit-soft}"
    textColor: "{colors.kit-text}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
  worker-touch-target:
    height: 48px
    width: 48px
---

# DESIGN.md — نظام التصميم لـ FoumN

هذا الملف هو **المصدر النثري لكل قرار تصميم** في المنتج، بصيغة
[DESIGN.md الرسمية لـ Google Stitch](https://github.com/google-labs-code/design.md) (alpha):
التوكنز في رأس الملف (YAML) هي القيم المعيارية، والنص يشرح متى ولماذا. المرآة الآلية:
`design/tokens/foumn-tokens.json` (يجب أن تطابقه قيمة بقيمة)، والتطبيق في CSS:
`packages/ui/src/styles/tokens.css` (بادئة `--fn-`). إن اختلف أحدها عن الآخر، هذا الملف هو
الفيصل، وأي PR يغيّر توكن يحدّث الثلاثة معاً. الفحص: `npx @google/design.md lint DESIGN.md`
(0.4.0) — المتوقع **0 أخطاء**؛ تحذيرات `orphaned-tokens` الباقية مقصودة: ألوان الحدود
(`line`، `line-strong`) والأيقونات/نقاط الحالة (`kit`، `status-*` الأساسية) والاسم المعياري
`neutral` لا تملأ خلفية أو نصاً في مكوّن.

**أسماء التوكنز:** `accent`, `ink`, `surface`… هي أسماء `--fn-*` نفسها. و`primary`,
`on-primary`, `neutral`, `on-surface`, `error` أسماء Stitch المعيارية تحمل **نفس قيم**
`accent`, `accent-ink`, `bg`, `ink`, `status-failed` — كي يفهمها Stitch بلا ترجمة. في الكود
استعمل `--fn-*` دائماً، لا الأسماء المعيارية.

كيف تنتقل الشاشة من Stitch إلى الكود: `design/README.md`. هذا الملف يشرح *ماذا* نصمّم ولماذا.

## Overview

FoumN منتج تشغيل لا تطبيق استهلاكي: الواجهة تُطمئن قبل أن تُبهر. هادئة، واضحة الحالة،
عربية الروح لا مترجمة، وكثيفة المعلومة دون ازدحام. التركوازي (`accent`) هو اللون الوحيد
للإجراء، والكهرماني (`kit`) لحقيبة FoumN وحدها. الحياة البصرية تأتي من الأيقونات المصمَّمة
والرسوم المبنية من التوكنز وحركة الحالة — لا من ألوان إضافية.

### مبادئ التصميم

| المبدأ | ماذا يعني في الكود |
|---|---|
| **العربية أولاً، لا مترجمة** | التخطيط الافتراضي `dir="rtl"` ولغة `ar` منذ أول شاشة؛ الإنجليزية والأردية طبقة ترجمة فوق نفس المكوّنات، لا تصميم موازٍ. لا نص Lorem Ipsum ولا "TBD" في أي شاشة معتمدة. |
| **الحالة تُقرأ بالشكل قبل النص** | نظام ألوان حالة واحد (`StatusBadge`) في الواجهات الأربع؛ اللون إشارة أولى، لكن **النص دائماً موجود بجانبه** — لا شارة لون مجردة أبداً. |
| **الدليل قبل الرأي** | أي شاشة تقرير مهمة تفتح على الصور (`before`/`after`) أولاً، ثم قائمة التحقق، ثم الملاءات والحقيبة، وأخيراً الملاحظات النصية — بهذا الترتيب في الكود، لا بترتيب عشوائي. |
| **الثقة قبل الباب** | `WorkerCard` (اسم، صورة، الشركة، "موثّق من الشريك") يظهر للمضيف **قبل** أي كشف لكود الدخول — لا مسار في الكود يعرض الكود بدون عرض البطاقة أولاً. |
| **العامل لا يكتب** | كل تفاعل في `apps/web/app/[locale]/(worker)` لمسة، أو صورة، أو اختيار من أيقونات ثابتة (`IssueButton`: ضرر، نقص، اتساخ شديد، لا أستطيع الدخول، الضيف موجود) — لا حقل نص حر إلزامي لإكمال أي خطوة. |
| **أهداف لمس كبيرة** | ≥ 48px (`--fn-touch`) لكل عنصر تفاعلي تحت `(worker)` بلا استثناء؛ الأزرار الأساسية ثابتة أسفل الشاشة. |
| **الشاشة الأولى تُظهر الحقيقة** | لا شاشة ترحيب فارغة؛ مضيف جديد بلا وحدات يرى مثالاً حياً (بيانات معروضة كمثال موسوم بوضوح) حتى يربط أول تقويم فعلي — `EmptyState` مصمَّم لهذا، لا لرسالة "لا يوجد شيء هنا" وحدها. |
| **حيّة لا مسطّحة** | أيقونات مصمَّمة ورسوم SVG من التوكنز وحالات فارغة مرسومة — لا «نص داخل بطاقة بحدود» مكرّراً في كل قسم. المؤسس رفض الجولة الأولى للهبوط لهذا السبب تحديداً (`LESSONS.md` 2026-09-20). |

### الشخصيات الأربع

| الشخصية | السياق | ما يجب أن تفعله الواجهة له |
|---|---|---|
| **أبو فهد** — مضيف بـ4 وحدات | موظف يفتح الجوال بين الاجتماعات؛ نصف وحداته في حي لا يزوره؛ عنده عامل يثق به لوحدتين | تخبره في شاشة واحدة أن كل مغادرة اليوم مغطاة ومن سيدخل شقته (اسم/صورة/شركة)؛ تريه الصور بلا بحث؛ لا تطلب قراراً إلا عند مشكلة فعلية |
| **أم سعود** — مكتب إدارة بـ25 وحدة | تدير من الحاسب، تراجع الفواتير آخر الشهر، عندها رقم ضريبي | تقويم أسبوعي، تصفية حسب الحي، فواتير ضريبية قياسية وتصدير — **نفس الشاشات بلا إعادة تصميم منفصلة لسطح المكتب** |
| **أحمد** — مدير شركة تنظيف، 6 عمّال/12 مهمة يومياً | يوزّع من جواله وهو في السيارة، أغلب المهام بين الساعة 12 و4 | عروض بعدّاد مهلة ظاهر، قبول بلمسة أو برد واتساب، تعيين من قائمة قصيرة، تحذير مبكر بمن لن يلحق بحسب التنبؤ |
| **رشيد** — عامل تنظيف | يقرأ الأردية والإنجليزية البسيطة، جوال متوسط، شبكة ضعيفة داخل المباني | أيقونات كبيرة، خطوة واحدة في كل شاشة، كاميرا مباشرة، لا نصوص طويلة، ولا يُحبس بانتظار اكتمال الرفع |

## Colors

### وضع النهار (Light) — القيم في رأس الملف

| متغيّر CSS | القيمة | الاستخدام |
|---|---|---|
| `--fn-accent` | `#0B7A85` (تركوازي) | العلامة، الأفعال الرئيسية، الروابط — اللون الوحيد للإجراء الأساسي في الواجهات الأربع |
| `--fn-accent-ink` | `#FFFFFF` | نص/أيقونة فوق `--fn-accent` |
| `--fn-accent-soft` | `#D7EEF0` | خلفية شارة/بطاقة مرتبطة بالإجراء الأساسي |
| `--fn-accent-text` | `#0A6570` | نص على خلفية `accent-soft` |
| `--fn-kit` | `#B7811C` (كهرماني) | **حصراً** حقيبة FoumN والمستهلكات — ممنوع استخدامه كتحذير أو زخرفة |
| `--fn-kit-soft` | `#F6EBD2` | خلفية شارة/بطاقة الحقيبة |
| `--fn-kit-text` | `#8A5F0E` | نص على خلفية `kit-soft` |
| `--fn-ink` | `#13252A` | النص الأساسي |
| `--fn-muted` | `#566B70` | نص ثانوي، تسميات |
| `--fn-bg` | `#F5F8F8` | خلفية الصفحة |
| `--fn-surface` | `#FFFFFF` | خلفية البطاقات والحاويات |
| `--fn-surface-2` | `#EAF1F1` | خلفية ثانوية (صف متبادل، قسم فرعي) |
| `--fn-line` | `#D3DDDE` | حدود خفيفة |
| `--fn-line-strong` | `#B9C7C9` | حدود بارزة (فاصل أقسام) |

### حالات المهمة (خمس، تظهر في كل واجهة)

| الحالة (عربي) | القيمة | Base | Soft | Text |
|---|---|---|---|---|
| مجدولة | `scheduled` | `#566B70` رمادي | `#E7EBEC` | `#3D4D51` |
| جارية / في الطريق | `active` | `#0B7A85` تركوازي | `#D7EEF0` | `#0A6570` |
| مكتملة | `done` | `#2B8A57` أخضر | `#DDF0E6` | `#1F6B42` |
| تحتاج تدخل | `needs-attention` | `#B9831B` كهرماني | `#F6EBD2` | `#8A5F0E` |
| متعثرة | `failed` | `#B9463A` أحمر | `#F7DFDB` | `#8F3527` |

كل حالة تُرسم بـ `StatusBadge` — لون + نص دائماً معاً، أبداً لون منفرد. `needs-attention`
توكن مستقل عن `kit` رغم قرب اللون — لا يُبدَّل أحدهما بالآخر.

### وضع الليل (Dark)

Stitch يقرأ نظاماً واحداً من رأس الملف (الفاتح)؛ قيم الداكن هنا وفي
`foumn-tokens.json` → `color.dark`، ومطبّقة في `tokens.css`.

| متغيّر CSS | القيمة |
|---|---|
| `--fn-accent` / `-ink` / `-soft` / `-text` | `#45C2CB` / `#08181A` / `#163338` / `#8FDCE2` |
| `--fn-kit` / `-soft` / `-text` | `#D9A13F` / `#3A2D14` / `#F0C876` |
| `--fn-ink` / `--fn-muted` | `#E7EEF0` / `#93A6AA` |
| `--fn-bg` / `--fn-surface` / `--fn-surface-2` | `#0E181B` / `#142226` / `#1A2B2F` |
| `--fn-line` / `--fn-line-strong` | `#23393E` / `#2F4A50` |

| الحالة (داكن) | Base | Soft | Text |
|---|---|---|---|
| `scheduled` | `#93A6AA` | `#22343A` | `#CDD9DB` |
| `active` | `#45C2CB` | `#163338` | `#8FDCE2` |
| `done` | `#4FB37C` | `#143224` | `#8FDCB0` |
| `needs-attention` | `#D9A13F` | `#3A2D14` | `#F0C876` |
| `failed` | `#E0776A` | `#3A1E19` | `#F3ADA2` |

## Typography

| العائلة | الدور | لماذا |
|---|---|---|
| **IBM Plex Sans Arabic** | واجهات (عربي + لاتيني) | خط واحد يعطي تناسقاً بصرياً بين العربي والإنجليزي في نفس السطر، بدل خط عربي وخط لاتيني مختلفين متجاورين |
| **Readex Pro** | العناوين/الواجهة الكبيرة (display) | طابع بصري أقوى للعناوين دون كسر انسجام النص الأساسي |
| **Noto Naskh Arabic** | الأردية (نسخي **لا** نستعليق) | نستعليق (Nastaliq) خط عمودي كثيف يُقصّ حروفه في صفوف صغيرة على جوال — غير مقروء عند 12–14px. النسخي (Naskh) يغطي الأردية بوضوح في مساحات ضيقة؛ نستعليق يُعاد النظر فيه فقط لو طلبه العمّال صراحة بعد تجربة فعلية. ارتفاع سطر أكبر (`lineHeight: 1.9`) معوَّض له. |
| **IBM Plex Mono** | الكود، الأرقام في الجداول المالية | تمييز بصري للأرقام (فواتير، أسعار) عن نص الجملة |

سلّم الحجم (px): `xs 12` `sm 14` `base 16` `lg 18` `xl 20` `2xl 24` `3xl 30` `4xl 36`. مستويات
رأس الملف تسمية Stitch لنفس السلّم: `display-lg 36` · `display-md 30` · `headline-lg 24` ·
`headline-md 20` · `body-lg 18` · `body-md 16` · `body-sm 14` · `label-sm 12`. **الأوزان
وارتفاعات السطر غير مثبّتة بعد** (عدا الأردية 1.9) — لا تخترع قيمة؛ أضِفها للتوكنز أولاً.
الأرقام والتواريخ بصيغة سعودية (`foumn-arabic-ui`) — لا صيغة إنجليزية مقحمة داخل جملة عربية.

## Layout

### سلّم التباعد

شبكة 4px: `0` `1=4px` `2=8px` `3=12px` `4=16px` `5=20px` `6=24px` `8=32px` `10=40px`
`12=48px` `16=64px` — لا قيمة `padding`/`margin` خارج هذا السلّم. **هدف اللمس**
`--fn-touch = 48px` مثبَّت بالعقد الأصلي (CONTRACT.md / القسم 08 من المواصفة — خارج المستودع)،
إلزامي في تطبيق العامل. الجوال أولاً: نفس الشاشات تتمدّد لسطح المكتب (أم سعود) بلا تصميم
موازٍ.

### قواعد RTL

- **خصائص منطقية حصراً**: `ms-*` `me-*` `ps-*` `pe-*` `start-*` `end-*` `text-align: start`.
  ممنوع نهائياً: `ml-*` `mr-*` `pl-*` `pr-*` `left-*` `right-*` `text-align: left/right`
  — مفروض بـ ESLint على مستوى الكود.
- **أيقونات معكوسة في RTL**: سهم رجوع/متابعة، أيقونة "الخروج"/"الدخول"، أي سهم اتجاهي في
  التنقل. أيقونات الحالة والمشاكل (كاميرا، تحذير، علامة صح) **لا** تُعكس — هي رمزية لا
  اتجاهية.
- **HTML مُصدَّر من Stitch يُفترض أنه فيزيائي دائماً** — Stitch لا يعرف أن المنتج RTL أولاً؛
  تحويله لخصائص منطقية مسؤولية من ينفّذ الشاشة، لا اختياري.

### خريطة الشاشات (من القسم 08 من المواصفة)

| السطح | الشاشة | المسار المتوقع | الحالة |
|---|---|---|---|
| مضيف | اليوم | `apps/web/app/[locale]/(host)/page.tsx` | مخطَّط |
| مضيف | الوحدات | `apps/web/app/[locale]/(host)/properties/page.tsx` | مخطَّط |
| مضيف | إعداد الوحدة | `apps/web/app/[locale]/(host)/properties/[id]/page.tsx` | مخطَّط |
| مضيف | التقويم | `apps/web/app/[locale]/(host)/calendar/page.tsx` | مخطَّط |
| مضيف | تقرير المهمة | `apps/web/app/[locale]/(host)/tasks/[id]/page.tsx` | مخطَّط |
| مضيف | الاعتراض | جزء من تقرير المهمة (لا مسار مستقل) | مخطَّط |
| مضيف | الفواتير | `apps/web/app/[locale]/(host)/invoices/page.tsx` | مخطَّط |
| مضيف | ربط التقويم (إعداد أولي) | تدفّق داخل `(host)/` أو `login/page.tsx` | مخطَّط |
| شريك | عروض جديدة + لوحة اليوم | `apps/web/app/[locale]/(partner)/partner/page.tsx` | مخطَّط |
| شريك | تعيين عامل | جزء تفاعلي داخل صفحة الشريك | مخطَّط |
| شريك | العمّال | `apps/web/app/[locale]/(partner)/partner/workers/page.tsx` | مخطَّط |
| شريك | مخزون الحقائب | `apps/web/app/[locale]/(partner)/partner/inventory/page.tsx` | مخطَّط |
| شريك | التحويلات | `apps/web/app/[locale]/(partner)/partner/payouts/page.tsx` | مخطَّط |
| عامل | مهامي (اليوم/غداً) | `apps/web/app/[locale]/(worker)/w/page.tsx` | مخطَّط |
| عامل | خطوات تنفيذ المهمة (9 خطوات) | `apps/web/app/[locale]/(worker)/w/[taskId]/page.tsx` | مخطَّط |
| عامل | حالة الرفع | جزء داخل صفحة تنفيذ المهمة | مخطَّط |
| عمليات | لوحة SLA بالتنبؤ | `apps/web/app/[locale]/(ops)/ops/page.tsx` | مخطَّط |
| عمليات | التصعيدات | `apps/web/app/[locale]/(ops)/ops/escalations/page.tsx` | مخطَّط |
| عمليات | الاعتراضات | `apps/web/app/[locale]/(ops)/ops/disputes/page.tsx` | مخطَّط |
| عمليات | الشركاء | `apps/web/app/[locale]/(ops)/ops/partners/page.tsx` | مخطَّط |
| عمليات | الحقائب | `apps/web/app/[locale]/(ops)/ops/kits/page.tsx` | مخطَّط |
| عمليات | الحجوبات المعلّقة | `apps/web/app/[locale]/(ops)/ops/blocks/page.tsx` | مخطَّط |
| عمليات | سجل التدقيق | `apps/web/app/[locale]/(ops)/ops/audit/page.tsx` | مخطَّط |
| تسويقي | الصفحة الرئيسية (Landing) | `apps/landing/app/page.tsx` | **مُنفَّذ (أولي)** |

الحالة الفعلية والدقيقة لكل شاشة (`draft`/`approved`/`implemented`) تُقرأ من `spec.md` داخل
`design/stitch/<role>/<screen-id>/` — هذا الجدول تخطيط توجيه أولي، لا مصدر الحقيقة اللحظي.

## Elevation & Depth

العمق بالطبقات اللونية أولاً (`bg` ← `surface` ← `surface-2`) ثم الظل الخفيف — لا ظلال ثقيلة.

| الظل (فاتح فقط) | القيمة | الاستخدام |
|---|---|---|
| `--fn-shadow-sm` | `0 1px 2px rgba(19,37,42,.06)` | بطاقة مستقرّة |
| `--fn-shadow-md` | `0 4px 12px rgba(19,37,42,.10)` | قائمة منبثقة، بطاقة مرفوعة |
| `--fn-shadow-lg` | `0 12px 32px rgba(19,37,42,.16)` | حوار، ورقة سفلية |

**تفضيل الوضع الداكن:** حدّ (`--fn-line`) 1px بدل ظل مرئي — الظلال لا تُقرأ جيداً على سطح
داكن (في `tokens.css` تُخفَّض لظل تلامس خافت).

## Shapes

حواف ناعمة متوسطة، متوافقة مع shadcn/ui: `sm=8px` (حقول، شارات مربّعة) · `md=12px`
(أزرار، عناصر تفاعلية) · `lg=16px` (بطاقات، أوراق) · `full=9999px` (شارات الحالة، صور
العمّال الدائرية). لا تخلط حواف حادة وناعمة في نفس الشاشة.

> ⚠️ **انجراف معروف:** هذا السلّم **غير موصول بعد** بمتغيّرات Tailwind `--radius-*` في
> `tokens.css`، فـ`@foumn/ui` يرسم اليوم قيم Tailwind 4 الافتراضية: الزر `rounded-md` = 6px،
> والبطاقة `rounded-lg` = 8px. الربط بند متابعة (التغيير 0004، 6.5) لأنه يغيّر شكل كل الشاشات
> ويحتاج تحقّقاً بصرياً. حتى ذلك الحين: نفّذ بمكوّنات `@foumn/ui` كما هي، ولا تكتب
> `rounded-[12px]` يدوياً لمطابقة تصميم Stitch.

## Components

### مخزون المكوّنات المشتركة (`@foumn/ui`)

| المكوّن | الغرض |
|---|---|
| `TaskCard` | بطاقة مهمة موحَّدة — تظهر في لوحة الشريك، مهامي (العامل)، والتقرير للمضيف |
| `StatusBadge` | شارة الحالة الخمسية (لون + نص) — المصدر الوحيد لعرض حالة المهمة في أي واجهة |
| `WorkerCard` | بطاقة العامل (اسم، صورة، الشركة، "موثّق") — تُعرض للمضيف قبل كشف كود الدخول |
| `ProgressBar` | شريط تقدّم (قائمة التحقق، حالة الرفع) |
| `ChecklistItem` | بند قائمة تحقق واحد، بصورة اختيارية/إلزامية حسب القالب |
| `IssueButton` | أيقونة مشكلة ثابتة (ضرر / نقص / اتساخ شديد / لا أستطيع الدخول / الضيف موجود) + كاميرا |
| `PhotoGrid` | عرض صور قبل/بعد جنباً إلى جنب (مبدأ "الدليل قبل الرأي") |
| `CountdownTimer` | عدّاد مهلة العرض على الشريك |
| `EmptyState` | حالة فارغة "تُظهر الحقيقة" — مثال حي، لا رسالة مجردة |
| `Skeleton` | حالة تحميل — هيكل مطابق لتخطيط البيانات الفعلي، لا دوّارة عامة |
| `Button`, `Card` | عناصر أساس (shadcn/ui على Radix) |
| `LangSwitch` | تبديل اللغة (ar/en/ur) لتطبيق العامل |

قبل بناء أي عنصر جديد يشبه هذه، افحص `packages/ui/src/components/` أولاً — لا نسخة موازية
داخل شاشة واحدة. `button-primary` في رأس الملف = `<Button size="lg">` (48px، نص 16px، حشوة 24px) — المقاس
الإلزامي في تطبيق العامل وللإجراء الأساسي؛ المقاس الافتراضي `md` (40px، نص 14px) للأسطح
الكثيفة خارج تطبيق العامل. توكنز `components` في رأس الملف تصف هذه المكوّنات لـ Stitch
(`button-primary`، `page`، `card`، `row-alt`، `accent-chip`، `status-badge-*`، `kit-badge`،
`worker-touch-target`) — ويفحص المُفحِص تباين كل زوج خلفية/نص فيها.

### الأيقونات والرسوم

| السطح | المكتبة | القاعدة |
|---|---|---|
| المنتج (`apps/web`، `@foumn/ui`) | **Lucide** (`lucide-react`) | خطّية، بلون `currentColor`؛ الاتجاهية تُعكس في RTL |
| التسويق (`apps/landing`) | **Phosphor duotone** | الاستيراد من `@phosphor-icons/react/ssr` حصراً (المدخل الافتراضي يكسر Server Components)، وبالاسم عبر السجل `src/content/icons.ts` الذي يفحصه `landing-content.test.ts` |

عائلتان مقبولتان لأن صفحات التسويق وشاشات المنتج لا تتجاور — استثناء موثّق (`LESSONS.md`
2026-09-20، و`design.md` §3 في التغيير 0002). **الاستثناء من الاستثناء:** نماذج المنتج داخل
الهبوط (`HeroMockup`، `Evidence`) تستعمل مكوّنات `@foumn/ui` الحقيقية بأيقونات Lucide عمداً —
هي لقطة من المنتج نفسه لا رسم تسويقي، فلا تُعاد رسمها بـ Phosphor. **لا emoji كأيقونة.** الرسوم SVG تُبنى من التوكنز (لا صور مخزون، لا
ألوان خارج الرأس)؛ موتيف الهبوط «قوس الجاهزية»: عُقد رمادي ← تركوازي ← أخضر بتوكنز الحالة.

### الحركة

انتقالات الحالة فقط في المنتج (تغيّر شارة، ظهور/اختفاء بطاقة، تقدّم شريط) — لا حركة
زخرفية بلا وظيفة. مدة قصيرة (`120–200ms`: `--fn-duration-fast 120ms` · `base 200ms`)
و`ease-out`. أي حركة تتجاوز ذلك تحتاج مبرراً موثّقاً في `spec.md` الخاص بالشاشة، وتُعطَّل
بالكامل عند `prefers-reduced-motion` (`@layer base` في `tokens.css`). **استثناء الموقع
التسويقي** (حركة سردية بمكتبة Motion داخل `MotionConfig reducedMotion="user"`، ولا `Reveal`
على نص الـ Hero): موثّق في `openspec/changes/0002-landing-page-redesign/design.md`.

### الوصولية

- تباين **AA على الأقل** بين كل نص وخلفيته — خصوصاً نص شارات الحالة فوق `soft`، والنص فوق
  `--fn-accent`/`--fn-kit`.
- **48px** حد أدنى لهدف اللمس في تطبيق العامل، بلا استثناء.
- **لا اعتماد على اللون وحده أبداً** — كل حالة، كل تحذير، كل نجاح يحمل نصاً أو أيقونة مساندة.
- **حلقة تركيز (focus ring)** ظاهرة على كل عنصر تفاعلي — لا `outline: none` بدون بديل مرئي.
- **حركة مخفّضة**: كل انتقال يحترم `prefers-reduced-motion: reduce`.
- فحص ما قبل التسليم: `design/handoff/CHECKLIST.md`، ثم مهارة `ui-ux-pro-max`
  (`--domain ux`) لقواعد الوصولية — **لا لاقتراح ألوان أو خطوط**؛ الهوية محسومة هنا.

### كيف تضيف مكوّناً جديداً

1. **تحقّق أولاً أنه غير موجود** في `packages/ui/src/components/` بمعنى قريب — امتداد مكوّن
   موجود دائماً أفضل من مكوّن موازٍ.
2. **حدّد التوكنز التي يستخدمها** — لا hex خام، لا spacing خارج السلّم. إن احتجت قيمة غير
   موجودة، أضفها لهذا الملف و`foumn-tokens.json` و`tokens.css` معاً في PR منفصل صغير.
3. **ابنِ light + dark معاً** من البداية — لا "سنضيف dark لاحقاً"؛ اختبر التباين AA لكليهما.
4. **اكتب اختباراً** (Vitest، مثل `StatusBadge.test.ts` أو `CountdownTimer.test.ts`) يغطي
   كل حالة بصرية/منطقية للمكوّن قبل اعتباره جاهزاً — TDD كما في `AGENTS.md`.
5. **صدّره من `packages/ui/src/index.ts`** واذكره في «مخزون المكوّنات المشتركة» أعلاه وفي
   `design/README.md` إن كان مطابقاً لمكوّن في `stitch/shared-components/`.

## Do's and Don'ts

- **افعل** استعمل `accent` لإجراء أساسي واحد في الشاشة؛ والبقية ثانوية بحدود أو نص.
- **افعل** ارسم كل حالة مهمة بـ`StatusBadge` (لون + نص) — في الواجهات الأربع.
- **افعل** اعرض `WorkerCard` قبل أي كشف لكود الدخول، والصور قبل النص في التقرير.
- **افعل** ابنِ الفاتح والداكن معاً، وافحص AA لكليهما.
- **لا** تستعمل `kit` (الكهرماني) لتحذير أو حالة أو زخرفة — هو للحقيبة وحدها.
- **لا** تكتب hex خاماً في كود التطبيق، ولا قيمة تباعد خارج السلّم.
- **لا** تستعمل خاصية CSS فيزيائية (`ml-*`, `left-*`, `text-align: right`…).
- **لا** تطلب من العامل كتابة نص حر لإكمال خطوة، ولا هدف لمس أقل من 48px.
- **لا** تعتمد ألوان أو خطوط مقترحة من أداة عامة (Stitch، `ui-ux-pro-max`) — طابقها مع
  توكنز هذا الملف أو ارفضها.
