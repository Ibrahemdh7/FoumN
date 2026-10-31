# design — 0017 الفوترة والبطاقات والفواتير

هنا تعيش آلية التنفيذ: أسماء الجداول والدوال والأعمدة والخوارزميات — وكلها ممنوعة في
`spec.md` بحكم صيغة OpenSpec. المواصفات تصف **ماذا يُلاحَظ**؛ هذا الملف يصف **كيف**.
**تخطيط فقط:** كل SQL/TypeScript هنا مسوّدة اتجاه لا كود جاهز، ويُكتب الاختبار الفاشل قبله
(`tasks.md`).

**المرجع الملزم للقرارات والملكية:** `docs/product/05-mvp-change-review.md` (D-1…D-17 وجدول §2).
لا يُكرَّر نصّه هنا — يُحال بالرقم. ما يخصّ 0017: D-1 (الأسعار الحيّة هي العقد) · D-2 (أساس
نصيب الشريك وتركيب المكوّنات) · D-3 (سلّم الإلغاء ملكنا، نصيب الشريك 85%) · D-5 (لا باقات في
الـMVP) · D-6 (بوابة الدفع في `fn_dispatch_begin`) · D-16 (إغلاق إعفاء `ops`) · D-17 (عربية
المواصفات).

## 0. الخريطة في صفحة

```
verified ──trigger──► سطر فاتورة (مسوّدة الأسبوع) + سجل payments (pending)  ← نفس المعاملة
                               │
        عامل الخصم (cron كل دقيقة، SKIP LOCKED) ──► PaymentProvider.charge(مفتاح تكرار)
                               │            ▲
           نجاح ──► succeeded   │            └── webhook موقّع (يُسجَّل قبل التطبيق، مرة واحدة)
           فشل 1 ──► +24س   فشل 2 ──► +72س (من المحاولة الأولى)   فشل 3 ──► failed + billing_block
                               │
الاثنين 05:00 الرياض: fn_issue_weekly_invoices ──► رقم بلا فجوات + QR + لقطة مستند ──► PDF → Storage
اعتراض بخصم جزئي ──► price_adjustments ──► إشعار دائن مُرقَّم بعد الفاتورة ──► استرجاع بنفس الوسيلة
```

**القرار الحاكم:** كل كتابة مالية = دالة قاعدة بيانات `SECURITY DEFINER` تتحقق من الحالة
السابقة، لا `UPDATE` من العميل (ثابت 6). كل **نداء خارجي** (المزوّد، التخزين) خارج المعاملة
في عامل تطبيق، ونتيجته تعود بدالة تسجيل idempotent. لا HTTP داخل معاملة قاعدة بيانات أبداً.

## 1. الافتراضات الصريحة والأسئلة المفتوحة

### 1.1 افتراضان من قرارات الأسبوع صفر (قابلان للاستبدال)

| القرار | الافتراض | حارس الاستبدال |
|---|---|---|
| **Q2 — بائع رئيسي** | FoumN بائع رئيسي: فاتورة واحدة للمضيف باسمها. التوصية في ADR 0005. | هوية البائع صفّ إعداد `billing_seller_profile` (اسم قانوني، رقم ضريبي، عنوان، سجل تجاري) لا ثوابت. الإصدار **يفشل بصوت** إن غاب الاسم أو الرقم (متطلب «لا إصدار بلا هوية بائع»). لو صار «وكيل» فالتغيير بنيوي (فاتورتان، تسلسلان) ⇒ تغيير OpenSpec جديد لا إعداد. |
| **Q3 — مزوّد الدفع** | واجهة `PaymentProvider` واحدة + `FakePaymentProvider` حتمي. لا محوّل حقيقي هنا. | لا شيء خارج `apps/web/src/lib/payments/<provider>.ts` يعرف اسم المزوّد. اختيار المزوّد = ملف محوّل + بيئة + اختبارات عقد، وهو التغيير الصغير اللاحق. مقارنة المرشحين في §4. |

### 1.2 افتراضات أخرى وحالتها بعد المراجعة الشاملة

| # | الافتراض | الحالة |
|---|---|---|
| A1 | **أرقام التسعير:** استوديو/1br/2br/3br = 7,000/8,000/9,000/11,000؛ استعجال 3,000 عند `slack < 180`؛ حقيبة 2,500 من `kits`. | **حُسم D-1:** الصفوف الحيّة هي العقد (نصّ 0003)؛ `02-pricing.md` تقدير ما-قبل-W0؛ تُراجَع مرة واحدة بعد المقابلات بصفوف لا كود. |
| A2 | **رسم الانتظار** 1,500 هللة مرة واحدة، سطر مستقل. | **مؤقت (D-2):** الرقم مؤقت؛ نصيب الشريك منه 85% (يحسبه 0018). |
| A3 | **ضمان عدم الحضور:** الرصيد تعويض **إضافي** بقيمة المهمة كاملة مع عدم الخصم (حرفية `apps/landing/src/content/ar.ts`). التكلفة العليا: سعر مهمة واحدة لكل عدم حضور. | **حُسم** بقرار المنسّق. |
| A4 | **المحاولات 24/72 ساعة تُقاس من المحاولة الأولى** (t₀، t₀+24س، t₀+72س) لا من سابقتها. | افتراض بلا قرار — عمود `next_attempt_at` من دالة واحدة. |
| A5 | **الخصم لكل مهمة عند `verified`** والفاتورة الأسبوعية **كشف** يجمع الخصومات (ضد تلميح ADR 0005 و`02-pricing.md` بالخصم الأسبوعي). | **حُسم** بقرار المنسّق. |
| A6 | **دفعة الرصيد المقدَّمة وديعة** لا توريداً: لا مستند ضريبي عند الشحن، ويصدر عند الاستهلاك. قد يقع وقت التوريد الضريبي عند الاستلام. | **مفتوح — سؤال المحاسب** يبقى؛ الافتراض «وديعة» قائم. أعلى مخاطرة قانونية هنا. |
| A7 | **مستند قياسي لمن عنده رقم ضريبي** (`organizations.vat_number`): اسمه ورقمه كمشتري و`documentType = standard`، ومن بلا رقم `simplified`. الـQR في الحالتين. | افتراض — المحاسب. |
| A8 | **طابع QR الزمني** UTC بصيغة `YYYY-MM-DDTHH:MM:SSZ`، ويُعرض في الـPDF بتوقيت الرياض. | افتراض — المحاسب. |
| A9 | **الرفض الصلب والمؤقت بالسلّم نفسه** 24/72؛ smart dunning خارج النطاق. | **حُسم** بقرار المنسّق. |
| A10 | **لا باقات في الـMVP:** مسارات `plan_*` القائمة من 0003 تبقى بلا واجهة بيع ولا تحصيل باقة؛ مهمة بسعر 0 تُلغى متأخرة برسم `min(2500, price_total)` = 0. | **حُسم D-5.** |
| A11 | **الأسبوع** اثنين–أحد بتوقيت الرياض؛ الإصدار الاثنين 05:00 = `0 2 * * 1` UTC (السعودية بلا توقيت صيفي). | قيمة موحَّدة (05 §2.4). |
| A12 | **FoumN تتحمل خطر التحصيل (D-6):** الشريك يُدفع عن عمله المعتمد حتى لو فشل خصم المضيف، وتجاوز بوابة وسيلة الدفع إقرار مسجَّل من ops. | **حُسم D-6.** |

### 1.3 تناقضات وجدتُها في الوثائق (تُصحَّح في هذا التغيير أو تُسجَّل)

- **الأرقام:** A1 أعلاه. `packages/core/src/pricing/price-book.ts` (4,900) يخالف القاعدة (7,000)
  ⇒ يُحوَّل لمعاملات (§12).
- **ADR 0005 البديل رقم 3** يقول إن التجميع الأسبوعي للفواتير «حُذف من الـMVP (C16)»، بينما
  العقد الأساسي و M4 ونص المهمة كلها تُلزم فاتورة أسبوعية. **الوثيقة هي المنجرفة**؛ تحديث
  ADR 0005 مهمة صغيرة (خارج ملفاتي — أُبلغ بها).
- **سلّم الإلغاء:** JSON القاعدة (`0/50/100%` عند 24/6/0) ≠ `02-pricing.md` ≠ الصفحة
  التسويقية. السلّم المعتمد هنا هو الأخيران (§11).

## 2. ما قِسناه في الكود القائم (أساس القرارات)

| الموضع | الواقع | القرار المبني عليه |
|---|---|---|
| `010_rls_policies.sql:965–997` + منح `011` | `invoices_ops_all` و`invoice_lines_ops_all` و`price_adjustments_ops_all` و`payments_ops_all` كلها `FOR ALL`؛ دور التطبيق يملك `select, insert, update, delete` على كل الجداول (`011:157`) | ops **تستطيع حذف فاتورة صادرة بـDELETE مباشر الآن**. الحراسة مشغّل + سحب منح + سياسات قراءة (§8.4). |
| `040:612–672` `fn_rederive_invoice_totals` | تطرح `price_adjustments` من إجمالي المسوّدة | تناقض مع «الأصل لا يتغيّر». يُحصر الإجمالي في مجموع **البنود** (§8.3). |
| `invoices.seq serial` | يُستهلك عند إدراج المسوّدة؛ إدراج متعارض `ON CONFLICT` يحرق رقماً أيضاً (موثّق في تعليق `fn_get_or_create_weekly_invoice` داخل 040) | رقم الفاتورة يُخصَّص **عند الإصدار** من عدّاد بلا فجوات (§8.1). |
| `fn_bill_invoice` | `qr = 'zatca-p1:' || id`؛ تُصدر المسوّدة وتُنقل مهامها إلى `billed` بلا ضريبة ولا رقم ولا لقطة | تُعاد كتابتها (§8.2). |
| `payments` | `provider_ref unique`، `status`، `attempts`، `last_error`؛ لا `task_id` ولا موعد محاولة ولا نوع | تُمدَّد (§5). لا يوجد ما يربط خصماً بمهمة. |
| `organizations.payment_token` | عمود واحد نصّي | يُستبدل بجدول `payment_methods` (حالات 3DS، تعدد، استبدال)؛ العمود يُحذف بعد التحقق أنه فارغ (§5.1). |
| `route.ts` الـwebhook | توقيع HMAC ثم `Set` بالذاكرة؛ لا كتابة | جدول `payment_webhook_events` (§7.4). |
| `fn_cancel_task` | لا تحسب رسماً؛ علم `late` في ميتا الحدث فقط | الرسم يُحسب ويُكتب ويُخصم (§11). |
| `invoice_lines_task_uq` | فريد على `task_id` وحده | يمنع بنداً ثانياً لنفس المهمة (انتظار/إلغاء) ⇒ يصير `(task_id, line_kind)` (§5.5). |
| `core/pricing/quote.ts` | `urgent`، `season`، `linen` موجودة هنا، **غائبة عن `fn_price_turnover_task`** (التي تقول `TODO(M2)` للموسم) | النسخة الحيّة لا تُسعِّر موسماً ولا ملاءات. |
| `apps/web/.../invoices/page.tsx` | يقرأ `dev-data.ts`؛ `invoice.seq` يُعرض كرقم | الشاشة تُعاد على بيانات حقيقية (§14). |

