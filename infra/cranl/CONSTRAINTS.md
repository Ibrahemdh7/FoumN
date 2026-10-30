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

## الأسئلة المفتوحة — بعد توفير نسخة حقيقية (2026-09-19)

المؤسس أنشأ backend على CranL BaaS. ما يلي مستخرج من بيانات التوفير الرسمية
ومن اللوحة — **لا أسرار هنا**، السلسلة الكاملة في `.env` المحلي فقط.

| # | السؤال | الجواب |
|---|---|---|
| 1 | 🔴 **اتصال Postgres مباشر؟** | ✅ **نعم.** `postgres://postgres.<user>:<pass>@<host>:5432/postgres` — منفذ **5432 (session)** و**6543 (transaction)**. معمارية `packages/db` كلها صالحة: Drizzle و `withRole()` والسياسات الـ81 تعمل كما صُمِّمت |
| 4 | إصدار Postgres في BaaS | **17** (لا 16 كما في قواعد Applications) — يطابق `supabase/config.toml` |
| 8 | تخزين متوافق مع S3 | ✅ نقطة نهاية `/storage/v1/s3`، المنطقة `local` |
| — | واجهة MCP | ⛔ **محجوبة عند كرانل.** مُسجَّلة في `.mcp.json` ومعتمدة في `.claude/settings.json`، لكن `POST /mcp` يردّ `403 RBAC: access denied` مع كل صيغة اعتماد — بما فيها المفتاح السري الذي يفتح `/rest/v1/` بنجاح. سياسة RBAC على هذا المسار غير ممنوحة للحساب؛ يحتاج طلباً لكرانل |
| — | 🔑 **صيغة اسم المستخدم للمجمّع** | ⚠️ **قيد غير موثّق اكتُشف 2026-09-20.** Supavisor يتطلّب معرّف المستأجر **داخل اسم المستخدم**: `<role>.<tenant>`. أي `foumn_app` وحده يُرفض قبل بلوغ Postgres بـ`(ENOIDENTIFIER) no tenant identifier provided`. الصيغة الصحيحة: **`foumn_app.ibrahim`**. ينطبق على `DATABASE_URL` للتطبيق وعلى أي أداة تتصل بدور غير `postgres` |
| 2 | 🔴 **ضبط Send SMS Hook؟** | ⏳ **لم يُؤكَّد بعد** — يُفحص من اللوحة: Authentication → Hooks |
| 🔑 **صيغة اسم المستخدم للمجمّع** | ✅ **مؤكَّدة رسمياً 2026-09-20.** لوحة BaaS توثّقها صراحةً: `user: postgres.[POOLER_TENANT_ID]`. المستأجر هنا **`ibrahim`**. دور التطبيق يتصل بـ**`foumn_app.ibrahim`** — الدور مجرّداً يُرفض بـ`(ENOIDENTIFIER)` قبل بلوغ Postgres، فيبدو الخطأ عطلَ اتصال لا خطأ صلاحيات |
| 🔴 **دور مسار الطلبات** | ⚠️ **قياس 2026-09-20:** المالك بلا ضبط هوية يرى **11 مهمة**، ودور التطبيق يرى **0**. Postgres يعفي مالك الجدول من RLS ⇒ `DATABASE_URL` بدور مالك يُبطل الـ81 سياسة **بصمت**. الفصل إلزامي: `DATABASE_URL`=`foumn_app` (6543)، `DIRECT_URL`=`postgres` (5432). ويفرضه حارس إقلاع في `packages/db/src/client.ts` يرفض الإقلاع على اتصال معفى — ويفحص **ثلاث** آليات إعفاء: `superuser` و**ملكية الجدول** و`rolbypassrls` |
| 🔒 **الدور الإداري ليس superuser** | ⚠️ **مُقاس 2026-09-20.** `postgres` على النسخة `rolsuper = false`. الأثر العملي: **لا يمكن ضبط مُعامل مخصّص (`app.*`) خارج المعاملة إطلاقاً** — لا على تعريف دالة ولا على القاعدة ولا بمنح الصلاحية:<br>`create function … set app.x='on'` ⇒ `permission denied to set parameter`<br>`alter database … set app.x` ⇒ نفسه<br>`grant set on parameter app.x to postgres` ⇒ `permission denied for parameter`<br>**الآلية الوحيدة المتاحة: `set_config(..., true)` داخل المعاملة** — وهي ما يستعمله `withRole()`. أي تصميم يعتمد على GUC بنطاق الدالة يسقط على هذه المنصّة |
| 🧪 **صلاحيات دور التطبيق** | مُقاس: يتصل ✓ · يستدعي دوال pgTAP ✓ · يُنشئ جداول مؤقتة ✓ · **ممنوع من `CREATE` على `public`** ⇒ مساعدات pgTAP تُحمَّل بدور المالك ثم تُشغَّل الاختبارات بدور التطبيق |
| 3 | `pg_cron` / `pg_net` | ✅ **محسوم 2026-09-20.** كلاهما مثبّت على النسخة بعد تطبيق `001_extensions.sql`: `pg_cron` 1.6.4 و`pg_net` 0.20.3 و`pg_trgm` و`pgcrypto`. الجدولة عبر `pg_cron` قائمة — **لا حاجة لبديل GitHub Actions** |
| 5 | نطاق مخصّص | ⏳ النطاق الفرعي يُولَّد تلقائياً؛ هل يقبل `api.foumn.sa`؟ |
| 6 | النسخ الاحتياطي و PITR | ⏳ التواتر وإجراء الاستعادة |

