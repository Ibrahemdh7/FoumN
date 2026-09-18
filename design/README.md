# design — بوابة استقبال تصاميم Google Stitch

هذا المجلد هو نقطة الالتقاء بين المصمم (يعمل على Google Stitch) والوكيل الذي يكتب الكود.
المصمم يضع هنا كل تصدير، والوكيل يجب أن يقدر يأخذ أي مجلد شاشة جاهز (`الحالة: approved`)
وينفّذه **دون أن يسأل** — كل ما يحتاجه موجود داخل `spec.md` الخاص بالشاشة وفي هذا الملف.

## ماذا يوجد أين

| المجلد | المحتوى |
|---|---|
| `stitch/` | تصاميم الشاشات نفسها، مقسّمة حسب الدور (`host`/`partner`/`worker`/`ops`/`landing`) + `shared-components/` للمكوّنات المشتركة + `00-inbox/` للاستقبال غير المفروز + `_archive/` للمسحوب + `_TEMPLATE/` لقالب `spec.md` |
| `tokens/` | `foumn-tokens.json` — كل قيمة تصميم (لون/خط/تباعد/نصف قطر/ظل) بصيغة آلية، مرآة لـ `/DESIGN.md` |
| `brand/` | اسم العلامة، الشعار (عند توفره)، قواعد اللون Do/Don't |
| `handoff/` | `CHECKLIST.md` — البوابة الواجب اجتيازها قبل أن تصبح الشاشة `approved` |

## اصطلاح التسمية (Naming convention)

- كل شاشة = مجلد باسم إنجليزي بحروف صغيرة وشرطات (`kebab-case`)، يطابق **حرفياً** معرّف الشاشة
  (`screen id`) المكتوب داخل `spec.md` الخاص بها، ويطابق (قدر الإمكان) اسم المسار البرمجي
  النهائي — راجع جدول التوجيه بالأسفل.
- المجلد يقع تحت مجلد الدور المناسب: `stitch/host/`, `stitch/partner/`, `stitch/worker/`,
  `stitch/ops/`, `stitch/landing/`, أو `stitch/shared-components/` للمكوّنات لا الشاشات الكاملة.
- لا فراغات، لا أحرف عربية، لا حروف كبيرة في اسم المجلد — الاسم العربي للشاشة يُكتب **داخل**
  `spec.md` لا في اسم المجلد.

## دورة الحياة (Lifecycle)

```
00-inbox/  →  (فرز) → stitch/<role>/<screen-id>/  →  approved  →  implemented  →  (اختياري) _archive/
   ↑                          ↑                          ↑              ↑
 خام غير محسوم         draft: المصمم يعمل         اجتاز CHECKLIST   الكود شُحن
```

1. **`00-inbox`** — أي تصدير Stitch يهبط هنا أولاً إن لم يكن دوره محسوماً بعد.
2. **`draft`** — بعد الفرز، ينتقل المجلد إلى مكانه الدائم تحت `stitch/<role>/`، ويُملأ
   `spec.md` (نسخة من `_TEMPLATE/spec.md`). الحقل `الحالة` داخل `spec.md` = `draft`.
3. **`approved`** — بعد اجتياز `design/handoff/CHECKLIST.md` بالكامل، يغيّر المصمم `الحالة`
   إلى `approved`. **من هذه النقطة فقط** يأخذ الوكيل الشاشة وينفّذها.
4. **`implemented`** — بعد شحن الكود فعلياً في `apps/web` أو `apps/landing`، يحدّث الوكيل
   نفسه `الحالة` إلى `implemented` في نفس `spec.md` (المجلد يبقى في مكانه، لا يُنقل).
5. **`_archive`** — إذا استُبدلت الشاشة بتصميم أحدث بالكامل (لا تحديث بسيط)، يُنقل المجلد
   القديم إلى `stitch/_archive/` مع سبب الأرشفة مكتوباً في `spec.md` الخاص به.

الحالة تُقرأ من حقل `الحالة` **داخل `spec.md`**، وليست دائماً من موقع المجلد (فقط `00-inbox`
و`_archive` مكانيان؛ `draft`→`approved`→`implemented` تتغيّر في مكانها).

## ماذا يجب أن يرفقه المصمم مع كل تصدير

