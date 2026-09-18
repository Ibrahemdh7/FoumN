# منصة كرانل (CranL) — منتجاتها وقيودها وأثرها على فوم ان

> **تحديث 2026-09-18:** كرانل أطلقت **BaaS** — Supabase مُدارة بالكامل داخل
> المملكة. هذا يغيّر المعمارية جذرياً نحو الأبسط. اقرأ القسم التالي أولاً.

## كرانل منتجان مختلفان — لا تخلط بينهما

| | **Applications** | **BaaS** |
|---|---|---|
| ما هو | تشغيل صورتك/كودك | Supabase أو Convex مُدارة |
| البناء | Railpack أو Dockerfile — **لا Docker Compose** | لا يوجد بناء — «no server to run» |
| التخزين الدائم | **لا أقراص دائمة** | مُدار بالكامل |
| الذاكرة | 4 غيغابايت لكل تطبيق (Pro) | غير منطبق |
| إقامة البيانات | منطقة تختارها | **«Full data residency»** |
| الصيانة | علينا | **«Fully managed by CranL»** |
| التكلفة | ضمن الخطة | **«Included in your plan, with no extra fees»** |

قيود «لا Compose / لا أقراص» في الجدول أعلاه تخصّ **Applications فقط**. كانت
هي التي أسقطت خطة الاستضافة الذاتية — و**BaaS يتجاوزها كلها**.

## BaaS — ما نعرفه

المصدر: إعلان [@Cranlcom](https://x.com/Cranlcom) الرسمي (31 يوليو 2026، حساب
موثّق) ولقطة من `app.cranl.com/dashboard/baas`:

- **Backend as a Service** — «A managed Supabase or Convex backend — no server to run»
- خيار **Supabase**: «Postgres database with auth, storage, and auto-generated REST & realtime APIs»
- «We'll provision a **dedicated instance** and assign it a domain automatically»
- **«Provisioning takes about 3–5 minutes»**
- «The subdomain is generated automatically and **can't be changed**»
- من نصّ الإعلان: **«deploy your Backend service in any region you choose»**
- لوحة التحكم تعرض كذلك: Applications · Storage · CDN · Sandbox · Emails · GitHub · Projects

## المعمارية بعد BaaS

```
GitHub (main)
  └─► GitHub Actions: بناء صورة Next.js  ──►  GHCR
        └─► CranL Application (Dockerfile، المنفذ 80، منطقة سعودية)
              └─► CranL BaaS · Supabase مُدارة (منطقة سعودية)
                    ├── Postgres  ← 31 جدولاً · 81 سياسة RLS · الدوال · triggers
                    ├── Auth (GoTrue)  ← رقم جوال + OTP عبر بوابة سعودية
                    └── Storage  ← صور المهام، روابط موقّعة قصيرة العمر
```

**تطبيق واحد + خلفية مُدارة واحدة.** لا Compose، لا أقراص، لا Kong، لا خدمات
نصونها بأنفسنا.

## ماذا يعني هذا لقرارات الوثيقة

| القرار | الحالة الآن |
|---|---|
| **A10** — كل شيء داخل المملكة | ✅ **قائم**. «Full data residency» + منطقة نختارها |
| **C17** — رفض الاستضافة الذاتية: «عشر خدمات يصونها شخصان بلا نسخ احتياطي مُدار ولا ترقيات» | ✅ **الاعتراض يسقط** — لأننا لم نعد نستضيف ذاتياً. «Fully managed by CranL» |
| **H9/C9** — رفض مزوّدي الرسائل الدوليين | ⚠️ يتوقف على إتاحة Send SMS Hook في لوحة BaaS — سؤال مفتوح رقم 2 أدناه |
| قرار المؤسس: **Supabase Auth** | ✅ صار الخيار الطبيعي، لا عبئاً إضافياً |

## أثره على ما بنيناه

