# 00 · نظرة عامة على المعمارية (Architecture Overview)

> المصدر: القسم 07 من وثيقة التصميم v0.3، "System Design"، مع **تفوّق (supersession)** بقرار
> بنية تحتية بتاريخ 2026-09-18. انظر الصندوق أدناه.

> ⚠️ **STACK CHANGE (2026-09-18):** الوثيقة الأصلية تفترض "Postgres مُدار + S3" على منصة
> كرانل مباشرة. هذا القرار **تجاوزته** بنية فعلية: **Supabase ذاتي الاستضافة على كرانل**
> (منطقة Saudi Arabia 1) — قاعدة بيانات Postgres، Supabase Storage بدل S3 الخام، وSupabase
> Auth (GoTrue) بدل طبقة مصادقة داخلية. الاستضافة (Next.js في Docker على كرانل) والمهام
> المجدولة (الآن `pg_cron` + `pg_net` بدل Kranal Schedules) لم تتغيّر جوهرياً. البيانات لا
> تزال بالكامل داخل المملكة (تُبقي على افتراض A10)، لكن **النسخ الاحتياطي والاستعادة
> والترقيات صارت مسؤوليتنا نحن** لا مسؤولية خدمة مُدارة — هذا هو الفرق التشغيلي الجوهري.
> التفاصيل والبدائل المرفوضة في
> [`../decisions/0001-modular-monolith-on-kranal.md`](../decisions/0001-modular-monolith-on-kranal.md).

## المبادئ الحاكمة (Governing Principles)

1. **Postgres هو مصدر الحقيقة (source of truth).** الحجوزات والمهام والمخزون والفواتير جداول
   بعلاقات صريحة، والمنطق الحساس دوال SQL/PL-pgSQL تُستدعى من triggers، فتعمل بنفس السلوك من
   أي واجهة (الويب، PostgREST المستقبلي، سكربت داخلي). المنطقة الزمنية `Asia/Riyadh` في كل
   حساب نافذة؛ جداول الخلفية تعمل بـ UTC فتُحوَّل عند الحاجة.
2. **الكتابة عبر دوال (functions) لا عبر الجداول مباشرة.** تغيير حالة المهمة أو سعرها لا يتم
   بـ `UPDATE` من العميل؛ سياسات RLS تمنع ذلك أصلاً، والانتقالات كلها دوال RPC تتحقق من
   الحالة السابقة وتسجّل حدثاً في `task_events` (سجل إلحاقي append-only يغذّي SLA والتقرير
   والتدقيق).
3. **العزل بـ RLS لا بالكود.** كل جدول له سياسات لكل دور (`host_owner`، `partner_admin`،
   `worker`، `ops`)، وكل طلب يفتح معاملة بصلاحيات المستخدم (`SET LOCAL` للدور والمعرّف عبر
   `app.role` / `app.user_id` / `app.org_id`) فتنطبق السياسات مهما كان مسار الـ API. **لا
   يوجد مسار "ينسى" التحقق** — هذا يبقى صحيحاً بعد التحوّل لـ Supabase: `withRole()` يفتح
   المعاملة بـ `auth.uid()` المُتحقَّق من JWT الخاص بـ GoTrue، و`current_app_user()` تتراجع
   (fallback) لـ `auth.uid()` عند غياب الـ GUC، فطلب عبر PostgREST/supabase-js يبقى محكوماً
   بنفس الـ 81 سياسة.
4. **الأحداث عبر outbox.** جدول `notifications` يُملأ بـ trigger ويُفرَّغ بمهمة مجدولة كل
   دقيقة (`pg_cron` يستدعي `/api/cron/*` عبر `pg_net` بترويسة `CRON_SECRET`) بقفل
   `FOR UPDATE SKIP LOCKED` وحالة "قيد الإرسال"، فلا يتكرر إشعار عند تداخل التشغيل.
5. **Idempotency حقيقية لا شكلية.** المزامنة بمفتاح الحدث ثم بتداخل التواريخ على مستوى الوحدة؛
   صف `payments` يُنشأ **قبل** طلب التحصيل ويُستعلم بمرجعه عند إعادة المحاولة؛ webhooks تُتحقق
   توقيعاتها وتُزال تكراراتها بمعرّف العملية.
