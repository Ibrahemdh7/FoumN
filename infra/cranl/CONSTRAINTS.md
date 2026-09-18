# قيود منصة كرانل (CranL) — وأثرها على معمارية فوم ان

> **مصدر هذه الحقائق:** لم أستطع قراءة `docs.cranl.com` — بروكسي الخروج في
> جلستي يردّ `HTTP/1.1 403 Forbidden` على `CONNECT` (النطاق موجود ويُحلّ؛ الحجب
> سياسة منظمة، ولم ألتفّ حوله). فاستخرجتها من **نشر حقيقي موثّق** على كرانل:
> [`code92-dev/jadawel_cranl`](https://github.com/code92-dev/jadawel_cranl) —
> ملفا `docs/DEPLOY_CRANL.md` و `cranl_fix.md`، مؤرّخان أغسطس–سبتمبر 2026.
>
> ⚠️ **هذه تجربة فريق واحد، لا توثيق رسمي.** قد تختلف بالخطة، وقد تكون كرانل
> أضافت ميزات بعدها. أكّدها من `docs.cranl.com` قبل اعتماد أي قرار معماري عليها.

## الحقائق

| # | الحقيقة | المصدر |
|---|---|---|
| 1 | **لا يوجد Docker Compose.** معالج التطبيق الجديد يعرض **Railpack** (اكتشاف تلقائي) أو **Dockerfile** فقط | `cranl_fix.md`: «It offers Railpack (auto-detect) and Dockerfile as build types — no Docker Compose» |
| 2 | **لا أقراص دائمة.** كل ما يُكتب داخل الحاوية يضيع مع كل إعادة نشر | `DEPLOY_CRANL.md`: «No persistent volume. Anything written inside the container is lost on redeploy» |
| 3 | **4 غيغابايت ذاكرة لكل تطبيق على خطة Pro** — بناء Next الثقيل قد يفشل بـ OOM | `cranl_fix.md`: «its Pro plan gives 4 GB per app» |
| 4 | **قواعد بيانات مُدارة**: New → Database → Postgres / Redis. **إصدار Postgres 16** | `deploy/all-in-one/Dockerfile`: «CranL provides Postgres 16 externally» |
| 5 | **تخزين كائنات من كرانل في الرياض (Saudi-4)، متوافق مع S3** — ووُصف بأنه «الخيار الوحيد داخل البلد» | `cranl_fix.md`: «CranL object storage \| Riyadh / Saudi-4 \| The only in-country option» |
| 6 | **كرانل تُنهي TLS** وتوجّه إلى الحاوية مباشرة — لا Traefik ولا شبكة بروكسي خارجية | `DEPLOY_CRANL.md` |
| 7 | **`PORT` محجوز ومحقون = 80**، ولوحة التحكم ترفض استبداله | `DEPLOY_CRANL.md` §4 |
| 8 | **نوع البناء والفرع يُحدَّدان عند الإنشاء فقط** — لا واجهة تعديل ولا API؛ التغيير يعني تطبيقاً جديداً | `DEPLOY_CRANL.md` §3 |
| 9 | مناطق **Saudi-4 / Saudi-5 (الرياض)**، ونطاقات افتراضية `*.cranl.net` | كلا الملفين |
| 10 | النشر من **مستودع GitHub + فرع**؛ النمط العملي: بناء الصورة على GitHub Actions ثم `Dockerfile` جذري من سطر واحد يسحبها من GHCR | `DEPLOY_CRANL.md` §1 |

## الأثر على فوم ان — ما يسقط وما يبقى

### ❌ يسقط: `infra/supabase/docker-compose.yml` كما هو

الحزمة التي بنيتها (4 خدمات + قرصان دائمان) **لا تعمل على كرانل**: لا Compose
ولا أقراص دائمة. تبقى صالحة **للتطوير المحلي فقط** — وهي مفيدة هناك فعلاً.

### ✅ يبقى بلا تغيير

- `packages/db` كله: 31 جدولاً، 81 سياسة RLS، دوال الانتقال، الـ triggers.
  كلها Postgres قياسي ⇒ تعمل على Postgres 16 المُدار من كرانل.
- `packages/core` و `packages/ui` و `apps/web` و `apps/landing`.
- الافتراض **A10**: التطبيق (Saudi-5) وقاعدة البيانات والتخزين (Saudi-4/الرياض)
  كلها داخل المملكة.

### ⚠️ يحتاج تعديلاً

| البند | المشكلة | الحل |
|---|---|---|
| `sql/060_cron_schedules.sql` | `pg_cron`/`pg_net` يحتاجان `shared_preload_libraries` عند إقلاع Postgres — غير متاح غالباً على قاعدة مُدارة | جدولة خارجية: GitHub Actions مجدولة تنادي `/api/cron/*` بـ `CRON_SECRET`. الملف يتخطّى نفسه بـ NOTICE أصلاً، فلا يكسر شيئاً |
| إصدار Postgres | بنيتُ على 17 (`config.toml` و compose) | المواءمة على **16** لمطابقة الإنتاج |
| Supabase Storage | `STORAGE_BACKEND=file` يحتاج قرصاً دائماً | `STORAGE_BACKEND=s3` نحو تخزين كرانل في الرياض ⇒ الخدمة تصبح بلا حالة |
| `Dockerfile` | يجب أن يخدم على المنفذ **80** لا 3000 | تعديل الجذري |
| بناء Next | قد يتجاوز 4 غيغابايت | البناء على GitHub Actions ثم سحب الصورة |

## السؤال المعماري المفتوح: أين تعيش المصادقة؟

GoTrue **بلا حالة** (تخزّن في Postgres)، فيمكن نشرها كتطبيق كرانل ثانٍ. لكن ذلك
يعني تطبيقين على الأقل (+ Storage ثالث إن أردنا واجهة Supabase Storage)، ويحتاج
إنشاء مخطط `auth` ودور `supabase_auth_admin` يدوياً داخل القاعدة المُدارة.

البديل: مصادقة داخل التطبيق (ما كانت عليه قبل قرار 2026-09-18) ⇒ تطبيق واحد.
القرار للمؤسس — انظر `PROGRESS.md`.

## ما زال مجهولاً (يحتاج `docs.cranl.com`)

1. هل تتوفر أقراص دائمة على خطة أعلى من Pro؟
2. هل تدعم قاعدة كرانل المُدارة امتدادات (`pg_cron`, `pg_net`, `pgcrypto`)؟
3. هل يمكن ضبط معاملات إقلاع Postgres؟
4. هل تتخاطب تطبيقات كرانل داخلياً بالاسم، أم عبر الإنترنت العام فقط؟
5. جدولة (cron) على مستوى المنصة؟
6. حدود الذاكرة/المعالج على الخطط الأعلى، والأسعار.
7. سعة تخزين الكائنات وحصص الرموز (ورد عن خلل: «Quota limit exceeded. You can
   create no more than 50 tokens» عند إنشاء رمز حاوية).
