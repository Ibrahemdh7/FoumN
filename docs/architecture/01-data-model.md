# 01 · نموذج البيانات (Data Model)

> المصدر: القسم 07 من وثيقة التصميم v0.3، "نموذج البيانات".

السلسلة الأساسية: **وحدة → اتصال تقويم → حجز → مهمة دوران → عرض على شريك → عامل**. كل ما
تنتجه المهمة (أحداث، قائمة تحقق، صور، استهلاك حقيبة، بند فاتورة) يتعلق بها مباشرة، فتُدقَّق
كوحدة واحدة. `turnover_tasks` مركز النظام، و`task_events` سجله الإلحاقي (عرض، قبول، في
الطريق، وصول، صور، إنهاء، اعتماد، تصعيد) الذي تُشتق منه كل الطوابع الزمنية ولوحة SLA.

## جدول الكيانات

| الجدول | الغرض | الحقول المهمة |
|---|---|---|
| `organizations` | حساب المضيف (فرد أو مكتب إدارة) | `name`, `vat_number?`, `billing_mode` (`per_task`\|`prepaid`), `payment_token`, `whatsapp_opt_in_at` |
| `properties` | الوحدة المؤجَّرة | `org_id`, `label`, `district`, `unit_type` (`studio`\|`1br`\|`2br`\|`3br`), `checkout_time`, `checkin_time`, `access_mode` (`reception`\|`lockbox`\|`smart_lock`\|`handover`), `access_secret` (مشفّر، يُقرأ عبر RPC فقط), `linen_mode` (`host_stock`\|`partner_laundry`\|`none`), `linen_sets_on_site`, `default_kit_id?`, `primary_partner_id`, `backup_partner_id`, `checklist_overrides` |
| `channel_connections` | رابط iCal لكل منصة لكل وحدة | `property_id`, `source` (`gathern`\|`airbnb`\|`manual`), `ical_url`, `last_synced_at`, `consecutive_failures` |
| `bookings` | حجز مدمج من مصدر أو أكثر | `property_id`, `checkin_date`, `checkout_date`, `status` (`confirmed`\|`cancelled`\|`block_pending`), `sources[]` (`connection_id`, `uid`, `summary_hash`), `missing_syncs` |
| `turnover_tasks` | المهمة | `booking_id?`, `property_id`, `kind` (`turnover`\|`deep`\|`reclean`\|`manual`), `parent_task_id?`, `window_start`, `window_end`, `slack_minutes`, `status`, `partner_id`, `assigned_worker_id`, `kit_id?`, `linen_sets_used`, `price_*` (مثبَّتة لحظة الإنشاء), `pending_upload` |
| `task_events` | سجل إلحاقي لكل ما حدث للمهمة | `task_id`, `type`, `actor_id`, `at`, `meta` (موقع اختياري بموافقة) |
| `task_offers` | عرض المهمة على شريك | `task_id`, `partner_id`, `mode` (`sequential`\|`broadcast`), `expires_at`, `response` |
| `partners` | الشركة (شبكة أو خاصة) | `type` (`network`\|`private`), `org_id?`, `cr_number`, `districts[]`, `score` |
| `partner_slots` | سعة الشريك لكل شريحة زمنية | `partner_id`, `date`, `slot`, `capacity` |
| `workers` | العمّال | `partner_id`, `phone`, `lang`, `display_name`, `photo`, `consent_at` |
| `checklist_templates` / `checklist_results` | قالب التحقق حسب النوع مع تجاوزات الوحدة | `items[]` (`room`, `label`, `photo_required`, `phase` `before`\|`after`) |
| `task_photos` | صور قبل/بعد ومشاكل | `task_id`, `phase` (`before`\|`after`\|`issue`\|`kit`\|`linen`), `room`, `storage_path`, `taken_at`, `uploaded_at` |
| `kits` / `kit_items` / `inventory_ledger` / `kit_deliveries` | الحقائب ومخزونها عند الشركاء | `ledger`: `partner_id`, `kit_id`, `delta`, `reason` (`delivery`\|`task`\|`adjustment`), `task_id?`, `note` |
| `plans` / `subscriptions` / `price_book` | الباقات الشهرية والأسعار حسب النوع والحقيبة والرسوم | `plans`: `unit_type`, `monthly_gross`, `included_turnovers`, `overage_price`, `payg_price`, `deep_price`, `partner_share_pct` · `subscriptions`: `property_id`, `plan_id`, `period`, `turnovers_used`, `paid_at` · `price_book`: أسعار الحقائب، رسم العاجل، نسبة الموسم، سلم الإلغاء، `valid_from` |
| `invoices` / `invoice_lines` / `price_adjustments` / `payments` | فوترة المضيف وتحصيله | `invoice`: `org_id`, `seq` (غير قابل للحذف), `vat_amount`, `qr`, `status` · `adjustment`: `invoice_id`, `reason`, `amount`, `credit_note_seq` · `payment`: `provider_ref`, `status`, `attempts` |
| `partner_payouts` | التحويل الأسبوعي للشريك | `partner_id`, `period`, `tasks_count`, `amount`, `provider_ref`, `paid_at` |
| `notifications` / `whatsapp_inbound` | outbox والرسائل الواردة | `channel`, `to`, `template`, `lang`, `payload`, `status`, `attempts`, `claimed_at` · `inbound`: `from`, `text`, `matched_offer_id?` |
| `audit_log` | كل تعديل يدوي من العمليات | `actor_id`, `table`, `row_id`, `before`, `after`, `reason` |