كل مجلد شاشة (عند الانتقال من `draft` إلى `approved`) يجب أن يحتوي:

1. **رابط مشاركة Stitch** (`https://stitch.withgoogle.com/...`) — مكتوب داخل `spec.md` حقل
   "رابط Stitch"، وليس فقط في رسالة منفصلة.
2. **لقطة PNG أو JPG** لكل حالة رئيسية من الشاشة (على الأقل الحالة الطبيعية + أي حالة مختلفة
   بصرياً بشكل كبير مثل الفارغة أو الخطأ) — تُرفع داخل مجلد الشاشة نفسه.
3. **HTML/CSS المُصدَّر من Stitch إن توفر** — يساعد الوكيل على قراءة القيم الدقيقة (لكنه
   **مرجع فقط**، لا يُنسخ حرفياً في الكود — راجع القسم التالي).
4. **`spec.md` معبّأ بالكامل** حسب `stitch/_TEMPLATE/spec.md` — بدون هذا الملف، لا اعتماد،
   ولا تنفيذ.

---

## للذكاء الاصطناعي / For the coding agent

إن كنت وكيلاً كُلِّفت بتنفيذ شاشة من هذا المجلد، اتبع هذا الترتيب **بالضبط**:

1. **اقرأ `spec.md` أولاً، كاملاً**، قبل فتح أي ملف Stitch مُصدَّر. `spec.md` هو العقد؛ صورة
   PNG أو HTML مُصدَّر مرجع بصري فقط. إن تعارض الاثنان، `spec.md` هو الفيصل — وإن كان التعارض
   جوهرياً، توقف واذكره في تقريرك بدل التخمين.
2. **لا تنسخ أي قيمة hex خام من Stitch.** طابق كل لون مستخدم في التصميم مع أقرب رمز في
   `design/tokens/foumn-tokens.json` (ومقابله الفعلي `--fn-*` في
   `packages/ui/src/styles/tokens.css`). لو لم يوجد رمز مطابق، هذا مؤشر أن التصميم يحتاج
   مراجعة قبل التنفيذ — لا تخترع لوناً جديداً في الكود.
3. **طابق كل تباعد مع سلّم `spacing.scale`** في `foumn-tokens.json` (شبكة 4px) — لا `padding`
   أو `margin` بقيمة عشوائية غير موجودة في السلّم.
4. **استبدل أي CSS باتجاه فيزيائي بخصائص منطقية.** الموقع الافتراضي `dir="rtl"` —
   `margin-left`/`margin-right`/`padding-left`/`padding-right`/`left`/`right`/`text-align: left`
   كلها ممنوعة؛ استخدم `ms-*`/`me-*`/`ps-*`/`pe-*`/`start-*`/`end-*`/`text-align: start` بدلاً
   منها (حتى لو كان HTML المُصدَّر من Stitch يستخدم خصائص فيزيائية — Stitch لا يعرف أن المنتج
   RTL أولاً، هذه مسؤوليتك).
5. **استخدم مكوّنات `@foumn/ui` الموجودة بدل إعادة بنائها.** قبل كتابة `<div>` جديد لبطاقة
   مهمة أو شارة حالة أو بطاقة عامل أو شريط تقدّم، افحص
   `packages/ui/src/components/{TaskCard,StatusBadge,WorkerCard,ProgressBar}.tsx` — هذه
   مكوّنات مشتركة بين الواجهات الأربع، وتصميم Stitch لها (تحت `stitch/shared-components/`)
   **يُحدِّثها في مكانها**، لا يُنشئ نسخة موازية داخل شاشة واحدة.
6. **ضع الشاشة الناتجة تحت مسار التطبيق المطابق** حسب جدول التوجيه بالأسفل — لا تخترع مساراً
   جديداً؛ إن كان المسار المطلوب غير موجود بعد في `apps/web`/`apps/landing`، أنشئه بنفس بنية
   المسارات المجاورة (`route group` + `page.tsx`).
7. بعد الشحن، حدّث `الحالة` في `spec.md` الخاص بالشاشة إلى `implemented`.

### جدول التوجيه: مجلد التصميم ← وجهة الكود