## 3. واجهة المزوّد `PaymentProvider`

مكانها `packages/core/src/payments/` (منفذ + أنواع + محوّل وهمي: بلا شبكة ولا بيئة)،
والمحوّلات الحقيقية في `apps/web/src/lib/payments/<provider>.ts` (تستعمل `fetch` و`env`، ولا
SDK — القاعدة العامة في الخريطة: «يُفضَّل `fetch`»).

```ts
// packages/core/src/payments/provider.ts  — مسوّدة اتجاه
export type Halalas = number; // integer، دائماً؛ التحويل لصيغة المزوّد داخل المحوّل وحده

export interface PaymentProvider {
  readonly id: "fake" | "tap" | "hyperpay" | "moyasar";

  /** حفظ بطاقة: جلسة بحقول المزوّد المستضافة؛ لا PAN يمرّ بخادمنا (SAQ A). */
  createCardSetup(i: { orgId: string; setupRef: string; returnUrl: string }): Promise<CardSetupSession>;

  /** خصم بالرمز المحفوظ. idempotencyKey = مفتاح المحاولة؛ merchantReference = مفتاح الدفعة. */
  charge(i: {
    amountHalalas: Halalas; currency: "SAR"; paymentMethodToken: string;
    merchantReference: string; idempotencyKey: string; description: string;
    offSession: boolean; // false = شحن رصيد/إعداد بحضور المضيف (قد يلزم تحدي 3DS)
  }): Promise<ChargeResult>;

  /** قراءة خصم بمرجع التاجر: لحسم «نتيجة مجهولة» (مهلة) قبل أي إعادة. */
  getCharge(merchantReference: string): Promise<ChargeResult | null>;

  refund(i: { chargeRef: string; amountHalalas: Halalas; idempotencyKey: string }): Promise<RefundResult>;

  /** يتحقق من التوقيع (يرمي InvalidSignatureError) ويُطبِّع الرسالة لنوع واحد مستقل عن المزوّد. */
  parseWebhook(i: { rawBody: string; headers: Headers }): ProviderEvent;
}

export type ChargeResult =
  | { kind: "succeeded"; providerChargeId: string }
  | { kind: "declined"; code: DeclineCode }                                  // رفض نهائي لهذه المحاولة
  | { kind: "requires_action"; actionUrl: string }                          // تحدي 3DS على خصم دون حضور = فشل محاولة
  | { kind: "unknown"; reason: "timeout" | "network" | "5xx" }              // لا يُعاد قبل getCharge
  ;
export type ProviderEvent =
  | { type: "charge.succeeded" | "charge.failed" | "charge.refunded"; eventId: string; merchantReference: string; code?: DeclineCode }
  | { type: "card.setup.succeeded"; eventId: string; setupRef: string; token: string; brand: string; last4: string; expMonth: number; expYear: number }
  | { type: "card.setup.failed"; eventId: string; setupRef: string; reason: string }
  | { type: "unknown"; eventId: string; rawType: string };
```

- `DeclineCode`: مجموعة صغيرة طبّعها المحوّل (`insufficient_funds`، `do_not_honor`،
  `expired_card`، `stolen_or_lost`، `invalid_card`، `3ds_failed`، `no_payment_method`،
  `other`). **لا نص المزوّد الخام** في `payments.last_error` (قد يحمل بيانات بطاقة جزئية).
- **المحوّل الوهمي** `FakePaymentProvider`: حتمي، ساعة تُحقَن، يخزّن الخصومات بمرجع التاجر.
  سيناريوهات تُختار برمز البطاقة: `tok_ok`، `tok_decline_insufficient`، `tok_decline_stolen`،
  `tok_requires_3ds`، `tok_timeout_then_ok` (يسجّل الخصم ثم يرمي مهلة — يحاكي «نتيجة مجهولة»
  فعلاً)، `tok_always_unknown`. وللـwebhook: `deliver(event, { times, reorder, tamperSignature })`.
  هذه **كتالوج الفشل** (القاعدة 8 في وصف الدور) الذي يقابل بطاقات الاختبار المنشورة عند
  كتابة المحوّل الحقيقي.
- **مفاتيح التكرار** تُشتق من العملية التجارية لا من uuid لكل نداء، في دالة نقية واحدة
  `paymentKeys` في `core/payments/keys.ts` (حارسها اختبار وحدة + اختبار أن أي مفتاح لا يحوي
  `Date.now()` ولا عشوائية):

| العملية | مرجع الدفعة (`payments.provider_ref`) | مفتاح المحاولة |
|---|---|---|
| خصم مهمة | `task:<task_id>` | `task:<task_id>:c<cycle>:a<n>` |
| رسم إلغاء | `cancel:<task_id>` | `cancel:<task_id>:c<cycle>:a<n>` |
| شحن رصيد | `topup:<org_id>:<intent_id>` | = المرجع (محاولة واحدة، المضيف يعيد بنفسه) |
| استرجاع | `refund:<adjustment_id>` | `refund:<adjustment_id>:a<n>` |
| حفظ بطاقة | `setup:<payment_method_id>` | = المرجع |

  **قاعدة الإعادة:** رقم المحاولة `n` يُحجز بصفّ في `payment_attempts` **قبل** النداء. انهيار
  العامل بعد النداء وقبل التسجيل ⇒ المحاولة نفسها (`started`) تُحسم بـ`getCharge(مرجع)` أولاً؛ لا
  تُنشأ `n+1` إلا بعد فشل **نهائي** مسجَّل. هذا ما يمنع الخصم المزدوج لا القفل وحده.

## 4. مقارنة المزودين المرشحين (للقرار Q3)

> ⚠️ **لم أتحقق من هذه الخلايا من وثائق المزودين** (القاعدة 12: قيود الطرف الثالث فرضية
> لا حقيقة). المعلَّم «ADR» مصدره `docs/decisions/0006` المكتوب أسبوع صفر؛ المعلَّم «؟» لم
> يثبت. تُراجَع كلها بحساب تجريبي قبل كتابة المحوّل.

| المعيار | Tap Marketplace | HyperPay (HyperSplit) | Moyasar |
|---|---|---|---|
| تقسيم وتحويل مرخّصان (يحتاجه 0018 وADR 0006) | نعم — ADR | نعم — ADR | **لا** — تحصيل فقط (ADR)؛ التحويل الأسبوعي بنكي يدوي في التجربة |
| بطاقة محفوظة + خصم دون حضور (MIT) | ؟ | ؟ | ؟ |
| 3DS عند الحفظ (حقول مستضافة، SAQ A) | ؟ | ؟ | ؟ |
| مفتاح تكرار على الخصم | ؟ (نخطّط على مرجع التاجر الفريد وقراءة `getCharge`) | ؟ | ؟ |
| توقيع webhook | ؟ (HMAC موجود عندنا في `verify-signature.ts`) | ؟ | ؟ |
| مدى (mada) | ؟ | ؟ | ؟ |
| استرجاع جزئي | ؟ | ؟ | ؟ |
| أثر على 0018 | محوّل واحد للتحصيل والتقسيم | محوّل واحد | محوّل تحصيل + إجراء يدوي أسبوعي (عبء تشغيلي) |

**التوصية:** إن أُكِّدت الأسئلة أعلاه، **Tap Marketplace أولاً** لأنه الوحيد من الثلاثة الذي
يُغني عن محوّلين ومسار يدوي (التحصيل والتقسيم واجهة واحدة)، و**Moyasar بديل التجربة** إن تأخر
الترخيص. التوصية **لا تغيّر شيئاً في هذا التغيير**: الواجهة نفسها. الفحص الأول بعد القرار:
محاولة `charge` مرتين بالمفتاح نفسه على حساب الاختبار — إن لم يضمن المزوّد التكرار فالاعتماد على
`getCharge(merchantReference)` قبل كل إعادة (مصمَّم أصلاً).

الواجهة تحتوي **ما يخص التحصيل فقط**؛ `transfer`/`split` يضيفهما 0018 على المنفذ نفسه دون
كسر المحوّلات (إضافة طريقة).

## 5. نموذج البيانات

كل جدول جديد/معدَّل: ملف Drizzle في `packages/db/src/schema/` **و**SQL خام في
`packages/db/sql/` بالاسم والأعمدة والشرط نفسه (حارسه §13). ملف جديد
`045_payments_and_prepaid.sql`، وبقية التعديلات في `030`/`040` الموجودين (idempotent كلها —
تُعاد على قاعدة تحمل بيانات).

### 5.1 طرق الدفع

```sql
create type payment_method_status as enum ('pending_3ds','active','failed','replaced','removed');
create table payment_methods (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete restrict,
  provider text not null,
  setup_ref text not null unique,             -- 'setup:<id>' مفتاح التكرار
  provider_token text,                         -- مبهم؛ لا PAN؛ لا يُقرأ من العميل (عرض آمن)
  brand text, last4 char(4), exp_month smallint, exp_year smallint,
  status payment_method_status not null default 'pending_3ds',
  threeds_verified_at timestamptz, failure_reason text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index payment_methods_one_active_uq on payment_methods (org_id) where status = 'active';
```

- المضيف يقرأ **`host_payment_methods`** (عرض `security_invoker` بلا `provider_token`
  ولا `setup_ref`)، لا الجدول. سحب `select` على الأعمدة الحساسة من دور التطبيق كما فُعل في
  `011` لأعمدة السعر.
- `organizations.payment_token` يُحذف بعد فحص أنه `null` في كل الصفوف على النسخة الحيّة
  (**اسأل أولاً** — هجرة هدّامة). حتى الحذف: ممنوع كتابته (اختبار).
- التفعيل في دالة واحدة `fn_activate_payment_method(id, token, brand, last4, exp...)` تعطّل
  السابقة (`replaced`) وتفعّل الجديدة في معاملة واحدة؛ الفهرس الجزئي هو الحاجز لا الدالة.

### 5.2 الدفعات والمحاولات والرصيد

