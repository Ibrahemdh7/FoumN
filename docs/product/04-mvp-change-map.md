# 04 · خريطة تغييرات الـ MVP (OpenSpec Change Map)

> **الغرض:** قائمة تغييرات OpenSpec الكاملة التي تفصل بين الأساس المُتحقَّق منه اليوم
> (0001–0005) وأول نسخة MVP جاهزة للتجربة (M5). كل سطر هنا = مجلد تحت `openspec/changes/`
> يمرّ `openspec validate --strict`. **هذا الملف خطة، لا تنفيذ:** لا سطر كود منتج يُكتب
> قبل أن يُفتح التغيير المقابل بـ `/opsx:apply`.
>
> **المصدر:** `openspec/specs/*` (الحقيقة المستهدفة)، `PROGRESS.md` (المعالم M1–M5)،
> `docs/product/01-scope-mvp.md` (U1–U14)، `DESIGN.md` (الهوية البصرية)، `LESSONS.md`
> (القواعد 1–30). آخر تحديث: **2026-10-30**.

## 1. ما هو قائم فعلاً (لا يُعاد اقتراحه)

| الطبقة | القائم والمُتحقَّق منه | ما ينقص (موضوع هذه الخريطة) |
|---|---|---|
| `packages/core` | وحدات نقية مُختبَرة: `ical/{parse,merge,reconcile}`، `turnover/{window,kind}`، `dispatch/{policy,prediction}`، `time/{riyadh,sla-calendar}`، `state/machine`، `pricing/{vat,price-book,quote}` | لم تُربط بأي مسار حيّ؛ لم تُجرَّب على عيّنة جاذر إن حقيقية (بوابة D1) |
| `packages/db` | 31 جدولاً، 81 سياسة RLS، دوال الانتقال `020`، كشف كود الدخول `021`، مُشغّل الدوران `030`، المخزون والفوترة `040`، الصندوق الصادر `050`، `pg_cron` `060`، قائمة الانتظار `070`؛ pgTAP 15 ملفاً/297 تأكيداً بدور `foumn_app` | دوال/سياسات لمسارات لم تُفتح بعد (العروض، الاعتراض، الصور الموقّعة، الدفع)، وتسعير `deep` (بند 0003 المفتوح) |
| `apps/web` | الهيكل الكامل للمجموعات الأربع `(host)(partner)(worker)(ops)` + `login` + `api/{auth,cron,uploads,webhooks}`؛ الخطوط الأربعة عبر `next/font`؛ Serwist؛ طابور رفع IndexedDB؛ `WorkerTaskFlow` بتسع خطوات | **كل الشاشات تقرأ من `src/lib/dev-data.ts`** لا من القاعدة؛ مسارات `api/cron/*` و`webhooks/*` stubs بـ `TODO(M1)` |
| `packages/ui` | 13 مكوّناً (`TaskCard` `StatusBadge` `WorkerCard` `ProgressBar` `ChecklistItem` `IssueButton` `PhotoGrid` `CountdownTimer` `EmptyState` `Skeleton` `Button` `Card` `LangSwitch`) + `tokens.css` بكل توكنز `--fn-*` (ألوان فاتح/داكن، حواف، ظلال، حركة، `--fn-touch`) | أوزان الخطوط وارتفاعات السطر غير مثبّتة؛ لا مكوّن تنسيق أرقام/تواريخ سعودي مشترك؛ لا `Dialog`/`Banner`/`DataTable`/`Field` (ملحق 0009) |
| `packages/i18n` | كتالوجات `ar/en/ur` بـ14 مساحة أسماء | مفاتيح الشاشات الحيّة والقوالب |
| `design/stitch` | مجلد لكل شاشة من الـ24 + `_TEMPLATE/spec.md` | **لا شاشة بحالة `approved`** — `host/today` وحدها `draft` |
| المصادقة | GoTrue على CranL BaaS؛ `send-sms` hook route؛ `sms/gateway.ts` | `phone_autoconfirm: true` (بوابة حمراء)، مزوّد SMS غير مؤكَّد |
| النشر | `@foumn/landing` حيّ على كرانل؛ `Dockerfile.web` موجود ولم يُنشر | نشر `apps/web` (M5) |

## 2. التغييرات الأربعة عشر