### ⚠️ اكتشاف يغيّر حسابات الأمان

نقاط النهاية المتاحة على النسخة: `/rest/v1/` · `/auth/v1/` · `/storage/v1/` ·
`/realtime/v1/` · `/functions/v1/`.

أي أن **PostgREST يعمل ومكشوف للإنترنت** بمفتاح عام. فسياسات RLS عندنا ليست
طبقة دفاع داخلية — هي **الحاجز الوحيد** بين الإنترنت وبيانات المضيفين
والشركاء.

اختبرتُ هذا فعلياً: طلب لا يضبط `app.role` (وهو ما يحدث في كل طلب يصل عبر
PostgREST) يرى **صفر صفوف** في كل جدول وكل عرض — `turnover_tasks`،
`bookings`، `organizations`، `partner_visible_tasks`، `host_ops_tasks`.
**المنع هو الافتراض، لا السماح.** وهذه خاصية مقصودة في التصميم لا صدفة:
`current_app_role()` تعيد NULL فتسقط كل السياسات.

لكنها تعني أيضاً أن أي سياسة مستقبلية تُكتب بشرط متساهل تفتح ثغرة على
الإنترنت مباشرةً، لا على شبكة داخلية. لذلك: `npm --filter @foumn/db
provision:verify` بعد كل تغيير على `sql/010` أو `sql/011`.

### التحقق من نسختك

```powershell
$env:DATABASE_URL       = "postgres://postgres.<user>:<pass>@<host>:5432/postgres"
$env:FOUMN_APP_PASSWORD = "<كلمة مرور جديدة لدور التطبيق>"
npm run provision --workspace=@foumn/db          # ينشئ الدور + يطبّق SQL + يختبر
npm run provision:verify --workspace=@foumn/db   # اختبارات فقط
```

يُشغَّل **من جهازك**: بروكسي الخروج في جلسات Claude السحابية يحجب `cranl.net`
(‏403 على CONNECT)، فلا يمكن تشغيله من هناك.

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
| 4 | ~~`PORT` محجوز ومحقون = 80~~ → **المحقون فعلياً = 3000** | ❌ **صُحّح 2026-09-20 بفحص مباشر.** كرانل تحقن `PORT=3000` لكل تطبيق — تحقّقت من ثلاثة تطبيقات عاملة على الحساب (`aimdigital-landing`, `sanad-landing`, `landing-ksa`) وكلها `PORT=3000`، ومن `foumn-landing` لحظة إنشائه. الادّعاء الأصلي جاء من تقرير فريق خارجي واحد. الـ Dockerfile يخدم على **3000** |
| 5 | نوع البناء والفرع يُحدَّدان عند الإنشاء فقط | نضبطهما صحيحين من أول مرة |
| 8 | **`cranl apps create` يقبل خمسة حقول فقط**: `--repo --name --branch --build-type --region`. **لا خيار «مجلد جذر»** | مؤكَّد بفحص الملف التنفيذي (v1.7.0). مونوريبو بتطبيقين ⇒ كرانل تبني من الجذر و تقرأ `Dockerfile` الجذر وحده. لذلك الجذر الآن لـ`@foumn/landing` وبناء الويب في `Dockerfile.web` بانتظار نشره |
| 6 | كرانل تُنهي TLS وتوجّه للحاوية | لا Traefik ولا شهادات ولا Caddy على HTTPS |
| 7 | مناطق Saudi-4 / Saudi-5، نطاقات `*.cranl.net` | ✅ |
| 9 | **كل push على الفرع المربوط يُطلق نشراً فورياً** — مُقاس 2026-10-30 من `GET /applications/<id>/deployments`: دمج PR #1 (`78763f4`) وPR #2 (`d92e1e4`) نُشرا خلال ثوانٍ بلا أي طلب | الدمج في `claude/foumn-monorepo-setup-4uurcu` = نشر إنتاجي للصفحة التسويقية؛ إذن الدمج هو إذن النشر. ومع القيد 5: إعادة تسمية هذا الفرع (إلى `main` مثلاً) تقطع النشر حتى يُعاد إنشاء التطبيق |