```sql
create type payment_kind   as enum ('task_charge','cancellation_fee','topup');
create type payment_source as enum ('card','prepaid_balance','manual');
alter table payments
  add column kind payment_kind not null default 'task_charge',
  add column task_id uuid references turnover_tasks(id) on delete restrict,
  add column source payment_source not null default 'card',
  add column payment_method_id uuid references payment_methods(id),
  add column first_attempt_at timestamptz, add column next_attempt_at timestamptz,
  add column locked_until timestamptz, add column settled_at timestamptz;
create unique index payments_task_kind_uq on payments (task_id, kind) where task_id is not null;

create table payment_attempts (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments(id) on delete restrict,
  cycle smallint not null default 1,                     -- دورة جديدة عند بطاقة جديدة بعد الحظر (§7.3)
  attempt_no smallint not null check (attempt_no between 1 and 3),
  idempotency_key text not null unique,
  outcome text not null default 'started' check (outcome in ('started','succeeded','declined','requires_action','unknown')),
  decline_code text, started_at timestamptz not null default now(), finished_at timestamptz,
  unique (payment_id, cycle, attempt_no)
);

create table prepaid_ledger (   -- append-only: لا UPDATE ولا DELETE (مشغّل)
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete restrict,
  delta_halalas integer not null check (delta_halalas <> 0),
  reason text not null check (reason in ('topup','task_charge','cancellation_fee','refund','no_show_credit','manual_adjustment')),
  payment_id uuid references payments(id), task_id uuid references turnover_tasks(id),
  adjustment_id uuid references price_adjustments(id), note text,
  created_at timestamptz not null default now()
);
```

- **الرصيد مشتقّ** `fn_prepaid_balance(org)` = `sum(delta)` — لا عمود رصيد مخزَّن (نسخة
  ثانية تنحرف). الصرف في `fn_spend_prepaid(org, amount, ref...)`: `select … from organizations
  where id = $1 for update` (قفل المؤسسة يسلسل المنفقين) ثم يتحقق `balance >= amount` ثم يُدرج
  `-amount` — فلا يهبط الرصيد تحت الصفر ولا يُقسَّم خصم.
- **آلة حالات `payments`:**

```
pending(attempts=0) ──claim──► processing ──نجاح──► succeeded ──استرجاع كامل──► refunded
                                   │ فشل نهائي والمحاولات<3 ──► pending (next_attempt_at = t₀+24س ثم t₀+72س)
                                   │ فشل نهائي والمحاولات=3 ──► failed (نهائي) + فتح billing_block
                                   └ نتيجة مجهولة/انتهاء الإيجار ──► getCharge(مرجع) ثم أحد ما سبق
```

  المحاولات تنطبق على `task_charge` و`cancellation_fee` فقط؛ `topup` محاولة واحدة (المضيف
  حاضر ويعيد بنفسه). مصدر `prepaid_balance` يعبر `pending → succeeded` في معاملة الإنشاء نفسها.
- **قيد:** `failed` لا تعود `pending` إلا عبر `fn_retry_owed_payments(org)` (بطاقة جديدة، §7.3)
  التي تفتح **دورة** جديدة (`cycle + 1`) بمحاولة فورية واحدة؛ السقف 3 محاولات يسري **داخل كل دورة**
  (قيد `attempt_no between 1 and 3` + `unique (payment_id, cycle, attempt_no)`).

### 5.3 الحظر والاسترجاع

```sql
create table billing_blocks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete restrict,
  opened_at timestamptz not null default now(), opened_by_payment_id uuid references payments(id),
  lifted_at timestamptz, lift_kind text check (lift_kind in ('card','topup','ops_manual')), lift_note text
);
create unique index billing_blocks_one_open_uq on billing_blocks (org_id) where lifted_at is null;
create table billing_block_skips (   -- حجوزات وصلت أثناء الحظر فلم تُنشأ لها مهمة
  block_id uuid references billing_blocks(id), booking_id uuid not null references bookings(id),
  skipped_at timestamptz not null default now(), primary key (block_id, booking_id));
create table payment_gate_waivers (   -- إقرار ops بتجاوز بوابة وسيلة الدفع (D-6)؛ append-only
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null unique references turnover_tasks(id) on delete restrict,
  reason text not null check (length(trim(reason)) > 0),
  created_by text not null, created_at timestamptz not null default now());
create table payment_refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments(id), adjustment_id uuid references price_adjustments(id),
  amount_halalas integer not null check (amount_halalas > 0),
  provider_ref text not null unique,           -- 'refund:<adjustment_id>'
  status payment_status not null default 'pending', attempts integer not null default 0, last_error text,
  created_at timestamptz not null default now());
```

### 5.4 ما بعد الإنشاء من الرسوم، والموسم، وهوية البائع

```sql
create table task_cancellation_charges (   -- append-only؛ رسم الإلغاء فقط (الانتظار عمود على المهمة، انظر أدناه)
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null unique references turnover_tasks(id) on delete restrict,
  amount_halalas integer not null check (amount_halalas > 0),
  hours_before numeric not null, was_en_route boolean not null,
  created_at timestamptz not null default now());
create table price_seasons (id uuid primary key default gen_random_uuid(),
  label text not null, starts_on date not null, ends_on date not null,
  created_by text not null, created_at timestamptz not null default now(), check (ends_on >= starts_on));
create table billing_seller_profile (    -- صفّ واحد فعّال: آخر valid_from
  id uuid primary key default gen_random_uuid(), valid_from timestamptz not null default now(),
  legal_name text not null, vat_number text not null check (vat_number ~ '^3[0-9]{13}3$'),
  cr_number text, address text, created_by text not null);
alter table price_book
  add column if not exists linen_wash_price_halalas integer check (linen_wash_price_halalas is null or linen_wash_price_halalas > 0),
  add column if not exists waiting_fee_halalas integer check (waiting_fee_halalas is null or waiting_fee_halalas > 0),
  add column if not exists no_show_after_minutes integer not null default 120;
alter table turnover_tasks
  add column if not exists price_season_halalas  integer not null default 0 check (price_season_halalas  >= 0),
  add column if not exists price_linen_halalas   integer not null default 0 check (price_linen_halalas   >= 0),
  add column if not exists price_waiting_halalas integer not null default 0 check (price_waiting_halalas >= 0);
-- ثابت الجمع المعتمد (05 D-2): price_total = base + kit + urgent + season + linen + waiting
-- أساس نصيب الشريك (0018): base + urgent + season — الحقيبة مستثناة، والملاءات والانتظار سطران مستقلان.
```

- شكل `price_book.cancellation_ladder` (jsonb) يتغيّر من مصفوفة نسب إلى كائن مضبوط
  بدالة تحقق في قيد `check`:
  `{"freeBeforeHours":24,"midFeeHalalas":2500,"fullWithinHours":2,"fullAfterEnRoute":true}`.
  ترحيل القيم القائمة (`0/50/100%`) إلى هذا الكائن في `030` (idempotent: يتخطى ما صار كائناً).
- نمط `vat_number`: 15 رقماً يبدأ وينتهي بـ3 (شكل الرقم الضريبي السعودي). **تحقق شكلي فقط**، لا
  يثبت صحة التسجيل.
- `price_waiting_halalas` يكتبه **كاتب واحد** (`fn_ensure_task_invoice_line` §7.1) مرة واحدة عند الاعتماد؛
  لا نسخة ثانية للانتظار في جدول رسوم (حذفتُ `task_cancellation_charges` لهذا السبب: رسمان لحقيقة واحدة).
- الأعمدة الجديدة على `turnover_tasks` تدخل **حارس الأعمدة** `011` (لا يكتبها العميل) و`fn_task_host_prices`
  و`fn_task_partner_share_halalas`: إغفالها يجعل الشريك يرى نصيباً من مبلغ ناقص (0018 يملك الحساب،
  هذا التغيير يمرّر القيمتين).

### 5.5 الفواتير

```sql
alter table invoices
  add column invoice_number bigint,
  add column document jsonb,                        -- لقطة المستند ثابتة عند الإصدار
  add column document_path text, add column document_sha256 text, add column document_rendered_at timestamptz;
create unique index invoices_number_uq on invoices (invoice_number) where invoice_number is not null;
alter table invoices add constraint invoices_number_iff_issued check (
  (status in ('draft','void') and invoice_number is null) or (status not in ('draft','void') and invoice_number is not null));

alter table invoice_lines add column line_kind text not null default 'task' check (line_kind in ('task','waiting_fee','cancellation_fee'));
drop index if exists invoice_lines_task_uq;
create unique index invoice_lines_task_kind_uq on invoice_lines (task_id, line_kind);  -- نصّ 0003: مهمة واحدة = بند 'task' واحد

alter table price_adjustments
  add column credit_note_number bigint, add column issued_at timestamptz,
  add column document jsonb, add column document_path text, add column document_sha256 text,
  drop column credit_note_seq;                      -- اسأل أولاً: هجرة هدّامة (النسخة الحيّة بذر فقط)
create unique index price_adjustments_number_uq on price_adjustments (credit_note_number) where credit_note_number is not null;
create table invoice_counters (series text primary key check (series in ('invoice','credit_note')), last_value bigint not null default 0);
insert into invoice_counters values ('invoice',0),('credit_note',0) on conflict do nothing;
```

- `invoices.seq` (serial) **يبقى** معرّفاً داخلياً للترتيب (وللفاتورة المسوّدة)، ولا يُعرض ولا
  يدخل QR. تعليق في `billing.ts` يقول ذلك صراحة — القاعدة 21: لا يبقى عمودان يُظَنّ كلٌّ منهما «رقم الفاتورة».
- ترحيل الفواتير المُصدَرة قبل التغيير (بذر فقط اليوم): `invoice_number = row_number() over (order by seq)`
  وضبط العدّاد بعدها.

## 6. حالات الفاتورة المشتقّة

حالة `issued/partially_paid/paid/overdue` **مخزَّنة** (العمود قائم) لكنها **مشتقّة** من الدفعات
بدالة وحيدة `fn_refresh_invoice_settlement(invoice_id, p_now)` لا يكتبها غيرها (حارسان:
مشغّل يمنع تغيير `status` خارجها، وpgTAP يعيد الاشتقاق من الصفر ويقارن):

```
المستحق  = مجموع البنود − مجموع الإشعارات الدائنة المُصدَرة
المُحصَّل = مجموع دفعات task/cancellation المنجحة (بطاقة أو رصيد) لمهام بنود الفاتورة − مجموع الاسترجاعات
issued  : المُحصَّل = 0 ولم يحن due_at          partially_paid: 0 < المُحصَّل < المستحق
paid    : المُحصَّل ≥ المستحق                   overdue: غير مسدّد وبعد due_at (= issued_at + 7 أيام)
```