> `ratings` جدول مساند لم يُرسم بالتفصيل في الوثيقة الأصلية — يُبنى عند M3 حين يُفعَّل
> التقييم بالاستثناء (القصة U6).

## مخطط العلاقات (ER Diagram) — السلسلة الأساسية

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ PROPERTIES : "يملك"
    PROPERTIES ||--o{ CHANNEL_CONNECTIONS : "له"
    CHANNEL_CONNECTIONS ||--o{ BOOKINGS : "يغذّي"
    PROPERTIES ||--o{ BOOKINGS : "لها"
    BOOKINGS ||--o| TURNOVER_TASKS : "يولّد"
    PROPERTIES ||--o{ TURNOVER_TASKS : "تُنشئ (يدوي/deep)"
    TURNOVER_TASKS ||--o{ TASK_OFFERS : "تُعرض عبر"
    PARTNERS ||--o{ TASK_OFFERS : "يستلم"
    PARTNERS ||--o{ WORKERS : "يوظّف"
    TURNOVER_TASKS }o--|| WORKERS : "assigned_worker_id"
    TURNOVER_TASKS }o--|| PARTNERS : "partner_id"
    PROPERTIES }o--|| PARTNERS : "primary_partner_id / backup_partner_id"
    TURNOVER_TASKS ||--o{ TASK_EVENTS : "سجل إلحاقي"
    TURNOVER_TASKS ||--o{ TASK_PHOTOS : "صور"
    TURNOVER_TASKS ||--o{ CHECKLIST_RESULTS : "نتائج"
    TURNOVER_TASKS ||--o{ TASK_KIT_USAGE : "استهلاك حقيبة"
    TASK_KIT_USAGE }o--|| INVENTORY_LEDGER : "يخصم"
    KITS ||--o{ INVENTORY_LEDGER : "دفتر"
    PARTNERS ||--o{ INVENTORY_LEDGER : "مخزونه"
    TURNOVER_TASKS ||--o| INVOICE_LINES : "عند الاعتماد"
    INVOICE_LINES }o--|| INVOICES : "ينتمي إلى"
    INVOICES ||--o{ PAYMENTS : "تحصيل"
    INVOICES ||--o{ PRICE_ADJUSTMENTS : "إشعار دائن"
    PARTNERS ||--o{ PARTNER_PAYOUTS : "تحويل أسبوعي"
    TURNOVER_TASKS }o--o| TURNOVER_TASKS : "parent_task_id (reclean)"

    ORGANIZATIONS {
        uuid id PK
        text name
        text vat_number
        text billing_mode
        text payment_token
    }
    PROPERTIES {
        uuid id PK
        uuid org_id FK
        text unit_type
        time checkout_time
        time checkin_time
        text access_mode
        text linen_mode
        uuid primary_partner_id FK
        uuid backup_partner_id FK
    }
    BOOKINGS {
        uuid id PK
        uuid property_id FK
        date checkin_date
        date checkout_date
        text status
        jsonb sources
    }
    TURNOVER_TASKS {
        uuid id PK
        uuid booking_id FK
        uuid property_id FK
        text kind
        uuid parent_task_id FK
        timestamptz window_start
        timestamptz window_end
        int slack_minutes
        text status
        uuid partner_id FK
        uuid assigned_worker_id FK
        boolean pending_upload
    }
    TASK_EVENTS {
        uuid id PK
        uuid task_id FK
        text type
        uuid actor_id
        timestamptz at
        jsonb meta
    }
    PARTNERS {
        uuid id PK
        text type
        uuid org_id FK
        text cr_number
        text_array districts
        numeric score
    }
    WORKERS {
        uuid id PK
        uuid partner_id FK
        text phone
        text lang
        timestamptz consent_at
    }
```

للمخطط الكامل بكل الجداول المساندة (`checklist_templates`، `kit_deliveries`، `whatsapp_inbound`،
`audit_log`، إلخ) راجع مخطط Drizzle الفعلي في `packages/db/src/schema/`.

---
انظر أيضاً: [`00-overview.md`](./00-overview.md)،
[`02-task-lifecycle.md`](./02-task-lifecycle.md)،
[`04-security-and-compliance.md`](./04-security-and-compliance.md) لمصفوفة الصلاحيات على هذه
الجداول.