6. **التجاوز اليدوي دائماً ممكن.** كل حالة قد تعلق في الواقع لها زر في لوحة العمليات مع سبب
   مسجّل إلزامياً في `audit_log` — التجربة الأولى تُدار بيد بشرية جزئياً، والنظام يصمَّم ليدعم
   ذلك لا ليقاومه.

## الوحدات ومسؤولياتها (Modules)

كل وحدة لها غرض واحد وواجهة واضحة، وتُختبر وحدها. القاعدة العملية: لو ما قدرت تشرح ماذا تفعل
الوحدة بدون قراءة داخلها، الحدود تحتاج إعادة رسم.

| الوحدة | الموقع | المسؤولية | تُستدعى | تعتمد على |
|---|---|---|---|---|
| **Channel Sync** | `jobs/sync-ical` | تجلب iCal لكل اتصال نشط، تحلل VEVENT، تصنّف حجز/حجب، تدمج المتداخل زمنياً من مصادر مختلفة لنفس الوحدة | كل 15 دقيقة (schedule) أو يدوياً بزر "حدّث الآن" | `channel_connections`، الشبكة الخارجية |
| **Turnover Engine** | `sql/turnover.sql` | لكل حجز مؤكد: تحسب النافذة، slack، تنشئ `turnover_task`، تعيد حساب نافذة المهمة السابقة عند تغيّر الحجز التالي | trigger بعد insert/update على `bookings` أو تغيير أوقات الوحدة | `properties`، `price_book` |
| **Dispatch** | `sql/dispatch.sql` + `jobs/sla` | تعرض المهمة على الشريك الأساسي بمهلة، ثم الاحتياطي؛ البث للعاجل؛ التصعيد بالتنبؤ | عند إنشاء المهمة، وكل دقيقة لفحص المهل، وعند الرفض | `partner_slots`، تقويم SLA، `task_events` |
| **Worker Execution** | `apps/web/app/(worker)` | مهام اليوم/غداً، "في الطريق"، "وصلت" (كشف الكود عبر RPC)، صور، قائمة تحقق، ملاءات، حقيبة، مشاكل | PWA على جوال العامل، تعمل مع اتصال متقطع | RLS للعامل، bucket صور بروابط موقّعة |
| **Host Portal** | `apps/web/app/(host)` | إعداد الوحدات، ربط التقويمات، شاشة "اليوم"، التقرير، الاعتراض، الفواتير | ويب جوال أولاً | API التطبيق، مزود الدفع |
| **Partner Board** | `apps/web/app/(partner)` | عروض جديدة، قبول، تعيين عامل، لوحة اليوم، مخزون، كشف أسبوعي | ويب حاسب/جوال | Dispatch، Kits & Inventory، webhook واتساب |
| **Kits & Inventory** | `sql/inventory.sql` | قوالب الحقائب، دفتر مخزون لكل شريك، تنبيه نقص، تعديل يدوي بسبب | trigger عند إكمال المهمة، إدخال يدوي | `kits`، `kit_items`، `inventory_ledger` |
| **Billing** | `sql/billing.sql` + `api/payments` | خصم الدوران، فوترة الباقة مقدماً، فاتورة أسبوعية للإضافي والحقائب، تحويلات الشركاء | trigger عند `verified`، جدولة أسبوعية، webhook الدفع | `price_book`، `invoices`، `payments`، `partner_payouts` |
| **Notifications** | `jobs/notify` + `api/webhooks/whatsapp` | تفريغ outbox لقوالب واتساب (~12 حدثاً × 3 لغات)، استقبال ردود العمّال | جدولة كل دقيقة، webhook فوري | WhatsApp Cloud API، بوابة SMS |
| **Ops Console** | `apps/web/app/(ops)` | لوحة SLA بالتنبؤ، طابور التصعيدات، قرارات الاعتراض، تعديل أي سجل بسبب | داخلياً، دور `ops` | كل الجداول عبر سياسات الدور، `audit_log` |

## مسار البيانات (Data Flow, مُحدَّث للـ Supabase)