لا ربط مباشر `payments.invoice_id` للقراءة (يبقى العمود nullable للتوافق): الربط عبر
`payments.task_id = invoice_lines.task_id` — مصدر واحد.

## 7. مسار الخصم

### 7.1 الإنشاء (داخل `fn_ensure_task_invoice_line`)

0007 استخرجت من مشغّل الاعتماد الدالة `fn_ensure_task_invoice_line(task)` (يناديها
`fn_task_verified_invoice_line` وإعادة التسعير `fn_reprice_unpriced_task`، وتضع البند عبر
`fn_get_or_create_weekly_invoice`). **إنشاء `payments` يعيش داخلها** لا في المشغّل: فيمرّ بها كل طريق
يفوتر (اعتماد عادي، إعادة تسعير مهمة `unpriced` معتمَدة) وبالتالي لا يوجد مسار يُنشئ بنداً بلا دفعة ولا العكس.
ترتيب التطبيق في ملف `040`: 0007 ← 0011 ← **0017** ← 0018. الخطوات بعد 0017:

1. `price_basis = 'unpriced'` ⇒ لا بند ولا دفعة (سلوك 0007 كما هو، والتنبيه عنده).
2. `fn_task_price_components(task)` — **0007 مالكها** (D-2). يضيف 0017 إليها أعمدة `season` و`linen`
   و`waiting` بـ`drop function if exists <القديمة>` ثم `create` (تغيير أعمدة الإرجاع) ويحدّث سطر المنح في مكانه،
   ثم يضيف 0018 أعمدته. الحقيبة المحصَّلة = `fn_task_kit_charged_halalas(task)` (**0018**: `price_kit` أو 0 حسب
   التسليم الفعلي المؤكَّد في 0011) لا العمود المثبَّت.
3. رسم الانتظار: `fn_task_wait_minutes(task_id)` (نقطة العزل الوحيدة عن أحداث 0011:
   `guest_present` ثم `guest_left_after_wait` أو `started` — D-14)، فإن كان `> 30` كُتب
   `price_waiting_halalas` مرة واحدة (`… where price_waiting_halalas = 0`) بـ`fn_grant_row_write` ملاصق، ثم يُعاد
   `price_total` بالصيغة الوحيدة في (2).
4. **المبلغ المحصَّل** = مجموع المكوّنات (base + kit-المحصَّل + urgent + season + linen + waiting). البنود:
   `task` بالمجموع ناقص الانتظار، و`waiting_fee` إن وُجد — `on conflict (task_id, line_kind) do nothing`.
5. الدفعة: إن كان `billing_mode = 'prepaid'` أو للمؤسسة رصيد يغطي المبلغ ⇒ `fn_spend_prepaid` ثم
   `payments(source='prepaid_balance', status='succeeded')`؛ وإلا `payments(source='card', status='pending',
   next_attempt_at = now(), provider_ref='task:<id>')` بـ`on conflict (provider_ref) do nothing`. **السجلّ يسبق
   أي نداء للمزوّد.**
6. رسالة `task_verified` القائمة تبقى. إعادة الاعتماد بعد النزاع: الحارس `not exists (select … invoice_lines …)`
   يتخطى كل ما سبق؛ مفاتيح فريدة كطبقة ثانية: `invoice_lines_task_kind_uq` و`payments.provider_ref` و`payments_task_kind_uq`.

**قفل السعر بعد التحصيل (R13).** `fn_assert_price_mutable(task_id)` ترمي (errcode `22023`، رسالة تقول إن
المبلغ حُصِّل وإن التصحيح بإشعار دائن) إن وُجدت دفعة `task_charge` لهذه المهمة بحالة `succeeded` أو `processing`
أو عليها محاولة. تُستدعى من **كل كاتب لأعمدة السعر**: `fn_reprice_unpriced_task` و`reprice` المحرك (0007)
و`fn_ops_set_task_price` (0014). **الاختيار: رفض لا تسوية** — رفع بعد تحصيل يحتاج خصماً جديداً بلا موافقة المضيف،
والخفض له مسار موجود (الإشعار الدائن)؛ فالرفض هو الوحيد الذي لا يخلق مسار مال ثانياً. قبل أي محاولة تُحدَّث مبلغ
الدفعة `pending` (attempts = 0) في معاملة تغيير السعر نفسها. pgTAP: رفع وخفض بعد نجاح ⇒ مرفوضان؛ تغيير قبل
التحصيل ⇒ يُحصَّل الجديد.

### 7.2 عامل الخصم

`/api/cron/charges` كل دقيقة (نمط `fn_cron_call` القائم + `CRON_SECRET`، وثيقة
`cron-guard.ts`). خوارزمية:

1. `fn_claim_due_payments(p_limit, p_now)` — `select … where status='pending' and next_attempt_at <= p_now
   for update skip locked` ⇒ `processing` + `locked_until = p_now + 2 min` + إدراج صفّ
   `payment_attempts(started)` برقم المحاولة التالي. تعيد (id، مبلغ، رمز الطريقة الفعّالة،
   مفتاح المحاولة).
2. **المطالبات منتهية الإيجار** (`processing` و`locked_until < now`): `getCharge(provider_ref)` فإن وُجد
   خصم ناجح سُجِّل، وإلا أُعيدت **المحاولة نفسها** بمفتاحها.
3. النداء `provider.charge(...)`، ثم `fn_record_charge_result(payment_id, attempt_no, outcome, code, providerChargeId)`.
4. المهلة/الشبكة ⇒ `unknown` ⇒ تبقى `processing` وتُحسم بالخطوة 2 في الدورة التالية، **ولا تُحسب فشلاً**.
5. لا رمز طريقة فعّالة ⇒ فشل بـ`no_payment_method` (يحتسب محاولة؛ السلّم نفسه).

`fn_record_charge_result` idempotent على `(payment_id, attempt_no)` وأحادية الاتجاه (نجاح
نهائي لا يُعكس برسالة فشل متأخرة): ينفّذ آلة الحالات في §5.2 ويحسب `next_attempt_at`
بدالة واحدة `fn_next_attempt_at(first_attempt_at, attempts_done)` ⇒ `+24س` بعد الأولى،
`+72س` بعد الثانية (من `first_attempt_at`، افتراض A4)، `null` بعد الثالثة.
كل الدوال تستقبل `p_now` (القاعدة 23: ساعة تُمرَّر، لا `now()` مخفي، لتُختبر بقفز الزمن).

### 7.3 الحظر والرفع، وبوابة العرض الأول

- الفشل الثالث ⇒ `fn_open_billing_block(org, payment_id)` (الفهرس الجزئي يمنع حظراً مفتوحاً ثانياً) +
  إشعارا المضيف وops (§10).
- **حارس الإنشاء (القاعدة 20):** `fn_org_billing_blocked(org)` تُستدعى في **مصدرَي إنشاء المهام** فقط:
  `fn_recompute_task_for_booking` (الاسم الفعلي لدالة المحرك في 0007/030) و`fn_create_manual_task` (020).
  الأولى تكتب `billing_block_skips` وتعود دون مهمة؛ الثانية ترمي استثناءً بكود مسمّى تعرضه الواجهة. لا مسار ثالث
  (pgTAP يفحص أن لا `insert into turnover_tasks` خارج هاتين الدالتين + `fn_resolve_dispute` فرع `reclean`
  — أبناء مهام قائمة فلا تُحجب). ترتيب التعديل على `fn_create_manual_task`: 0007 ← 0016 ← 0017.
- **بوابة التوزيع (D-6):** `fn_task_payment_gate(task_id) returns boolean` = للمؤسسة بطاقة فعّالة **أو** رصيد ≥ المبلغ
  **أو** صف في `payment_gate_waivers` للمهمة. يستدعيها `fn_dispatch_begin` (0008 مالك نقطة الاختناق) بعد خطوة
  القفل وفحص `scheduled` وقبل لقطة الشريكين. إن كانت `false` تعيد الدالة حالة **`awaiting_payment_method`**:
  - المهمة تبقى `scheduled` (ليست تصعيداً ولا `escalated` ولا `dispatch_error`)، ولا يزيد `start_attempts`.
  - يُكتب حدث `dispatch_awaiting_payment_method` مرة واحدة لكل مهمة (`not exists`)، ويقرؤه `host_task_feed` فيُظهر
    شريط «بانتظار وسيلة دفع» في «اليوم» (0016) وللعمليات في اللوحة (0014).
  - كنس التوزيع التالي (كل دقيقة) يعيد الفحص، فتبدأ المهمة تلقائياً فور تحقق الشرط بلا أي إجراء.
  - `fn_ops_waive_payment_gate(task_id, reason)` (ops فقط، سبب إلزامي، يكتب `payment_gate_waivers`) هو «التجاوز بإقرار
    مسجَّل»؛ زر الواجهة في 0014، ويُضاف إلى واجهة 0008 معامل التجاوز نفسه.
  - **FoumN تتحمل خطر التحصيل:** الشريك يُدفع عن عمله المعتمد (0018) حتى لو فشل خصم المضيف لاحقاً.
  - **0015** يضيف خطوة بطاقة **اختيارية** في نهاية الإعداد («أضف بطاقتك الآن أو لاحقاً — لن تُعرض مهامك قبلها»)
    تحيل إلى قسم الدفع هنا؛ لا منطق دفع فيها. **لا بوابة داخل `fn_accept_offer`** (D-6/05 §2.1).
- **الرفع:** (أ) بطاقة جديدة فعّالة ⇒ `fn_retry_owed_payments(org)` تفتح دورة جديدة (`cycle+1`) لكل دفعة `failed`
  وتحاول فوراً (محاولة واحدة بمفتاح جديد)؛ نجاح الكل ⇒ `fn_lift_billing_block`. فشل ⇒ تعود `failed` ويبقى الحظر.
  (ب) شحن يغطي المستحق ⇒ تسديد من الرصيد (`fn_spend_prepaid`) فرفع. (ج) `fn_ops_settle_payment_manually(payment_id,
  reason)` (ops فقط، السبب إلزامي، صف `source='manual'`) فرفع إن لم يبقَ مستحق.
- عند الرفع: لكل `billing_block_skips` يُستدعى `fn_recompute_task_for_booking` (idempotent) لينشئ المهمة؛
  **افتراض تبعية:** تعود بلا أثر لحجز مضى ويُعرض ذلك لـops (لا يُنشأ ماضٍ).

### 7.4 الـwebhook

`POST /api/webhooks/payments`:

1. `provider.parseWebhook` (توقيع، يرمي ⇒ 401، بلا تغيير) — يستبدل منطق `verifyHmacSha256` المباشر
   (يبقى الأداة داخل المحوّل).
