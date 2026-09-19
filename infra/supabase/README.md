# حزمة Supabase المستضافة ذاتياً — فوم ان

> **القرار (2026-09-18):** التطبيق وقاعدة البيانات والتخزين كلها على **كرانل،
> منطقة Saudi Arabia 1**، بحزمة Supabase نستضيفها بأنفسنا.
> هذا يَنسخ C17 و A6 في وثيقة المنتج 0.3.

## لماذا هذا القرار جيد، وما ثمنه

| | |
|---|---|
| ✅ **إقامة البيانات** | الافتراض **A10** يبقى صحيحاً: لا نقل خارج المملكة، ولا بنود تعاقدية قياسية، ولا حاجة لتقييم أثر نقل. سحابة Supabase لم تكن تتيح هذا — 17 منطقة ولا واحدة في الشرق الأوسط. |
| ✅ **GoTrue داخل المملكة** | وهو ما يجعل Supabase Auth ممكنة أصلاً: نوجّه تسليم OTP إلى بوابة سعودية عبر Send SMS Hook بدل Twilio/MessageBird — فيبقى اكتشاف **H9/C9** مستوفى. |
| ⚠️ **الثمن** | اعتراض **C17** صار واقعنا: **النسخ الاحتياطي والاستعادة والترقيات مسؤوليتنا**. لا تكتب في أي وثيقة أن النسخ الاحتياطي «مُدار». |

## التقليم: من 13 خدمة إلى 4

اعتراض C17 كان: «عشر خدمات يصونها شخصان». قلّمنا الحزمة الرسمية إلى ما نستخدمه فعلاً.

| أبقيناه | لماذا | حذفناه | لماذا |
|---|---|---|---|
| `db` | Postgres + RLS + `pg_cron`/`pg_net` | `rest` (PostgREST) | التطبيق monolith يتصل بـ Postgres مباشرة |
| `auth` (GoTrue) | هوية فوم ان | `realtime` | خارج نطاق MVP (C16) |
| `storage` | صور المهام | `functions` | لا نستخدم Edge Functions |
| `api-gw` (Kong) | بوابة واحدة لـ `/auth/v1` و `/storage/v1` | `imgproxy` | تحويل الصور معطَّل؛ الضغط على جهاز العامل (C11) |
| | | `supavisor` | حاوية تطبيق واحدة؛ التجميع في `postgres.js` |
| | | `analytics`/`vector` | لا نحتاج Logflare |
| | | `studio`/`meta` | خلف `--profile dev` فقط، لا تعمل في الإنتاج |

إعداد البوابة عندنا **~95 سطراً** مقابل **467** في الحزمة الرسمية، لأن كل مسار
لا يوجد هو مسار لا يحتاج تدقيقاً أمنياً.

## التشغيل

```bash
cd infra/supabase
node scripts/generate-keys.mjs > .env     # ثم أكمل العناوين يدوياً
cp .env.example .env.reference            # للرجوع إلى بقية المتغيرات
docker compose up -d                      # 4 خدمات
docker compose --profile dev up -d        # + Studio للتطوير

# ثم طبّق مخطط فوم ان (مصدر الحقيقة في packages/db)
cd ../..
DATABASE_URL="postgres://postgres:<POSTGRES_PASSWORD>@127.0.0.1:5432/postgres" \
  npm run sql --workspace=@foumn/db
```

`scripts/generate-keys.mjs` يولّد `JWT_SECRET` ثم **يوقّع** به `ANON_KEY` و
`SERVICE_ROLE_KEY` — فهما رمزا JWT بحمولة `{ role, iss: "supabase" }`، لا
مفتاحان عشوائيان، ولا يمكن توليدهما بمعزل عن السر.

## دور التطبيق — لا تتخطَّ RLS

`DATABASE_URL` في التطبيق **يجب** أن يشير إلى دور غير superuser تنطبق عليه
السياسات. الاتصال كـ `postgres` أو `supabase_admin` أو بمفتاح `service_role`
**يتجاوز الـ81 سياسة كلها**:

```sql
create role foumn_app login password '<كلمة مرور قوية>';
grant usage on schema public to foumn_app;
grant select, insert, update, delete on all tables in schema public to foumn_app;
grant execute on all functions in schema public to foumn_app;
alter default privileges in schema public
  grant select, insert, update, delete on tables to foumn_app;
```

## ما زلت أحتاجه من توثيق كرانل

`docs.cranl.com` محجوب على مستوى سياسة الخروج في جلستي، فلم أستطع قراءته.
هذه الأسئلة تحدد ما إذا كان الملف أعلاه يعمل كما هو أو يحتاج تعديلاً:

| # | السؤال | لماذا يهم |
|---|---|---|
| 1 | هل تدعم كرانل **Docker Compose** متعدد الخدمات، أم حاوية واحدة لكل تطبيق؟ | إن كانت حاوية واحدة، نحتاج 4 تطبيقات منفصلة + شبكة داخلية بينها |
| 2 | **أقراص دائمة (persistent volumes)** — كيف تُعرَّف وما حدّ الحجم؟ | `db-data` و `storage-data` يجب ألا تُمحى مع كل نشر |
| 3 | **الشبكة الداخلية** — هل تتخاطب الخدمات بالاسم (`db`, `auth`)؟ | إعداد Kong و GoTrue يعتمد على ذلك |
| 4 | هل يمكن تمرير **معاملات إقلاع Postgres** (`shared_preload_libraries`)؟ | `pg_cron` و `pg_net` لا يعملان بدونها |
| 5 | **نسخ احتياطي للأقراص** على مستوى المنصة؟ وهل يمكن جدولة cron على المضيف؟ | يحدد هل `backup/backup.sh` يكفي أم نحتاج أكثر |
| 6 | تأكيد توفّر منطقة **Saudi Arabia 1** والخطة المطلوبة | أساس الافتراض A10 كله |
| 7 | كيف تُدار **الأسرار** ومتغيرات البيئة؟ | `JWT_SECRET` و `SERVICE_ROLE_KEY` لا يدخلان git |
| 8 | حدود **الذاكرة/المعالج** لكل خدمة | Postgres + GoTrue + Storage + Kong معاً |

إن كان الأسهل: الصق صفحات «Deploy» و«Databases» و«Volumes» و«Networking» هنا،
أو ارفع ملفاتها إلى المستودع، وأُكمل الملف فوراً.

## النسخ الاحتياطي — ليس اختيارياً

انظر [`backup/`](./backup/). `backup.sh` ينسخ قاعدة البيانات (`pg_dump -Fc`)
وملفات التخزين وبصمة `SHA256SUMS`. `restore.sh` يتحقق من البصمة ثم يستعيد.

قاعدتان:

1. **نسخة على نفس الخادم ليست نسخة احتياطية.** انسخها خارج الجهاز، إلى وجهة
   **داخل المملكة** حتى لا ينكسر A10.
2. **نسخة لا تُختبر استعادتها ليست نسخة.** جرّب `restore.sh` على بيئة اختبار
   شهرياً — وهذه بوابة M5، لا بند في قائمة.