التقويمات تُقرأ كل 15 دقيقة وتُدمج على مستوى الوحدة؛ أي تغيير في حجز يشغّل محرك الدوران الذي
يولّد المهمة أو يعدّلها أو يلغيها ويحسب هامش الوقت؛ التوزيع يعرضها على الشريك الثابت ثم
الاحتياطي؛ الواجهات كلها تقرأ وتكتب عبر API التطبيق (Next.js Route Handlers/Server Actions)
الذي يتحقق من JWT الصادر عن GoTrue ثم يفتح كل معاملة بصلاحيات المستخدم فتنطبق RLS؛ المهام
الدورية الآن `pg_cron` + `pg_net` على Supabase تستدعي `/api/cron/*` بترويسة `CRON_SECRET`؛
والمصادقة (OTP عبر Unifonic/Msegat عبر GoTrue Send SMS Hook) والإشعارات والتحصيل تخرج إلى
مزودين محليين. كل شيء — التطبيق، قاعدة البيانات، الصور — في منطقة السعودية.

## مخطط المعمارية

```mermaid
flowchart TB
    subgraph EXT["مصادر خارجية"]
        GATHERN["جاذر إن · iCal"]
        AIRBNB["Airbnb · iCal"]
        WA["WhatsApp Cloud API"]
        SMS["بوابة SMS محلية<br/>Unifonic / Msegat"]
        PAY["مزود دفع بتقسيم<br/>Tap / HyperPay"]
    end

    subgraph KRANAL["كرانل · Saudi Arabia 1"]
        subgraph APP["Next.js monolith (Docker)"]
            SYNC["Channel Sync<br/>jobs/sync-ical"]
            ENGINE["Turnover Engine<br/>sql/turnover.sql"]
            DISPATCH["Dispatch<br/>sql/dispatch.sql"]
            HOST["Host Portal<br/>(host)"]
            PARTNER["Partner Board<br/>(partner)"]
            WORKER["Worker Execution<br/>PWA (worker)"]
            OPS["Ops Console<br/>(ops)"]
            BILLING["Billing<br/>sql/billing.sql"]
            NOTIFY["Notifications<br/>jobs/notify"]
        end

        subgraph SUPA["Supabase ذاتي الاستضافة"]
            PG[("Postgres<br/>RLS + دوال + triggers")]
            AUTH["Supabase Auth<br/>(GoTrue)"]
            STORAGE["Supabase Storage<br/>صور المهام"]
            CRON["pg_cron + pg_net<br/>مهام مجدولة"]
        end
    end

    GATHERN -->|iCal| SYNC
    AIRBNB -->|iCal| SYNC
    SYNC --> ENGINE
    ENGINE -->|trigger| PG
    PG -->|turnover_task| DISPATCH
    DISPATCH --> PARTNER
    PARTNER --> WORKER
    WORKER -->|صور| STORAGE
    WORKER -->|task_events| PG
    HOST --> PG
    OPS --> PG
    BILLING --> PG
    PG -->|outbox| NOTIFY
    NOTIFY <-->|قوالب/ردود| WA
    AUTH -->|OTP hook| SMS
    BILLING <-->|تحصيل/تحويل| PAY
    CRON -->|كل دقيقة/15د| SYNC
    CRON --> DISPATCH
    CRON --> NOTIFY
    CRON --> BILLING

    HOST -.->|JWT| AUTH
    PARTNER -.->|JWT| AUTH
    WORKER -.->|JWT| AUTH
    OPS -.->|JWT| AUTH
```

### نسخة ASCII (للقراءة بلا عارض mermaid)

```
[جاذر إن/Airbnb iCal] -> [Channel Sync] -> [Turnover Engine] -> [Postgres+RLS]
                                                                       |
                                    +----------------------------------+
                                    v                                  v
                              [Dispatch]                         [outbox notifications]
                                    |                                  |
                              [Partner Board]                    [Notifications job]
                                    |                                  |
                              [Worker PWA] --photos--> [Supabase Storage]
                                    |
                              [task_events] -> [Ops Console] -> [audit_log]

[Host Portal] <-> [Postgres+RLS] <-> [Billing] <-> [مزود دفع بتقسيم]
[Supabase Auth/GoTrue] --OTP hook--> [بوابة SMS محلية]
[pg_cron + pg_net] --triggers--> [Channel Sync | Dispatch | Notifications | Billing]
```

---
انظر أيضاً: [`01-data-model.md`](./01-data-model.md)،
[`02-task-lifecycle.md`](./02-task-lifecycle.md)،
[`04-security-and-compliance.md`](./04-security-and-compliance.md)،
و[`../decisions/0001-modular-monolith-on-kranal.md`](../decisions/0001-modular-monolith-on-kranal.md).