2. معاملة واحدة بـ`withOps("webhook:payments")`:
   `insert into payment_webhook_events (provider, event_id, type, merchant_reference, received_at)
   on conflict (provider, event_id) do nothing returning id` — **التسجيل قبل التطبيق**؛ صفر صفوف ⇒ تكرار ⇒ 200
   `deduplicated`.
3. `fn_apply_payment_event(...)`: يطابق `merchant_reference` بـ`payments`/`payment_methods`، وللنوع
   `charge.*` **يعيد قراءة الحالة من المزوّد** (`getCharge`) قبل التطبيق — لا يُصدَّق ترتيب الوصول
   (سطر `payment_intent.succeeded` ثم قراءة الحالة الحالية في قواعد المهنة). غير مطابق ⇒ يُحفظ
   `outcome='unmatched'` + إشعار ops ويُردّ 200 (لا مزيد من إعادات المزوّد).
4. أي استثناء في الخطوة 3 يُلغي المعاملة كلها (التسجيل أيضاً) ⇒ 500 ⇒ يعيد المزوّد؛ ومهمة المطابقة
   اليومية (§9.3) شبكة الأمان لرسالة سامّة.

الجدول لا يخزّن `rawBody` (قد يحمل بيانات بطاقة جزئية) — الحقول الطبيعية فقط.

## 8. الفوترة الأسبوعية

### 8.1 الترقيم بلا فجوات

عدّاد في جدول (`invoice_counters`) لا `sequence`:

```sql
update invoice_counters set last_value = last_value + 1 where series = 'invoice' returning last_value;
```

داخل معاملة الإصدار نفسها: يقفل الصفّ ⇒ يسلسل المُصدِرين ⇒ **يتراجع مع المعاملة** ⇒ لا ثقب.
الـ`sequence` في Postgres «لا يُعاد» لكنه **يُحرق** عند التراجع والـON CONFLICT (قِسنا أثره
في 040 نفسه). الثمن المقبول: تسلسل المُصدِرين (إصدار أسبوعي لعشرات المؤسسات = لا شيء). الرقم
**عام للبائع** لا لكل مضيف. العرض `FN-000123` للفاتورة و`FN-CN-000045` للإشعار من دالة نقية
`formatDocumentNumber` في core (رقم صحيح مخزَّن، بادئة عرض).

### 8.2 `fn_issue_weekly_invoices(p_now)`

نمط 060 المعتمد (05 §2.1 «سجل الجدولة»): **جسم قرار قابل للاختبار + غلاف جدولة بهوية**.
الجسم `fn_issue_weekly_invoices(p_now)` يشترط `fn_require_role(array['ops'])` فيُختبر في pgTAP بدور `foumn_app`
عبر `test_as_ops()`. والغلاف `fn_cron_issue_weekly_invoices()` (بلا منح لأي دور تطبيق) يضبط `app.role = 'ops'` و
`app.user_id = 'system:cron:billing-weekly'` بـ`set_config(…, true)` داخل المعاملة ثم ينادي الجسم — فيظهر الفاعل في
`audit_log` والأحداث لا `null`. الوظيفة مسجَّلة في **سجل الجدولة** `(name, schedule, kind = 'sql', target)` بـ`0 2 * * 1`
(لا عدّ رقم في اختبار 050). pgTAP: `foumn_app` لا تستدعي الغلاف.
لكل مسوّدة `period_end < riyadh_date(p_now)` بترتيب `(org_id, period_start)`:

1. `select … for update` على الفاتورة؛ بلا بنود ⇒ لا إصدار (تُحذف المسوّدة الفارغة غير المُرقَّمة فقط).
2. هوية البائع: لا صفّ فعّال أو بلا اسم/رقم ⇒ `raise` بكود مسمّى وتنبيه ops وتوقّف **قبل** استهلاك أي رقم.
3. `total = sum(lines)`؛ `vat = round(total × 15 / 115)`؛ `net = total − vat` (**دالة واحدة** `fn_vat_split` تستدعيها
   `fn_rederive_invoice_totals` القائمة وهذه — لا صيغة ثانية).
4. الرقم من العدّاد، `qr = fn_zatca_qr(...)`، `document = fn_build_invoice_document(id)`، `issued_at = p_now`،
   `due_at = p_now + 7 days`، الحالة `issued`.
5. المهام المغطاة `verified → billed` (منطق `fn_bill_invoice` القائم، يُستدعى).
6. الإشعارات الدائنة المنتظرة لهذه الفاتورة تُرقَّم وتُصدَر **بعدها مباشرة** في المعاملة نفسها.
7. `fn_refresh_invoice_settlement` ثم إشعار `invoice_issued` للمؤسسة.

كل مؤسسة معاملة **منفصلة** (فشل مؤسسة لا يُسقط البقية، ويُجمَع الفاشل في تنبيه ops واحد).
`fn_bill_invoice(invoice_id)` (ops فقط، القائمة) تبقى كمسار طوارئ لفاتورة واحدة وتستدعي الجسم
نفسه — لا منطق ثانٍ.

**التزامن مع الاعتماد:** `fn_task_verified_invoice_line` تقفل المسوّدة `for update` وتعيد فحص
`status = 'draft'` قبل الإدراج، وإلا تعيد حلّ `fn_get_or_create_weekly_invoice` (التي تنتقل لأسبوع
مفتوح). **الحاجز الفعلي** مشغّل `BEFORE INSERT` على `invoice_lines` يرفض البند في فاتورة غير مسوّدة
(الحارس عند نقطة الاختناق لا عند الدالة المهذّبة، القاعدة 20) — وهو ما يُختبر في pgTAP لأن سباق
جلستين لا يُعاد إنتاجه في جلسة واحدة.

### 8.3 الإشعار الدائن: مستند لا طرح

`fn_resolve_dispute` (020) تبقى تُدخل `price_adjustments` بالسالب لكن **لا تعيد اشتقاق إجمالي
المسوّدة** (يُحذف الاستدعاء لـ`fn_rederive_invoice_totals` من فرع `partial_credit`، ويُعدَّل
`fn_rederive_invoice_totals` لتجمع **البنود وحدها**). الرقم يُخصَّص حين تكون الفاتورة مُصدَرة:
فورياً (الفاتورة صادرة) أو في خطوة 6 أعلاه (مسوّدة). النتيجة: مجموع الفاتورة = مجموع بنودها دائماً؛
المستحق الصافي = مجموع − إشعارات؛ QR ولقطة وPDF للإشعار كالفاتورة، وضريبة الإشعار
`round(c × 15 / 115)` (2,500 ⇒ 326 ضريبة و2,174 صافياً).
هذا **يغيّر** اختبار `041_invoice_integrity.sql` §7 (يؤكد اليوم أن المجموع يساوي مجموع الأسطر
**والتسويات**) ⇒ يُعدَّل الاختبار أولاً (يفشل بالسلوك الجديد) ثم الكود. يُقرأ كتصحيح للتنفيذ ليطابق
عقد 0003، لا كتراجع عنه.

عند وجود خصم محصَّل: `fn_enqueue_refund(adjustment_id)` ⇒ `payment_refunds` (بطاقة: `provider.refund`
بمفتاح `refund:<adjustment_id>`؛ رصيد: قيد `prepaid_ledger(reason='refund')` فوراً). فشل الاسترجاع لا يوقف
الإشعار (متطلب): يُعاد بنفس السلّم ويُنبَّه ops بعد الثالثة.

### 8.4 عدم قابلية التعديل (حارس عند نقطة الاختناق)

ثلاث طبقات، لا طبقة واحدة:

1. **سياسات (بنود H5):** `*_ops_all` على `invoices` و`invoice_lines` و`price_adjustments` و`payments` و
   `prepaid_ledger` تُستبدل بـ`*_ops_select`؛ لا سياسة `insert/update/delete` لأي دور — الكتابة عبر دوال
   `SECURITY DEFINER`. **كل سياسة تُستبدل أو تُحذف يلزمها (أ) سبب مكتوب في تعليق السياسة الجديدة، (ب) اختبار
   pgTAP يثبت أن المسارات المشروعة ما زالت تعمل** (ops تقرأ، المضيف يقرأ مؤسسته، الدوال تكتب) —
   قراءتي لـ«بنود H5» في مراجعة 05 (سطر 0014 «سبب + إثبات بقاء الحالات») إذ لا تعريف أوسع لها في الوثيقة.
2. **منح:** `revoke insert, update, delete` على هذه الجداول من `foumn_app` — في ملف **`045`** (كل ملف يمنح كائناته
   هو؛ `011` لا يذكر عرضاً أو دالة تُعرَّف بعده، 05 §2.2) وهو يُطبَّق بعد حلقة المنح العامة في `011`.
3. **مشغّلات `BEFORE UPDATE OR DELETE`** (تعمل حتى مع مالك الجدول — الحارس لا يعتمد على RLS): على
   `invoices` (مُرقَّمة: لا حذف، ولا تغيير في الرقم/المبالغ/الفترة/`qr`/`document`/`issued_at`؛
   مسموح: `status`، `document_path/sha256/rendered_at` من `null` إلى قيمة مرة واحدة)، وعلى
   `invoice_lines`/`price_adjustments` المُرقَّمة (لا تعديل ولا حذف)، و`prepaid_ledger` و
   `task_cancellation_charges` (append-only). يُضاف لفحص `search_path` الآلي (rev-06) فحصٌ آلي لا يدوي:
   كل جدول مالي له هذه المشغّلات (استعلام على `pg_trigger`، يفشل إن نقص جدول).

⚠️ `void` على فاتورة مُرقَّمة يُرفض (قيد `invoices_number_iff_issued` + المشغّل): الإلغاء بإشعار دائن.
مسار «ألغِ وأعد الإصدار» في 041 §7 (w3-01) يعمل على **مسوّدات** غير مُرقَّمة فقط بعد التغيير
— يُراجَع اختباره (خطر مسجّل في §16).

### 8.5 إغلاق إعفاء `ops` من حارس `turnover_tasks` (D-16)

الإعفاء المؤقت الذي طلبه 0014 (Q1) يُغلق **هنا**: `fn_bill_invoice` تُعاد كتابتها بحلقة على المهام المغطاة تنادي
`fn_grant_row_write('turnover_tasks', task_id)` **لكل صف** قبل `update … set status = 'billed'` (بدل الجملة الواحدة
متعدّدة الصفوف التي كانت تتكئ على إعفاء `ops` في حارس 010 — الاستثناء الموثّق ⟨fnw-01⟩). `fn_issue_weekly_invoices`
تنادي الجسم نفسه. بعد دمج 0017 يزول الإعفاء في حارس الأعمدة (يحذفه 0014/Guardian)، ويُثبت pgTAP أن
`fn_bill_invoice` تنجح بدور `ops` **دون** إعفاء، وأن `update turnover_tasks set status` مباشراً من `ops` يُرفض.
**مرفوض (D-16):** تعديل الفحص ④ في 060 إلى قائمة سماح.

