# Supabase — قاعدة البيانات والتخزين

> **قرار بتاريخ 2026-09-18 (مُحدَّث):** قاعدة بيانات فوم ان ومصادقتها وتخزينها
> على **CranL BaaS** — Supabase **مُدارة بالكامل** داخل المملكة، والتطبيق نفسه
> على CranL Applications. هذا يَنسخ C17 و A6 في وثيقة المنتج 0.3.
>
> اعتراض **C17** على Supabase («عشر خدمات يصونها شخصان بلا نسخ احتياطي مُدار
> ولا ترقيات») **يسقط**: نحن لا نستضيف شيئاً — كرانل تُدير الحزمة، والإعلان
> الرسمي ينصّ على «Fully managed by CranL» و«Full data residency».
> والافتراض **A10** يبقى قائماً: لا نقل بيانات خارج المملكة.

## ما نستخدمه من Supabase وما لا نستخدمه

| المكوّن | نستخدمه؟ | لماذا |
|---|---|---|
| Postgres المُدار | ✅ | النسخ الاحتياطي و PITR والترقيات مُدارة — تحلّ بند «pg_dump ليلي» المعلّق في الوثيقة |
| Storage | ✅ | حاوية `task-photos` خاصة + روابط موقّعة قصيرة العمر |
| `pg_cron` + `pg_net` | ✅ | تحلّ محل «جداول كرانل» — انظر `packages/db/sql/060_cron_schedules.sql` |
| **Supabase Auth (GoTrue)** | ✅ | قرار المؤسس 2026-09-18. رقم جوال + OTP فقط. اكتشاف **H9/C9** يُستوفى عبر **Send SMS Hook** الذي يحوّل التسليم إلى بوابة سعودية (Unifonic / Msegat) بدل Twilio/MessageBird |
| **PostgREST** | ❌ | التطبيق monolith يتصل بـ Postgres مباشرة؛ الـ API عندنا Route Handlers |
| **Realtime** | ❌ | خارج نطاق الـ MVP (C16). استطلاع خفيف كل 30 ثانية يكفي |
| **`auth.uid()` في RLS** | ❌ | سياساتنا تقرأ `app.role` / `app.user_id` / `app.org_id` من `set_config` داخل المعاملة |

## ✅ إقامة البيانات — محسومة

**CranL BaaS** يوفّر Supabase مُدارة داخل المملكة، بنصّ الإعلان الرسمي:
«**Full data residency**» و«**Fully managed by CranL**» و«deploy your Backend
service in **any region you choose**».

فالافتراض **A10** في الوثيقة («كل شيء داخل المملكة، فلا نقل خارج الحدود ولا
بنود تعاقدية قياسية») **يبقى قائماً** — ولا حاجة لتقييم أثر نقل ولا لضوابط
النقل في PDPL.

> ملاحظة: سحابة Supabase العامة لا تملك أي منطقة في الشرق الأوسط (17 منطقة،
> أقربها فرانكفورت ومومباي). لهذا كان BaaS من كرانل هو ما جعل القرار ممكناً.

## التطوير المحلي

```bash
supabase start                 # Postgres + Storage + Studio محلياً
npm run sql --workspace=@foumn/db    # تطبيق ملفات packages/db/sql بالترتيب
npm run seed --workspace=@foumn/db   # بيانات بذر عربية واقعية
```

`supabase start` يطبع `DATABASE_URL` و`anon key` و`service_role key` — ضعها في `.env`.

## مصدر الحقيقة للمخطط

المخطط والسياسات والدوال كلها في **`packages/db/`**، لا هنا:

```
packages/db/src/schema/   ← تعريفات Drizzle (الجداول والأنواع والفهارس)
packages/db/sql/          ← RLS والدوال والـ triggers والجدولة (مرقّمة، idempotent)
```

`supabase/migrations/` يُولَّد من `packages/db/sql/` ولا يُحرَّر يدوياً:

```bash
npm run supabase:migrations --workspace=@foumn/db
```

## قبل أول نشر على الإنتاج (BaaS)

- [ ] إنشاء backend من `app.cranl.com/dashboard/baas` ← Supabase، منطقة سعودية
- [ ] **تأكيد وجود سلسلة اتصال Postgres مباشرة** — بدونها لا يعمل Drizzle ولا
      `withRole()` ولا سياسات RLS الـ81 (السؤال الحاسم رقم 1 في
      `infra/cranl/CONSTRAINTS.md`)
- [ ] إنشاء دور التطبيق `foumn_app` (غير superuser) وربط `DATABASE_URL` به —
      الاتصال بـ `postgres` أو بمفتاح `service_role` **يتجاوز الـ81 سياسة كلها**
- [ ] تطبيق `packages/db/sql/*` بالترتيب على القاعدة المُدارة
- [ ] ضبط **Send SMS Hook** في GoTrue نحو `/api/auth/hooks/send-sms` بسرّ موقّع
- [ ] إنشاء حاوية `task-photos` خاصة وسياسة الاحتفاظ 12 شهراً
- [ ] الجدولة: `pg_cron` إن كان متاحاً، وإلا GitHub Actions مجدولة تنادي
      `/api/cron/*` بـ `CRON_SECRET`
- [ ] توثيق تواتر النسخ الاحتياطي المُدار وإجراء الاستعادة