| # | المعرّف | المعلم | القدرات (delta specs) | يعتمد على | الكاتب (وكيل) |
|---|---|---|---|---|---|
| 0006 | `0006-calendar-sync-live` | M1 | `calendar-sync` | إغلاق 0003 | FoumN Turnover Engineer |
| 0007 | `0007-turnover-engine-sla-calendar` | M1 | `turnover-generation`، `billing-and-vat` (تسعير `deep`) | 0006 | FoumN Turnover Engineer |
| 0008 | `0008-dispatch-engine` | M1→M2 | `dispatch`، `notifications` (إدراج أحداث العرض في الصندوق الصادر فقط) | 0007 | FoumN Turnover Engineer |
| 0009 | `0009-ui-foundation-typography-numerals` | M2 (قبل أي شاشة) | `skip_specs` (توكنز ومكوّنات وأدوات تنسيق) | — | UI Designer + Brand Guardian |
| 0010 | `0010-phone-otp-auth-and-roles` | M2 | `access-security`، `notifications` (OTP) | — | Identity & Access Engineer |
| 0011 | `0011-worker-pwa-execution` | M2 | `task-execution`، `access-security` (روابط الصور الموقّعة) | 0008، 0009، 0010 | FoumN Worker UX Agent |
| 0012 | `0012-partner-board` | M2 | `partner-portal` | 0008، 0009، 0010 | Frontend Developer |
| 0013 | `0013-whatsapp-channel` | M2 | `notifications` | 0008، 0010 | Backend Architect |
| 0014 | `0014-ops-console` | M2 | `ops-console` | 0008، 0009، 0010 | Workflow Architect |
| 0015 | `0015-host-onboarding-units` | M3 | `host-portal`، `kits-and-inventory` (الحقيبة الافتراضية)، `dispatch` (تغيير الشريك مستقبلي فقط) | 0006، 0009، 0010 | Frontend Developer |
| 0016 | `0016-host-today-report-dispute` | M3 | `host-portal`، `calendar-sync` (الحجز اليدوي / «الضيف غادر») | 0011، 0015 | UX Architect |
| 0017 | `0017-billing-cards-invoices` | M4 | `billing-and-vat` | 0016 | Payments & Billing Engineer |
| 0018 | `0018-partner-payouts-kits-ledger` | M4 | `billing-and-vat`، `kits-and-inventory`، `partner-portal`، `ops-console` (شاشة الحقائب) | 0011، 0012، 0017 | Payments & Billing Engineer |
| 0019 | `0019-golden-path-pilot-readiness` | M5 | `skip_specs` (Playwright ذهبي، تمرين استعادة، مسح البذر، نشر `apps/web`) | الكل | Test Automation Engineer |

**تغيير 0003** يبقى مفتوحاً ويُغلَق أولاً (9 بنود: `phone_autoconfirm` يُطفأ في 0010، تسعير
`deep` يُحسم في 0007، وتحويل `ADDED` إلى `MODIFIED` قبل أرشفته). **تغيير 0001** يبقى مفتوحاً
حتى تُغلق بنوده المؤجَّلة (تمرين الاستعادة في 0019).

## 3. الترتيب والموجات (Waves)

> الترتيب المعدَّل بعد المراجعة الشاملة (`05-mvp-change-review.md` §6). القرارات وجدول
> الملكية الملزم (دوال، أرقام ملفات SQL وpgTAP، القيم الموحَّدة) في ذلك الملف — لا هنا.

```
الموجة 0   أرشفة 0003 (وسم البنود المنقولة إلى 0007/0010/0019 + تحويل ADDED→MODIFIED) ·
           ترجمة الأساس openspec/specs/* إلى العربية (D-17) · اختبارا pgTAP 031/060 كتالوجيان ·
           سجل الجدولة في 060 · إصلاح مقارنة NULL في fn_cancel_task (Guardian)
الموجة 1   0006 ──► 0007 ──► 0008          (النواة — متسلسلة، نفس الوكيل)
           0009 (أساس الواجهة — ملحقه موقَّع)  ∥  0010 (المصادقة)   ← بالتوازي مع الموجة 1
الموجة 2   0011 (العامل)  ∥  0012 (الشريك)  ∥  0014 (العمليات)  ──►  0013 (واتساب) آخراً
           ← كلها بعد 0008 + 0009 + 0010 — شجرات عمل معزولة (القاعدة 17)؛ 0013 آخراً لأن
             حارس سجل القوالب لا يمرّ قبل أن يسجّل كل مُدرِج حدثه
الموجة 3   0015 (إعداد المضيف) ──► 0016 (اليوم/التقرير/الاعتراض)
الموجة 4   0017 (الفوترة والبطاقات) ──► 0018 (التحويلات والحقائب)
الموجة 5   0019 (السيناريو الذهبي والتجربة)
```

**بوابة M1** (نهاية الموجة 1): وحدة حقيقية على جاذر إن + Airbnb تولّد مهمة واحدة لكل حجز، والحجب
يُعرض للتأكيد، والإلغاء بعد 3 مزامنات، وslack صحيح مع الجمعة — `PROGRESS.md` M1.
**بوابة M2** (نهاية الموجة 2): عامل حقيقي ينفّذ مهمة بصور من جوال بشبكة ضعيفة، الشريك قبل من
الواتساب، والعمليات أعادت التوزيع. **M3/M4/M5** كما في `PROGRESS.md`.