## 9. QR وPDF والمطابقة

### 9.1 QR (ZATCA المرحلة 1)

TLV: لكل حقل بايت وسم + بايت طول + قيمة UTF-8، ثم base64 للتسلسل كله. الوسوم: 1 اسم البائع،
2 الرقم الضريبي، 3 الطابع الزمني (A8)، 4 الإجمالي شاملاً الضريبة، 5 مبلغ الضريبة؛ المبالغ نصّ عشري بخانتين
من الهللات بحساب صحيح (`h/100` و`lpad(h%100,2,'0')`، **لا float**). مبني **في SQL**
`fn_zatca_qr(seller, vat_no, issued_at, total_halalas, vat_halalas)` داخل معاملة الإصدار لتستحيل
فجوة بين الإجمالي المخزَّن والمُرمَّز؛ و`encode(…,'base64')` في Postgres يُدخل `\n` كل 76 حرفاً ⇒
`replace(..., E'\n', '')` (فخّ يُختبر). طول الحقل > 255 بايت ⇒ استثناء (اسم عربي طويل: ~127
حرفاً). فكّ TLV في `core/invoicing/zatca-qr.ts` **للاختبار وللأدوات فقط** (ليس نسخة ثانية للبناء — يفكّ ولا
يبني)، ويفحص بالمتجه المرجعي المنشور في دليل ZATCA (يُنقل نصّاً إلى الاختبار عند التنفيذ بعد
مطابقته مع المصدر) وبفاتورة 24,000 ⇒ `240.00`/`31.30`.
**لا تبعية جديدة** للبناء. رسم المصفوفة (صورة الـQR داخل الـPDF) هو ما يحتاج مكتبة (§9.2).

**جاهزية المرحلة 2 (حفظ لا بناء):** `invoices.document` يحمل `uuid` للمستند، و`previous_invoice_hash`
(فارغ الآن) تُملأ لاحقاً دون هجرة بنيوية — ADR 0005 بند 4. لا XML ولا توقيع.

### 9.2 PDF — قرار مفتوح «اسأل أولاً»

**اللقطة أولاً:** `fn_build_invoice_document` تكتب عند الإصدار `invoices.document` (jsonb): هوية البائع
والمشتري كما كانت لحظتها، البنود بوصفها المخزَّن، الصافي/الضريبة/الإجمالي، `documentType`، نص QR. تغيير
اسم المضيف أو البائع لاحقاً **لا يغيّر مستنداً صدر**. التوليد من اللقطة وحدها (لا قراءة حيّة).
**التخزين:** يُولَّد مرة واحدة (`/api/cron/invoice-documents` كل 5 دقائق لما بلا `document_path`)، ويُرفع
لحاوية خاصة `billing-documents`، ويُسجَّل `sha256`؛ التنزيل يقدّم **البايتات المخزّنة** (فيتطابق
بايت ببايت بلا اشتراط حتمية المولِّد) عبر رابط موقّع قصير الأمد بعد فحص ملكية المؤسسة بـRLS (النمط
نفسه الذي يبنيه 0011 لصور المهام — يُعاد استعمال مساعده).

| الخيار | العربية المتصلة وRTL | الوزن/التشغيل | الحكم |
|---|---|---|---|
| **A. Chromium عبر Playwright** (`page.pdf()` على قالب HTML نفسه المستعمل للمعاينة) | الأفضل مضموناً (محرك الصفحة نفسه) | Playwright في devDependencies أصلاً؛ للإنتاج يلزم Chromium في صورة الحاوية (مئات الميغا) وذاكرة وقت التوليد — ضمن 4GB لكنه يضغط الحاوية | **المرشّح الأول إن فشل B** |
| **B. `@react-pdf/renderer`** | ؟ — تشكيل الحروف واتجاه BiDi مع خط Plex Arabic **يحتاجان قياساً بصرياً** (لم أقِسه) | JS خالص، بلا متصفّح | **المرشّح الأول إن اجتاز مقياس التجربة** |
| C. `pdf-lib` + `fontkit` | **لا يشكّل العربية** (حروف منفصلة) — ما لم أتحقق منه أعلاه لكنه معروف من أمثلة المكتبة | خفيف | مرفوض مبدئياً |
| D. `pdfmake` | تشكيل العربية يتطلب معالجة خارجية | متوسط | مرفوض مبدئياً |
| E. صفحة طباعة `@media print` والمتصفح يحفظ PDF | مثالية | لا ملف مخزَّن، يعتمد على المضيف | يُقبل فقط **معاينة**، لا «تنزيل PDF» |

**بند تجربة (spike) إلزامي في tasks.md قبل الاختيار:** يُولَّد مستند اختبار بنص عربي ورقم ضريبي واسم
بائع طويل بالمرشحين A وB، وتُعاين النتيجة **بصرياً** (لقطة) والمعيار: حروف متصلة، اتجاه صحيح
للأرقام اللاتينية داخل السطر العربي، خط Plex Mono للمبالغ، لا مربعات «tofu». فشل B ⇒ A. المولِّد خلف
واجهة `InvoiceRenderer { render(document): Promise<Uint8Array> }` فيتبدّل بملف واحد.
**تبعيات مقترحة (كلها «اسأل أولاً» — لا `npm install` من وكيل):** (1) مكتبة PDF حسب نتيجة التجربة،
(2) مكتبة مصفوفة QR صغيرة (`qrcode` أو ما يماثلها) للرسم داخل الـPDF. التبعيتان للتطبيق فقط
(`apps/web`)، لا `packages/core`.

### 9.3 المطابقة اليومية (`fn_billing_reconcile`، `0 1 * * *` ⇒ 04:00 الرياض)

عرض `v_billing_drift` يعيد صفاً لكل خلل (`check_name, ref, expected, actual, drift`):

1. `invoice_total_vs_lines`: إجمالي صادرة ≠ مجموع بنودها.
2. `vat_split`: `net + vat ≠ total`، أو `vat ≠ fn_vat_split(total)`.
3. `settlement_vs_status`: حالة الفاتورة ≠ المشتقّة (§6).
4. `verified_without_line`: مهمة `verified`/`billed` بلا بند.
5. `line_without_payment`: بند `task` بلا `payments`.
6. `payment_stuck`: `processing` أقدم من 30 دقيقة.
7. `credit_without_number`: إشعار على فاتورة صادرة بلا رقم.
8. `ledger_vs_payments`: قيود `prepaid_ledger` لدفعات ناجحة مصدرها الرصيد ≠ مبالغها.
9. `payment_amount_vs_components`: مبلغ دفعة المهمة ≠ مجموع `fn_task_price_components` أو ≠ مجموع بنودها (D-2).

أي صف ⇒ إشعار `in_app` إلى `ops`. يُكتب نجاح الفحص أيضاً (`audit_log`) فيُثبت أنه عمل (القاعدة 19: الحارس
الذي لا يُثبت عمله ليس حارساً). **مطابقة مقابل كشف دفعات المزوّد** (تسوية حقيقية) تحتاج المزوّد ⇒ تغيير المحوّل
الحقيقي.

## 10. الإشعارات المالية (تُسجَّل في سجل قوالب 0013 — D-4)

السجل **قابل للتوسّع** والحارس عند 0013 يفحص أن كل حدث يُدرَج ينتمي للسجل. كل دالة تُدرج صفاً تحمل تعليق
`-- notif-emits: <template>`. القوالب التي يُدرجها 0017 على **واتساب** (أربعة، المبالغ مسموحة فيها لأنها بيانات
المستلم، وأكواد الدخول وبيانات الضيف ممنوعة):

| القالب | المحفِّز | ملاحظة |
|---|---|---|
| `charge_failed` | فشل أي محاولة (المبلغ، موعد التالية بتوقيت الرياض) | في القائمة الأولية لـ0013 (D-4) |
| `billing_blocked` | الفشل الثالث (يشرح الإيقاف وطريقي الخروج) | جديد من 0017 |
| `invoice_issued` | إصدار الفاتورة (رابط) | جديد من 0017 |
| `no_show_credit` | تفعيل ضمان عدم الحضور (قيمة الرصيد) | جديد من 0017 |

كل ما عداها لا يُرسَل للمضيف (لا صندوق وارد `in_app` للمضيف/الشريك في الـMVP): فشل حفظ البطاقة، نجاح الشحن،
رفع الإيقاف، الإشعار الدائن — **حالات ظاهرة على شاشة الفواتير نفسها** (§14). ولـ`ops` فقط بقناة `in_app`:
`billing_blocked_org`، `webhook_unmatched`، `seller_identity_missing`، `billing_drift`، `refund_failing`،
`payment_stuck`. المرسَل إليه بصيغة `org:<uuid>` / `ops` القائمة.

## 11. سلّم الإلغاء، عدم الحضور، رسم الانتظار

**السلّم** مصدره الصفّ `price_book.cancellation_ladder` (الأرقام) والقاعدة في دالتين لا ثالث لهما:

```
fee(hoursBefore, status, price) =
   status ∈ {en_route, in_progress} ⇒ price
   hoursBefore >  freeBeforeHours        ⇒ 0
   hoursBefore >  fullWithinHours        ⇒ min(midFeeHalalas, price)
   otherwise                              ⇒ price
```
`hoursBefore = (window_start − p_now)` بالدقائق ÷ 60 بلا تقريب (24:00 بالضبط ⇒ "داخل 24"، 2:00
بالضبط ⇒ "داخل ساعتين"). نسختان: `fn_cancellation_fee(task_id, p_now)` في القاعدة (الحَكَم، لأن الإلغاء
RPC ذرّي) و`cancellationFee()` في `core/pricing/cancellation.ts` (معاينة الواجهة بعدّاد حيّ — يتغيّر
الرقم أمام المضيف مع الوقت). **الحارس (القاعدة 21):** `packages/core/src/pricing/cancellation.vectors.json`
(حالات بما فيها الحدود) يقرؤها اختبار vitest وسكربت `packages/db/scripts/gen-cancellation-pgtap.mjs`
يولّد `tests/pgtap/059_generated_vectors.sql` (كله مولَّد: متجهات السلّم والتسعير) منها، وCI يفشل عند `git diff --exit-code` على الملف المولَّد.
`fn_cancel_task` تدرج `task_cancellation_charges` وبند `cancellation_fee` في مسوّدة الأسبوع
وتُنشئ `payments(kind='cancellation_fee')` بالسلّم نفسه (§7). الحدث يحمل `fee_halalas` و`hours_before`.

