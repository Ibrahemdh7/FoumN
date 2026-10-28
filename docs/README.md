# docs/ — وثائق FoumN

هذا المجلد هو الوثائق الدائمة (durable documentation) لمشروع FoumN، مُستخرجة من وثيقة تصميم
المنتج v0.3 (11 سبتمبر 2026) ومُحدَّثة بقرارات البنية التحتية اللاحقة. المصدر الكامل وخريطة
أقسامه موثّقة في [`product/99-source-document.md`](./product/99-source-document.md).

> ⚠️ قرار بنية تحتية بتاريخ 2026-09-18 غيّر قاعدة البيانات والتخزين والمصادقة من "كرانل مُدار"
> إلى **Supabase ذاتي الاستضافة على كرانل** (منطقة Saudi Arabia 1). كل ملف أدناه يتأثر بهذا
> القرار يشير إليه صراحة بصندوق تنبيه. التفاصيل الكاملة في
> [`decisions/0001-modular-monolith-on-kranal.md`](./decisions/0001-modular-monolith-on-kranal.md).
>
> ⚠️ **تحديث لاحق:** «ذاتي الاستضافة» تجاوزه قرار **CranL BaaS** — Supabase مُدارة بالكامل من
> كرانل داخل المملكة (النسخ الاحتياطي والترقيات مسؤوليتها). المرجع القائم: `AGENTS.md`
> (قسم «البنية») و`infra/cranl/CONSTRAINTS.md`.

- [`SETUP-WINDOWS.md`](./SETUP-WINDOWS.md) — تثبيت المستودع وتشغيله على ويندوز من الصفر

## product/ — المنتج

| الملف | المحتوى |
|---|---|
| [`00-brief.md`](./product/00-brief.md) | الملخص التنفيذي: الفجوة، النموذج، الأطراف الأربعة، نموذج الإيراد، شكل التجربة، أكبر مخاطرة |
| [`01-scope-mvp.md`](./product/01-scope-mvp.md) | داخل/خارج نطاق الـ MVP، قصص المستخدم U1–U14 بمعايير القبول، تعريف "جاهز" |
| [`02-pricing.md`](./product/02-pricing.md) | جدول الأسعار الكامل (باقات، إضافي، PAYG، حقائب، ملاءات، عميق، عاجل/موسم)، اقتصاديات الشريك وFoumN — أرقام pre-W0 |
| [`03-competitive.md`](./product/03-competitive.md) | المشهد العالمي والمحلي، ما نُنسخ وما نتجنّب |
| [`99-source-document.md`](./product/99-source-document.md) | فهرس الوثيقة المصدر الكاملة (12 قسماً) |

## architecture/ — المعمارية

| الملف | المحتوى |
|---|---|
| [`00-overview.md`](./architecture/00-overview.md) | المبادئ الحاكمة، الوحدات ومسؤولياتها، مخطط المعمارية (mermaid + ASCII) |
| [`01-data-model.md`](./architecture/01-data-model.md) | جدول الكيانات الكامل، مخطط ER للسلسلة الأساسية |
| [`02-task-lifecycle.md`](./architecture/02-task-lifecycle.md) | آلة حالة المهمة (stateDiagram) وجدول كل انتقال |
| [`03-windows-and-sla.md`](./architecture/03-windows-and-sla.md) | حساب النافذة وslack والتصعيد بالتنبؤ، أمثلة محسوبة (جمعة، رمضان) |
| [`04-security-and-compliance.md`](./architecture/04-security-and-compliance.md) | مصفوفة صلاحيات الأدوار، كود الدخول، روابط الصور، PDPL، ZATCA، البنود التنظيمية |
| [`05-edge-cases.md`](./architecture/05-edge-cases.md) | جدول الحالات الحدية الكامل |

## operations/ — العمليات

| الملف | المحتوى |
|---|---|
| [`00-runbook-first-month.md`](./operations/00-runbook-first-month.md) | الحلقة اليومية، التعامل مع عدم الحضور/النزاع/الرفع العالق/فشل الدفع/نقص المخزون، قواعد التجاوز اليدوي |
| [`01-week-zero.md`](./operations/01-week-zero.md) | قائمة الأسبوع صفر (تقني/تنظيمي + تجاري/ميداني) بمالك وحالة، أسئلة Q1–Q7 |
| [`02-pilot-metrics.md`](./operations/02-pilot-metrics.md) | مقاييس نجاح التجربة الثمانية، وكيف تُقاس من `task_events` |

## decisions/ — قرارات معمارية (ADRs)

| الملف | القرار |
|---|---|
| [`0001-modular-monolith-on-kranal.md`](./decisions/0001-modular-monolith-on-kranal.md) | استضافة Next.js monolith على كرانل + Supabase ذاتي الاستضافة لقاعدة البيانات/التخزين/المصادقة |
| [`0002-postgres-rls-as-the-isolation-boundary.md`](./decisions/0002-postgres-rls-as-the-isolation-boundary.md) | RLS كحدود عزل وحيدة بين الأدوار الأربعة، لا كود التطبيق |
| [`0003-pwa-not-native-for-workers.md`](./decisions/0003-pwa-not-native-for-workers.md) | تطبيق العامل PWA لا أصلي، مع تشغيل يدوي مؤقت كجسر |
| [`0004-fixed-partner-per-unit-not-marketplace-bidding.md`](./decisions/0004-fixed-partner-per-unit-not-marketplace-bidding.md) | شريك أساسي ثابت + احتياطي لكل وحدة، لا توزيع بالتقييم أو مزايدة |
| [`0005-vat-inclusive-pricing-and-foumn-as-principal.md`](./decisions/0005-vat-inclusive-pricing-and-foumn-as-principal.md) | تسعير شامل الضريبة، FoumN بائع رئيسي بفاتورة واحدة |
| [`0006-weekly-partner-payouts-via-licensed-split-provider.md`](./decisions/0006-weekly-partner-payouts-via-licensed-split-provider.md) | تسوية أسبوعية عبر مزود تقسيم مرخّص من ساما |
| [`0007-ical-only-integration-with-manual-fallback.md`](./decisions/0007-ical-only-integration-with-manual-fallback.md) | تكامل iCal فقط مع مسار يدوي احتياطي كامل |
| [`0008-monorepo-npm-turborepo.md`](./decisions/0008-monorepo-npm-turborepo.md) | Monorepo بـ npm workspaces + Turborepo، حزم داخلية بلا بناء |
| [`0009-typescript-5-9-over-7-x.md`](./decisions/0009-typescript-5-9-over-7-x.md) | تثبيت TypeScript 5.9.3 بدل خط 7.x |
| [`0010-arabic-first-rtl-with-logical-properties.md`](./decisions/0010-arabic-first-rtl-with-logical-properties.md) | عربي أولاً RTL، خصائص CSS منطقية حصراً |

---
راجع أيضاً جذر المستودع: `CLAUDE.md` (دليل العمل لـ Claude Code)، `AGENTS.md` (الوكلاء
المتخصصون)، `PROGRESS.md` (تتبّع التقدّم)، `LESSONS.md` (الدروس المستفادة)، و`DESIGN.md`
(نظام التصميم الكامل).
