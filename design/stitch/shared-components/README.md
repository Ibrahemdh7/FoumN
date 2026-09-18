# shared-components — مكوّنات مشتركة بين الواجهات الأربع

ليست شاشات كاملة — عناصر تتكرر عبر `host`/`partner`/`worker`/`ops` ويجب أن تبدو متطابقة تماماً
أينما ظهرت (نفس النصف قطر، نفس الظل، نفس نظام الحالة). حسب `FOUMN-SPEC.txt` قسم 08:
"بطاقة المهمة والشارة وشريط التقدم وبطاقة العامل مكوّنات مشتركة بين الواجهات الأربع".

| المجلد | المكوّن | التطابق البرمجي الحالي |
|---|---|---|
| `task-card/` | بطاقة المهمة | `packages/ui/src/components/TaskCard.tsx` |
| `status-badge/` | شارة الحالة | `packages/ui/src/components/StatusBadge.tsx` |
| `progress-bar/` | شريط التقدّم | `packages/ui/src/components/ProgressBar.tsx` |
| `worker-card/` | بطاقة العامل (اسم، صورة، الشركة، "موثّق من الشريك") | `packages/ui/src/components/WorkerCard.tsx` |

تصميم Stitch لهذه المكوّنات **يُحدِّث** المكوّن الموجود في `@foumn/ui` (لا يُنشئ نسخة موازية).
الوكيل الذي ينفّذها يعدّل الملف نفسه ويتحقق أن كل الشاشات الأربع التي تستورده لم تنكسر.