**ملكية السلّم (D-3):** نسخة واحدة — 0017 يملك `fn_cancellation_fee` و`core/pricing/cancellation.ts`؛ 0014
يستهلك ويحذف `ops/cancellation-tier.ts`، و**اختبارات 0014 المتعلقة بالسلّم تُحدَّث** (تقرأ المتجهات المشتركة ولا
تحمل أرقاماً خاصة بها — بند في `tasks.md`). نصيب الشريك من الرسم **85% موحَّدة** (لا 20/5) يحسبها 0018. ترتيب
التعديل على `fn_cancel_task`: إصلاح `NULL` (`is distinct from`) مع 0008 ← 0007 ← 0017.

**ضمان عدم الحضور:** `fn_sweep_no_shows(p_now)` (جسم بدور `ops` + غلاف `fn_cron_sweep_no_shows()` بهوية
`system:cron:no-show-sweep` كما §8.2، مسجَّل في سجل الجدولة `*/5 * * * *`): كل مهمة
حالتها قبل الوصول (`scheduled`/`offered`/`accepted`/`en_route`/`escalated`) بلا حدث `arrived` و
`window_start + no_show_after_minutes <= p_now` ⇒ `fn_apply_no_show_guarantee(task_id, p_now)`:
`cancelled` بسبب `no_show_guarantee` (لا مفردة حالة جديدة)، `prepaid_ledger(no_show_credit, +price_total)`،
حدث، إشعارا المضيف وops. تُستدعى أيضاً من الكونسول (0014) لحالة يدوية بدور ops. الحد: الوصول عند
`+120` بالضبط يمنع الضمان. تعتمد على ألّا يتجاوز 0011 اسم الحدث `arrived` (مقروء في `020:293`).

**رسم الانتظار:** `fn_task_wait_minutes` (§7.1) النقطة الوحيدة التي تعرف أحداث 0011.

## 12. التسعير: مصدر واحد

- **المصدر:** `price_book` (صف لكل نوع وحدة) + `plans` للمشتركين. الأعمدة الجديدة (§5.4) تُزرَع
  بـ`insert … on conflict`/`update … where is null` لا تدهس سعراً عدّلته العمليات (نمط 030 القائم).
  العرض `published_rates` يوحّد القراءة للعمليات: صفوف `price_book` مع `plans.overage/deep` — **لا نسخ** للأرقام.
  (بديل «نقل overage إلى price_book» مرفوض: يفكّ ارتباطها بـ`included_turnovers` و`partner_share_pct` في
  الجدول نفسه.)
- **`fn_price_turnover_task`** تضيف: `v_season` = `round(v_base × season_pct / 100)` إن
  `exists (select 1 from price_seasons where riyadh_date(window_start) between starts_on and ends_on)`
  (التداخل بين فترات لا يضاعف: `exists`)، و`v_linen` = `linen_wash_price_halalas` إن `linen_mode = 'partner_laundry'`.
  يُثبَّتان في العمودين الجديدين. الاستعجال (`slack < 180`) يبقى كما هو؛ **تعريف «قصير الإشعار» ملك 0007**.
  تسعير `deep` ملك 0007 — كل ما هنا يعمل فوق أساس يعيده 0007.
- **`core/pricing`:** `price-book.ts` يفقد صفة «الأسعار» ويصير **معاملات**: `quoteTask(input, rates: PublishedRates)`
  حيث `PublishedRates` zod-validated وتُقرأ من القاعدة (عبر `published_rates`). الثوابت القديمة تنتقل
  إلى `quote.fixtures.ts` للاختبارات فقط. **الحارس:** اختبار تكافؤ يستدعي `fn_price_turnover_task` في
  pgTAP لكل (نوع وحدة × وضع ملاءات × استعجال × موسم × باقة) ويقارن بمتجهات `quote.vectors.json` تولّد منها
  اختبارات core (الآلية نفسها في §11). `splitVatInclusive` مقابل `round(total*15/115)` في SQL: تكافؤ
  حسابياً (الكسور مضاعفات 1/23 فلا حالة نصف) — يُثبَّت باختبار على 1…200,000 هللة.
- **نشر سعر:** `fn_publish_price(unit_type, column, value, valid_from, reason)` (ops فقط): **يُدرج صفاً جديداً**
  في `price_book` بـ`valid_from` (الجدول مُنسَّخ أصلاً: `order by valid_from desc` في 030) ويسجّل `audit_log`.
  `valid_from` ≤ الآن يُرفض (لا تعديل بأثر رجعي). `fn_price_turnover_task` تقرأ الصف الأحدث **السارية
  `valid_from <= p_now`** — تعديل صغير على الاستعلام القائم.

### 12.1 تغيير توقيع `fn_price_turnover_task`، وأعمدة `price_book` الحسّاسة (05 §2.1)

- إضافة `season` و`linen` لأعمدة إرجاع `fn_price_turnover_task` = تغيير توقيع إرجاع ⇒ `drop function if exists
  fn_price_turnover_task(properties, task_kind, integer)` ثم `create`، مع تعديل سطر المنح **في مكانه** (030)، وتأكيد pgTAP
  `to_regprocedure('fn_price_turnover_task(properties,task_kind,integer)') is null`. تصير `SECURITY DEFINER`
  (`search_path = public, pg_temp`) لأن قراءتها لـ`price_book` ستُقيَّد (أدناه) ولا يجوز أن تعتمد على دور المستدعي.
  تُستهلك مكوّناتها عبر `fn_task_price_components` (0007) لا بقراءة مباشرة من المهام.
- **أعمدة التسعير الحسّاسة** (`partner_share_pct` وأي عمود هامش يضيفه 0018) تُسحب عن غير `ops`: سياسة
  `price_book_authenticated_select` تُستبدل بقراءة `ops` فقط على الجدول، ويقرأ الآخرون **`published_rates`** (عرض
  `security definer` بأعمدة صريحة مرئية للمضيف: نوع الوحدة، payg، استعجال، موسم، ملاءات، انتظار، سلّم الإلغاء،
  `valid_from`). اختبار كتالوجي: `host_owner`/`partner_admin`/`worker` لا يقرؤون `partner_share_pct` من
  `price_book` ولا من `published_rates`. العرض والمنحة في **ملف `045`** لا `011`.
- **D-5:** `plans`/`subscriptions` و`fn_price_turnover_task` فرع الباقة (من 0003) تبقى ولا تُحذف؛ لا واجهة بيع ولا
  تحصيل باقة هنا، ولا سيناريو في المواصفات يعتمد عليها.

## 13. نسخ الحقيقة وحراسها (القاعدة 21)

| الحقيقة | النسخ | الحارس |
|---|---|---|
| رقم الفاتورة | `invoice_counters` (المصدر) ← `invoices.invoice_number` ← `document` ← `qr` | قيد `invoices_number_iff_issued` + مشغّل عدم التعديل + pgTAP: الرقم في `document` والـQR = العمود |
| إجمالي الفاتورة | `sum(invoice_lines)` (المصدر) ← `invoices.total/vat/subtotal` ← `document` ← `qr` | `fn_vat_split` وحدها؛ pgTAP + `v_billing_drift.invoice_total_vs_lines` يومياً |
| حالة الفاتورة | الدفعات (المصدر) ← `invoices.status` | `fn_refresh_invoice_settlement` الكاتب الوحيد (مشغّل) + بند 3 في المطابقة |
| الرصيد المسبق | `prepaid_ledger` فقط | لا عمود رصيد؛ دالة مشتقّة |
| سلّم الإلغاء | `price_book.cancellation_ladder` (الأرقام) · `fn_cancellation_fee` · `cancellationFee()` | ملف المتجهات المشترك + pgTAP مولَّد + CI `git diff --exit-code` |
| سعر المهمة | `price_book`/`plans` ← `turnover_tasks.price_*` (مثبَّت عند الإنشاء) ← `quote.vectors.json` | pgTAP التكافؤ + قيد `price_total = base+kit+urgent+season+linen+waiting` |
| أرقام `core/price-book.ts` | تتحول إلى fixtures | اختبار يفشل إن استوردها كود غير اختبار (ESLint `no-restricted-imports` على المسار) |
| المبلغ المحصَّل لمهمة | `fn_task_price_components` (0007، المصدر) ← `turnover_tasks.price_total` ← `payments.amount_halalas` ← بند `task` + بند `waiting_fee` | `fn_assert_price_mutable` + pgTAP: مجموع المكوّنات = الدفعة = مجموع البنود؛ فحص `payment_amount_vs_components` في `v_billing_drift` |
| تعريف الجداول | Drizzle `billing.ts`/`org.ts`/`task.ts` ↔ SQL 030/040/045 | مثل w3-04: كل فهرس/قيد معلن في الاثنين بالاسم نفسه + `npm run generate --workspace=@foumn/db` لا يُنتج فرقاً (بند تحقق) |
| `supabase/migrations/` | مولَّدة من `packages/db/sql` | `npm run supabase:migrations` وحارس CI القائم — لا تحرير يدوي |
| رقم المرجع التجاري للدفعة | `core/payments/keys.ts` ↔ SQL (`'task:' || id`) | اختبار pgTAP يقارن بمتجهات `keys.vectors.json` |
| هوية البائع | `billing_seller_profile` ← لقطة `document` | الإصدار يقرأ الصف الفعّال ويثبّته في اللقطة؛ لا نسخة ثالثة |

## 14. الأمان، الامتثال، الواجهة

- **PCI:** SAQ A. الرقم لا يمسّ خادمنا ولا قاعدتنا ولا سجلاتنا؛ `provider_token` مبهم ويُخفى بعرض آمن؛
  `last_error` رموز مطبَّعة لا نص المزوّد؛ سياسة أمان المحتوى (CSP) تسمح بنطاق حقول المزوّد وحده في
  صفحة حفظ البطاقة. مراجعة `security-compliance-auditor` إلزامية (جدول الوكلاء).
- **RLS:** المضيف يقرأ مستندات مؤسسته وبطاقته (عرض آمن) ودفعاته (عرض آمن بلا `provider_ref`)؛ الشريك والعامل
  لا يقرآن شيئاً مالياً للمضيف؛ ops تقرأ الكل وتكتب عبر RPC. pgTAP بدور `foumn_app` لكل (جدول × دور)
  ولكل RPC مسمَّى (يرفض غير ops أو غير المالك).
- **PDPL:** لا بيانات ضيوف في أي مستند أو تصدير؛ بند الفاتورة يصف الوحدة (اسم العقار والتاريخ) لا الحجز.
  بيانات المضيف المنشأة (الاسم، الرقم الضريبي) أعمال لا أفراد. الاحتفاظ بالمستندات الضريبية سنوات
  — سؤال للمحاسب والمستشار القانوني لا قرار هنا.
