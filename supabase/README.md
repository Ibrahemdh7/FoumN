# Supabase — قاعدة البيانات والتخزين

> **قرار بتاريخ 2026-09-18:** قاعدة بيانات فوم ان وتخزينها على **Supabase**،
> والتطبيق نفسه يُنشر على **كرانل**. هذا القرار **يَنسخ** C17 و A6 في وثيقة
> المنتج 0.3، اللذين اختارا Postgres المُدار على كرانل *بدلاً من* Supabase.
> سبب النسخ: قرار المؤسس. الأثر موثّق أدناه وفي `docs/decisions/`.

## ما نستخدمه من Supabase وما لا نستخدمه

| المكوّن | نستخدمه؟ | لماذا |
|---|---|---|
| Postgres المُدار | ✅ | النسخ الاحتياطي و PITR والترقيات مُدارة — تحلّ بند «pg_dump ليلي» المعلّق في الوثيقة |
| Storage | ✅ | حاوية `task-photos` خاصة + روابط موقّعة قصيرة العمر |
| `pg_cron` + `pg_net` | ✅ | تحلّ محل «جداول كرانل» — انظر `packages/db/sql/060_cron_schedules.sql` |
| **Supabase Auth** | ❌ | مزوّدو الرسائل الدوليون تُرشَّح رسائلهم للأرقام السعودية بلا اسم مرسل مسجّل (اكتشاف **H9/C9**). نبقى على `better-auth` + بوابة سعودية (Unifonic / Msegat) |
| **PostgREST** | ❌ | التطبيق monolith يتصل بـ Postgres مباشرة؛ الـ API عندنا Route Handlers |
| **Realtime** | ❌ | خارج نطاق الـ MVP (C16). استطلاع خفيف كل 30 ثانية يكفي |
| **`auth.uid()` في RLS** | ❌ | سياساتنا تقرأ `app.role` / `app.user_id` / `app.org_id` من `set_config` داخل المعاملة |

## ⚠️ إقامة البيانات — قرار مفتوح

Supabase **لا تملك أي منطقة في السعودية ولا في الشرق الأوسط**. المناطق المتاحة
(من مصدر Supabase نفسه، `packages/shared-data/regions.ts`):

```
us-east-1  us-east-2  us-west-1  us-west-2  ca-central-1
eu-west-1  eu-west-2  eu-west-3  eu-central-1  eu-central-2  eu-north-1
ap-south-1  ap-southeast-1  ap-southeast-2  ap-northeast-1  ap-northeast-2
sa-east-1
```

الافتراض **A10** في الوثيقة كان: «كل شيء في منطقة Saudi Arabia 1 على كرانل، فلا
نقل خارج الحدود ولا بنود تعاقدية قياسية». هذا الافتراض **لم يعد قائماً** مع
Supabase السحابية. البيانات الشخصية عندنا ليست بيانات ضيوف (لا نخزّنها أصلاً)،
لكنها تشمل **أرقام جوالات المضيفين والشركاء والعمّال** — وهي بيانات شخصية
بموجب نظام حماية البيانات الشخصية (PDPL).

الخيارات المطروحة على المؤسس — القرار في الأسبوع صفر:

1. **Supabase السحابية** في أقرب منطقة (`eu-central-1` فرانكفورت أو `ap-south-1` مومباي)
   مع استيفاء ضوابط النقل خارج المملكة في PDPL.
2. **Supabase مستضافة ذاتياً** على كرانل في منطقة Saudi Arabia 1 — تحفظ الإقامة،
   لكن الوثيقة نفسها رفضتها في C17 («عشر خدمات يصونها شخصان بلا نسخ احتياطي
   مُدار ولا ترقيات»).
3. **هجين**: Supabase السحابية لقاعدة البيانات، والصور في تخزين كرانل داخل المملكة.

> تنبيه من توثيق Supabase نفسه: «اختيار المنطقة ضابط لموقع البيانات، وليس
> إثباتاً للامتثال التنظيمي».

## التطوير المحلي

```bash
supabase start                 # Postgres + Storage + Studio محلياً
pnpm --filter @foumn/db sql    # تطبيق ملفات packages/db/sql بالترتيب
pnpm --filter @foumn/db seed   # بيانات بذر عربية واقعية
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
pnpm --filter @foumn/db supabase:migrations
```

## قبل أول نشر على الإنتاج

- [ ] اختيار المنطقة (انظر التحذير أعلاه) وتوثيق قرار PDPL
- [ ] تفعيل `pg_cron` و`pg_net` من لوحة Supabase
- [ ] ضبط إعدادات الجدولة على مستوى القاعدة:
      `alter database postgres set app.base_url = 'https://app.foumn.sa';`
      `alter database postgres set app.cron_secret = '<CRON_SECRET>';`
- [ ] إنشاء دور التطبيق `foumn_app` (غير superuser) وربط `DATABASE_URL` به
      حتى تنطبق سياسات RLS — الاتصال بـ `postgres` أو `service_role` **يتجاوزها**
- [ ] إنشاء حاوية `task-photos` خاصة وسياسة الاحتفاظ 12 شهراً
- [ ] تأكيد النسخ الاحتياطي و PITR على الخطة المدفوعة