## 4. القواعد المشتركة لكل تغيير (يلتزم بها كاتب التغيير حرفياً)

### الصيغة (OpenSpec 1.15)

- الملفات: `.openspec.yaml` (موجود)، `proposal.md`، `design.md`، `tasks.md`،
  `specs/<capability>/spec.md` لكل قدرة متأثرة — بالصيغة الحرفية في `openspec/WORKFLOW.md`.
- `proposal.md`: **لماذا الآن** يذكر البند المحفِّز (معلم في `PROGRESS.md`، قصة U-رقم، قاعدة
  `LESSONS.md`، بوابة حمراء). **الأثر** يعدّد الحزم/التطبيقات/الجداول والقواعد المعتمَد عليها.
  **ما لا يشمله** صريح — يحيل إلى رقم التغيير الذي يملكه.
- المتطلبات تصف **سلوكاً ملحوظاً** فقط؛ لا اسم مكتبة/دالة/جدول/عمود (مكانها `design.md`).
  كل سلوك يسمّي الدور. المبالغ بالهللة شاملة الضريبة؛ الأوقات بتوقيت الرياض.
- `MODIFIED` ينسخ كتلة المتطلب الأساسي **كاملة** من `openspec/specs/<cap>/spec.md` ثم يعدّلها.
  إضافة سلوك جديد لا يغيّر القائم = `ADDED`. تغيير 0003 أضاف متطلبات `ADDED` في
  `access-security`/`billing-and-vat`/`notifications`/`task-execution` — لا تكرّرها.
- `design.md`: البدائل المرفوضة ولماذا؛ **كل نسخة ثانية من حقيقة تسمّي حارسها** (القاعدة 21)؛
  الافتراضات عن قرارات الأسبوع صفر المفتوحة (Q1–Q7) تُكتب صراحةً كافتراض قابل للاستبدال خلف
  واجهة، لا كحقيقة.
- `tasks.md` بترتيب TDD: اختبار فاشل ← تنفيذ، لكل بند. آخر البنود دائماً: أوامر التحقق
  ومخرجها المتوقع · تحديث `PROGRESS.md` · مُدخل `LESSONS.md` إن فاجأ شيء · مراجعة شاملة
  للفرع بـ `specialized-codebase-archaeologist` (القاعدة 22) · الأرشفة. وجدول «توجيه الوكلاء»
  (كما في 0003) يسمّي مالك كل قسم.
- النثر عربي في كل الملفات بما فيها `spec.md` (D-17): تبقى بالإنجليزية فقط عناوين
  `### Requirement:`/`#### Scenario:` (مراسي grep ومطابقة `MODIFIED`)، وSHALL/MUST/WHEN/THEN/AND،
  وأسماء القيم المعيارية. المفردات المعيارية حرفياً (`AGENTS.md` → المفردات).
- **لا يُقرَّر في التغيير ما قرّره `05-mvp-change-review.md`:** مالك كل دالة، أرقام الملفات،
  القيم الموحَّدة (أسعار، نسب، مدد)، وقرارات D-1…D-17 — يُحال إليها بالرقم.

### الثوابت التقنية (Stack)

- Next.js 16 App Router + TypeScript 5.9.3 + Tailwind 4 + Drizzle 0.45 + next-intl 4 + Zod 4 +
  react-hook-form 7 + Serwist 9 + Vitest 4 + Playwright 1.63 + pgTAP + `ical.js` 2.2 +
  `@supabase/{ssr,supabase-js}` — الإصدارات في `openspec/project.md`؛ **لا تبعية جديدة بلا
  مبرر في `design.md` وبند «اسأل أولاً»** (مثل مزوّد الدفع أو SDK واتساب — يُفضَّل `fetch`).
- الكتابة عبر دوال RPC في `packages/db/sql` تسجّل في `task_events`؛ لا UPDATE مباشر. أي
  سياسة/دالة جديدة = ملف pgTAP بدور `foumn_app` في نفس التغيير (FoumN RLS Guardian يملك
  `010`/`020`/`021` و`tests/pgtap/`).
- `supabase/migrations/` مولَّد من `packages/db/sql` (`npm run supabase:migrations`) — لا يُحرَّر.
- الجدولة: `pg_cron` + `pg_net` ← `/api/cron/*` بترويسة `CRON_SECRET` من `vault`.
- Postgres على BaaS ليس superuser: لا GUC بنطاق الدالة (القاعدة 23)؛ `set_config(..., true)`.
- كل حساب زمني عبر `packages/core/src/time/{riyadh,sla-calendar}.ts`.
- لا بيانات ضيوف؛ `DESCRIPTION` hash فقط.