- **الواجهة:** `design/stitch/host/invoices/` فارغ (لا `spec.md`) ⇒ بوابة التصميم أولاً. الشاشة تستعمل
  `@foumn/ui` (`Card`, `StatusBadge`, `EmptyState`, `Skeleton`, `Button`) وتنسيق الأرقام والعملة المشترك من
  0009 (لا `toFixed` — الموجود في `invoices/page.tsx` اليوم)، وIBM Plex Mono للمبالغ، وزر أساسي تركوازي واحد في الشاشة.
  الأرقام المالية تُحوَّل هللات → ريال **في العرض فقط**. التنزيل بإجراء خادم يعيد رابطاً موقّعاً.
  تصدير CSV: UTF-8 مع BOM، فاصلة، مبالغ بخانتين عشريتين، يُولَّد بإجراء خادم تحت RLS.
- **مكوّنات 0009 (ملحق V-3):** قائمة الفواتير وبنود الفاتورة بـ`DataTable` (`cardsBelow` تحت `md=768` بطاقات،
  `density`، `rowAction` لتنزيل PDF، «تحميل المزيد»)؛ كل مبلغ بمكوّن `Money` (`numeric-lg` للمجموع، IBM Plex Mono) —
  لا `toFixed` ولا `Intl` محلي (V-5)؛ لافتة الحظر بـ`Banner({tone, icon, title, action})` بنغمة `needs-attention`
  وزر `primary` تركوازي واحد؛ حالات الفاتورة بـ`StatusPill`؛ تأكيد الإلغاء بـ`Dialog variant="drawer"`.
- **شعارات البطاقات نص + أيقونة:** نوع البطاقة يُكتب نصاً («مدى»، «فيزا»…) بجانب أيقونة `CreditCard` من Lucide؛ **لا
  شعارات الشبكات** (ترخيص وثقل وتباين في الداكن).
- **مواصفة طباعة PDF (للقالب الذي يُولَّد منه الملف؛ فاتح فقط ولا يتبع وضع الواجهة الداكن):**

| العنصر | القيمة المقترحة (تُثبَّت في `spec.md` الشاشة) |
|---|---|
| الصفحة | A4 عمودي، هوامش 15mm، `dir="rtl"`، فاتح بخلفية بيضاء وحبر داكن بتباين AA |
| العناوين («فاتورة ضريبية مبسّطة»، رقم المستند) | Readex Pro 600، 16pt / 24pt |
| النص والجدول | IBM Plex Sans Arabic 400، 10pt / 16pt؛ رأس الجدول 600 |
| المبالغ والأرقام والرقم الضريبي | IBM Plex Mono، 10pt؛ الإجمالي 14pt / 600؛ أرقام غربية، `85.00 ر.س` |
| رمز QR | مربع 30mm، هامش صامت 3mm، في زاوية المستند السفلية |
| التواريخ | ميلادي `ca-gregory`، بتوقيت الرياض، من `formatDateTime` في `@foumn/i18n` |
| الألوان | حبر + رمادي حدود فقط؛ لا تركوازي ولا ألوان حالة؛ شعار FoumN أحادي اللون |
| الترقيم | «صفحة x من y» في التذييل، رقم المستند في رأس كل صفحة |

  القيم مقترَحة من سلّم `DESIGN.md` وليست توكنز جديدة؛ تُعتمد مع `spec.md` شاشة الفواتير في بوابة التصميم.

## 15. البدائل المرفوضة

| البديل | لماذا رُفض |
|---|---|
| `sequence`/`serial` لرقم الفاتورة | لا يُعاد لكنه **يُحرق** عند التراجع (قِسنا في 040)، وكان يُستهلك عند المسوّدة. الفجوات تُسأل عنها عند التدقيق. العدّاد المقفول يكلّف تسلسلاً لا يُقاس. |
| طرح الإشعار الدائن من إجمالي المسوّدة (السلوك الحالي) | يعدّل «الأصل» قبل إصداره فتصير الفاتورة الصادرة غير الأصلية، ويناقض 0003 وفلسفة ZATCA. |
| نداء المزوّد من مشغّل قاعدة البيانات (`pg_net`) | HTTP داخل معاملة أو بعدها بلا إيجار؛ يخفي الفشل (درس النجاح الصامت في 060). |
| الاعتماد على الـwebhook وحده بلا عامل ومطابقة | رسالة ضائعة = خصم مجهول للأبد. العامل + `getCharge` + المطابقة اليومية. |
| الخصم الأسبوعي المجمَّع | ضد نصّ العقد وM4 ويؤجل اكتشاف فشل البطاقة أسبوعاً؛ لكنه أرخص برسوم المزوّد — **سؤال A5** يبقى مفتوحاً. |
| `price_book` طويل الشكل (صف لكل مفتاح سعر) | يهجّر الصفوف العريضة التي تحرسها `040_pricing.sql` ويتقاطع مع تعديل 0007 لسعر `deep`. نبقى عريضين ونضيف أعمدة. |
| نقل `plans.overage_price` إلى `price_book` | يفكّ ارتباطه ببقية خصائص الباقة؛ العرض `published_rates` يوحّد القراءة دون نسخ. |
| رصيد مخزَّن بعمود على `organizations` | نسخة ثانية تنحرف؛ المشتقّ من القيد المضاف فقط. |
| PDF يُولَّد عند كل طلب | يختلف مستند ضريبي صدر عن مستند يُنزَّل لاحقاً حين يتغير القالب/الخط؛ التخزين مرة واحدة من لقطة ثابتة. |
| حظر المهام بمشغّل على جدول `bookings` | المزامنة لا تفشل لأن المضيف متأخر؛ نريد حجزاً مسجَّلاً مُتخطّىً يُستأنف، لا إدراجاً مرفوضاً يكسر دورة المزامنة. |
| SDK المزوّد في `packages/core` | يربط النطاق النقي بشبكة وبيئة؛ `fetch` في محوّل خارجي والمنفذ هو العقد. |
| تسوية فرق السعر بعد التحصيل (خصم إضافي أو رفع صامت) | رفع بعد تحصيل = خصم جديد بلا موافقة المضيف، وخفضه له مسار قائم (إشعار دائن)؛ الرفض لا يخلق مساراً ثانياً. |
| إبقاء `task_cancellation_charges` لرسم الانتظار | رسمان لحقيقة واحدة (الجدول + عمود السعر)؛ الانتظار عمود على المهمة يكتبه كاتب واحد. |
| بوابة الدفع في `fn_offer_task`/`fn_accept_offer` | الدالتان في مسار الشريك؛ نقطة الاختناق الصحيحة `fn_dispatch_begin` (D-6) وحالة انتظار لا تصعيد. |
| تعديل الفحص ④ في 060 إلى قائمة سماح لـ`ops` | يُبقي الاستثناء دائماً (D-16)؛ الحلّ منح لكل صف في `fn_bill_invoice`. |
| إلغاء المهام الجارية عند الحظر | يعاقب الشريك والعامل على تقصير المضيف؛ نصّ العقد صريح. |

## 16. المخاطر وما يُنقل إلى تغييرات أخرى

ترتيب الملفات والدوال المشتركة (05 §2): `030` 0007 ← **0017** ← 0018 · `040` 0007 ← 0011 ← **0017** ← 0018 ·
`fn_resolve_dispute`: 0007 ← 0014 ← **0017** (الإشعار الدائن؛ بعد 0014 لا قبله) · `fn_cancel_task`: إصلاح `NULL` ←
0008 ← 0007 ← **0017** · `fn_create_manual_task`: 0007 ← 0016 ← **0017** · pgTAP **056–059** (أربعة ملفات:
056 طرق الدفع والبوابة والرصيد · 057 الخصم والمحاولات والحظر والـwebhook · 058 الترقيم والـQR والإشعار الدائن
وعدم التعديل وعدم الحضور والانجراف · 059 **مولَّد بالكامل** من `*.vectors.json`: السلّم وتكافؤ التسعير).

| الخطر/التبعية | التغيير | الإجراء |
|---|---|---|
| بوابة الدفع في `fn_dispatch_begin` (حالة `awaiting_payment_method`) + معامل تجاوز العمليات | 0008 | 0008 مالك الدالة؛ 0017 يملك المنطق `fn_task_payment_gate`. يُثبَّت التوقيع بين التغييرين قبل التنفيذ. |
| حارس الإنشاء في `fn_recompute_task_for_booking` | 0007 | الاسم الفعلي للدالة؛ لو أعاد 0007 تسميتها يُكيَّف الاستدعاء. |
| `fn_task_price_components` تتوسّع بأعمدة `season/linen/waiting` | 0007 ← 0017 ← 0018 | `drop`+`create` في كل حلقة (§12.1) وتأكيد `to_regprocedure` للقديمة. |
| `fn_task_kit_charged_halalas` | 0018 (0011 يؤكّد التسليم) | 0017 يستهلكها فقط (§7.1). |
| أحداث الانتظار `guest_present`/`guest_left_after_wait` | 0011 (D-14) | `fn_task_wait_minutes` مكان واحد للتعديل. |
| خطوة البطاقة الاختيارية في الإعداد + شريط «بانتظار وسيلة دفع» في «اليوم» | 0015، 0016 | تحيل إلى قسم الدفع هنا؛ لا منطق دفع عندهما. |
| زر «تجاوز بوابة الدفع» وتحديث اختبارات السلّم وحذف `ops/cancellation-tier.ts` | 0014 | 0014 يستهلك `fn_ops_waive_payment_gate` و`fn_cancellation_fee`/`cancellation.ts` ويحدّث اختباراته (بند في tasks). |
| زوال إعفاء `ops` من حارس الأعمدة بعد `fn_bill_invoice` الجديدة | 0014، Guardian | §8.5؛ لا تعديل للفحص ④. |
| قوالب `charge_failed` `billing_blocked` `invoice_issued` `no_show_credit` | 0013 | تسجَّل في السجل بوسم `notif-emits` (§10). |
| تعديل 041 §7 (إلغاء وإعادة إصدار w3-01) | Guardian | الاختبار يُعدَّل أولاً؛ `void` لم يعد ممكناً لمُرقَّمة. |
| `transfer`/تقسيم المزوّد، تسوية الشريك، نصيب الشريك من رسمي الانتظار والإلغاء (85%) | 0018 | يستهلك `payments.status` و`task_cancellation_charges` و`price_waiting_halalas`. |
| تحرير الأسعار من الكونسول | الكونسول | `fn_publish_price` + runbook. |
| مطابقة بلا كشف المزوّد | المحوّل الحقيقي | مطابقة داخلية الآن. |