| الملف | المصير |
|---|---|
| `packages/db` (31 جدولاً، 81 سياسة، الدوال، triggers) | ✅ **يبقى كما هو** — Postgres قياسي |
| `apps/web` بما فيه Supabase Auth و Storage | ✅ **يبقى كما هو** |
| `infra/supabase/docker-compose.yml` | ↘️ **للتطوير المحلي فقط**. الإنتاج على BaaS |
| `infra/supabase/backup/` | ↘️ من *إلزامي* إلى **دفاع في العمق** — النسخ صارت مُدارة، لكن نسخة منطقية خاصة تبقى ممارسة سليمة |
| `sql/060_cron_schedules.sql` | ⚠️ يتوقف على إتاحة `pg_cron` — سؤال مفتوح رقم 3 |

## أسئلة مفتوحة — تحتاج `docs.cranl.com` أو لوحة BaaS

مرتّبة بالأهمية. الأول **حاسم**: إن لم يتوفر اتصال Postgres مباشر، فمعمارية
`packages/db` كلها (Drizzle + `SET LOCAL` + RLS) تحتاج إعادة نظر.

1. 🔴 **هل تُعطي BaaS سلسلة اتصال Postgres مباشرة** (`postgresql://…:5432/postgres`)؟
   نحتاجها لـ Drizzle وللمعاملات التي تفتح `app.role`/`app.user_id`/`app.org_id`.
   (Supabase الحقيقية تعطيها؛ يلزم التأكيد أن كرانل تكشفها.)
2. 🔴 **هل يمكن ضبط Send SMS Hook** في GoTrue لتوجيه OTP إلى Unifonic/Msegat؟
   بدونها يعود اكتشاف H9/C9: رسائل دولية تُرشَّح للأرقام السعودية.
3. 🟠 هل `pg_cron` و `pg_net` متاحان؟ إن لا، الجدولة عبر GitHub Actions مجدولة
   تنادي `/api/cron/*` بـ `CRON_SECRET` (الملف يتخطّى نفسه بـ NOTICE أصلاً).
4. 🟠 إصدار Postgres في BaaS؟ (Applications يصاحبها Postgres **16** مُدار)
5. 🟠 **نطاق مخصّص** — النطاق الفرعي «لا يمكن تغييره»؛ هل يمكن ربط
   `api.foumn.sa`؟ يؤثر على `API_EXTERNAL_URL` وروابط إعادة التوجيه.
6. 🟡 النسخ الاحتياطي و PITR: ما التواتر؟ وكيف نستعيد؟ وهل نستطيع تصدير نسخة خاصة؟
7. 🟡 المناطق السعودية المتاحة لـ BaaS تحديداً (Applications: Saudi-4 / Saudi-5)
8. 🟡 الحدود: حجم القاعدة، الاتصالات المتزامنة، سعة التخزين

---

## ملحق: قيود Applications (للرجوع)

هذه تخصّ تطبيق Next.js نفسه، لا BaaS. المصدر: نشر حقيقي موثّق —
[`code92-dev/jadawel_cranl`](https://github.com/code92-dev/jadawel_cranl)،
`docs/DEPLOY_CRANL.md` و `cranl_fix.md` (أغسطس–سبتمبر 2026). تجربة فريق واحد،
لا توثيق رسمي.

| # | القيد | الأثر على فوم ان |
|---|---|---|
| 1 | Railpack أو Dockerfile فقط — لا Docker Compose | نستخدم Dockerfile |
| 2 | لا أقراص دائمة | لا حالة داخل الحاوية — وهو ما يناسبنا أصلاً |
| 3 | 4 غيغابايت لكل تطبيق (Pro) | بناء Next على GitHub Actions ثم سحب الصورة من GHCR |
| 4 | `PORT` محجوز ومحقون = 80 | الـ Dockerfile يخدم على 80 |
| 5 | نوع البناء والفرع يُحدَّدان عند الإنشاء فقط | نضبطهما صحيحين من أول مرة |
| 6 | كرانل تُنهي TLS وتوجّه للحاوية | لا Traefik ولا شهادات ولا Caddy على HTTPS |
| 7 | مناطق Saudi-4 / Saudi-5، نطاقات `*.cranl.net` | ✅ |