| مجلد التصميم (`design/stitch/...`) | وجهة الكود |
|---|---|
| `host/today/` | `apps/web/app/[locale]/(host)/page.tsx` |
| `host/properties/` | `apps/web/app/[locale]/(host)/properties/page.tsx` |
| `host/property-settings/` | `apps/web/app/[locale]/(host)/properties/[id]/page.tsx` |
| `host/calendar/` | `apps/web/app/[locale]/(host)/calendar/page.tsx` |
| `host/task-report/` | `apps/web/app/[locale]/(host)/tasks/[id]/page.tsx` |
| `host/dispute/` | جزء من `apps/web/app/[locale]/(host)/tasks/[id]/page.tsx` (نافذة/قسم اعتراض، لا مسار مستقل) |
| `host/invoices/` | `apps/web/app/[locale]/(host)/invoices/page.tsx` |
| `host/onboarding-connect-calendar/` | تدفّق إعداد داخل `apps/web/app/[locale]/(host)/` (خطوات OTP → الوحدة → التقويم)، أو `apps/web/app/[locale]/login/page.tsx` كنقطة انطلاق — يحدَّد عند وصول التصميم الفعلي |
| `partner/offers/` + `partner/day-board/` | `apps/web/app/[locale]/(partner)/partner/page.tsx` (تبويبان/قسمان على نفس الصفحة حالياً) |
| `partner/assign-worker/` | جزء تفاعلي (قائمة منسدلة/نافذة) داخل `apps/web/app/[locale]/(partner)/partner/page.tsx` |
| `partner/workers/` | `apps/web/app/[locale]/(partner)/partner/workers/page.tsx` |
| `partner/inventory/` | `apps/web/app/[locale]/(partner)/partner/inventory/page.tsx` |
| `partner/payouts/` | `apps/web/app/[locale]/(partner)/partner/payouts/page.tsx` |
| `worker/my-tasks/` | `apps/web/app/[locale]/(worker)/w/page.tsx` |
| `worker/task-steps/*` (كل الخطوات التسع) | `apps/web/app/[locale]/(worker)/w/[taskId]/page.tsx` — آلة حالة من جهة العميل، خطوة واحدة ظاهرة في كل مرة |
| `worker/upload-status/` | جزء (شريط/شارة) داخل `apps/web/app/[locale]/(worker)/w/[taskId]/page.tsx` |
| `ops/sla-board/` | `apps/web/app/[locale]/(ops)/ops/page.tsx` |
| `ops/escalations/` | `apps/web/app/[locale]/(ops)/ops/escalations/page.tsx` |
| `ops/disputes/` | `apps/web/app/[locale]/(ops)/ops/disputes/page.tsx` |
| `ops/partners/` | `apps/web/app/[locale]/(ops)/ops/partners/page.tsx` |
| `ops/kits/` | `apps/web/app/[locale]/(ops)/ops/kits/page.tsx` |
| `ops/blocks/` | `apps/web/app/[locale]/(ops)/ops/blocks/page.tsx` |
| `ops/audit/` | `apps/web/app/[locale]/(ops)/ops/audit/page.tsx` |
| `landing/home/` | `apps/landing/app/page.tsx` (+ مكوّناتها في `apps/landing/src/components/`) |
| `shared-components/task-card/` | `packages/ui/src/components/TaskCard.tsx` |
| `shared-components/status-badge/` | `packages/ui/src/components/StatusBadge.tsx` |
| `shared-components/progress-bar/` | `packages/ui/src/components/ProgressBar.tsx` |
| `shared-components/worker-card/` | `packages/ui/src/components/WorkerCard.tsx` |

مسارات `apps/web` أعلاه مبنية فعلياً في المستودع (تحقّق دائماً من الحالة الفعلية بـ
`find apps/web/app -name page.tsx` قبل الافتراض أن الجدول ما زال دقيقاً 100%، خصوصاً للخلايا
التي لا تملك مساراً مستقلاً بعد).

## مراجع ذات صلة

- `/DESIGN.md` — مصدر الحقيقة النثري لنظام التصميم الكامل.
- `/CLAUDE.md` و`/AGENTS.md` — تعليمات عمل الوكلاء في هذا المستودع.
- `FOUMN-SPEC.txt` (خارج المستودع، في scratchpad الجلسة) — المواصفة الكاملة، قسم 08 "خريطة
  الشاشات" و"مبادئ التصميم" و"نماذج الشاشات" هو أصل كل المحتوى في `stitch/**`.