### الهوية البصرية (DESIGN.md — إلزامي لكل تغيير يلمس شاشة)

- **الألوان:** توكنز `--fn-*` فقط. التركوازي `accent` للإجراء الأساسي الواحد في الشاشة؛
  الكهرماني `kit` للحقيبة **حصراً**؛ `needs-attention` توكن مستقل. فاتح + داكن معاً من البداية،
  تباين AA لكليهما. لا hex خام في `.tsx`.
- **الخطوط:** IBM Plex Sans Arabic (واجهة) · Readex Pro (عناوين `display`/`headline`) ·
  Noto Naskh Arabic (الأردية، نسخي لا نستعليق، سطر 1.9) · IBM Plex Mono (الأرقام المالية).
  السلّم 12/14/16/18/20/24/30/36. الأوزان وارتفاعات السطر تُثبَّت في 0009 — لا تخترع قيمة.
- **الأيقونات:** Lucide في المنتج (`currentColor`، الاتجاهية تُعكس في RTL)؛ لا emoji.
- **RTL:** خصائص منطقية فقط (ESLint يفرضها)؛ `dir="rtl"` افتراضي؛ الأرقام والتواريخ بصيغة
  سعودية (`foumn-arabic-ui`).
- **المكوّنات:** `@foumn/ui` أولاً؛ الحالة بـ `StatusBadge` (لون + نص)؛ `WorkerCard` قبل كشف
  الكود؛ الصور قبل النص في التقرير؛ `EmptyState` مثال حي؛ `Skeleton` بشكل البيانات.
- **العامل:** 48px لكل هدف لمس، خطوة واحدة في الشاشة، لا نص حر إلزامي، ثلاث لغات، لا حبس
  بانتظار الرفع.
- **الحركة:** انتقالات حالة فقط، 120–200ms، `prefers-reduced-motion` يعطّلها.
- **بوابة Stitch:** لا شاشة تُنفَّذ قبل `spec.md` بحالة `approved` + `design/handoff/CHECKLIST.md`
  ناجحة. لذلك `tasks.md` لكل تغيير واجهة يبدأ بقسم «اعتماد التصميم»: كتابة/مراجعة `spec.md`
  لكل شاشة متأثرة (`design-persona-walkthrough` ← `design-ui-finish-gate-reviewer`) ثم
  `foumn-stitch-implementer` للتنفيذ ثم تغيير الحالة إلى `implemented`.

### التحقق

```bash
openspec validate <change-id> --strict     # لكل تغيير قبل أي كوميت
openspec validate --all --strict           # حارس CI
```

## 5. قرارات الأسبوع صفر وكيف تتعامل معها الخطة

| القرار | الحالة | التغيير المتأثر | الافتراض المكتوب في design.md |
|---|---|---|---|
| D1 عيّنة iCal جاذر إن | 🔴 لم تصل | 0006 | المحلل يُختبر على عيّنات Airbnb حقيقية + عيّنة جاذر إن **مصطنعة** موسومة؛ البند يبقى مفتوحاً حتى تصل العيّنة |
| Q2 بائع رئيسي/وكيل | مفتوح | 0017 | بائع رئيسي بفاتورة واحدة (التوصية في ADR 0005) خلف إعداد قابل للتبديل |
| Q3 مزوّد الدفع | مفتوح | 0017، 0018 | واجهة `PaymentProvider` واحدة بمحوّل وهمي للاختبار؛ المحوّل الحقيقي (Tap/HyperPay/Moyasar) تغيير لاحق صغير |
| Send SMS Hook | 🔴 غير مؤكَّد | 0010 | Unifonic أولاً، Msegat بديل، خلف واجهة `SmsGateway` القائمة |
| قوالب واتساب (Meta) | 🔴 لم تُقدَّم | 0013 | القوالب تُعرَّف في المستودع كمصدر واحد مع حالة الاعتماد لكل قالب/لغة |
| Q4 الحيّان والشريكان | مفتوح | 0019 | بيانات تجربة قابلة للتبديل |

---
انظر أيضاً: [`05-mvp-change-review.md`](./05-mvp-change-review.md) (المراجعة والقرارات وجدول
الملكية)، [`01-scope-mvp.md`](./01-scope-mvp.md)، [`../../PROGRESS.md`](../../PROGRESS.md)،
[`../../openspec/WORKFLOW.md`](../../openspec/WORKFLOW.md)، [`../../DESIGN.md`](../../DESIGN.md).
