# design — 0018 تحويلات الشركاء والحقائب والدفتر

هنا تعيش آلية التنفيذ: أسماء الجداول والدوال والأعمدة والخوارزميات — وكلها ممنوعة في
`spec.md`. المواصفات تصف **ماذا يُلاحَظ**؛ هذا الملف يصف **كيف**، ولماذا لا غيره.

> **المرجع الملزم:** `docs/product/05-mvp-change-review.md` (القرارات D-1…D-17، جدول الملكية،
> أرقام الملفات). يُحال إليه بالرقم ولا يُكرَّر نصّه هنا.
> **نطاق الحقيقة:** كل ما يخصّ المال يُحسب ويُحفظ في **قاعدة البيانات** (دوال RPC + قيود)،
> لا في التطبيق؛ والتطبيق يستدعي المزوّد فقط. ولا اتصال بالنسخة الحيّة من هذا التغيير
> (`AGENTS.md` → «اسأل أولاً»؛ المنسّق يطبّق ويقيس بعد كل موجة — القاعدة 23).

## 0. القرارات في سطور

| # | القرار | الموضع |
|---|---|---|
| 1 | نصيب الشريك = `نسبة × صافي (base + urgent + season)`، بنصف-أعلى مرة واحدة على المجموع، **بلا الحقيبة**؛ الملاءات (1200 ثابتة) والانتظار (85%) سطران مستقلان؛ صيغة واحدة في core وSQL (D-2) | §1 |
| 2 | الأسعار الحيّة هي العقد (D-1): استوديو 7000 · 1br 8000 · 2br 9000 · 3br 11000 · استعجال 3000 · حقيبة أساسية 2500 · موسّعة 3500 (مؤقتة) | §1، §7 |
| 3 | الكشف **مُخزَّن** بأسطره ولا يُحسب عند القراءة؛ ثابت بعد الإغلاق | §2، §3 |
| 4 | الأهلية: مسعَّرة (لا `unpriced`) + سطر فاتورة مسجَّل + شريك شبكة | §3 |
| 5 | الأسبوع الاثنين–الأحد بتوقيت الرياض، الإغلاق الاثنين 08:00 بهوية `system:cron:payouts-close` | §3 |
| 6 | رسم الإلغاء المتأخر يُقاسم الشريك بـ85% موحَّدة (D-3)؛ الخصم الجزئي للمضيف تتحمّله FoumN | §3 |
| 7 | التحويل عبر `PaymentProvider` (من 0017) + ثلاث عمليات؛ المحوّل الوهمي أولاً | §5 |
| 8 | `provider_account_ref` يُدخله `ops` عبر `fn_ops_update_partner` (0014)؛ 0018 يُفرج عن الحجز فقط | §4، §5 |
| 9 | الدفتر إلحاقي بقيود قاعدة؛ الرصيد عرض/دالة لا عمود؛ الخصم عبر `fn_consume_task_kit` يستدعيها 0011 | §7 |
| 10 | ثلاث شاشات Stitch + قسم «تحويلات متعثرة» في `ops/partners` (يملكه 0014) | §9 |
| 11 | الباقات الشهرية خارج الـMVP (D-5): لا مسار أساس خاص بها هنا | §1 |

## 1. «نصيب الشريك»: ثلاث نسخ متباعدة اليوم (القاعدة 21)

قراءة الكود أظهرت أن الرقم نفسه يُحسب في ثلاثة مواضع بثلاث صيغ مختلفة:

| الموضع | الصيغة | الخلل |
|---|---|---|
| `packages/core/src/pricing/price-book.ts` `splitPartnerShare` + `PARTNER_SHARE_RATE = 0.85` | `round(صافي × 0.85)` **لكل سطر** (بما فيه الحقيبة والملاءات) | يمنح الشريك 85% من الحقيبة التي تشتريها FoumN وتسلّمها |
| `sql/011` `fn_task_partner_share_halalas` | `floor(price_total × partner_share_pct / 100)` | يطبّق النسبة على **الإجمالي شاملاً الضريبة والحقيبة**، ويقتطع الكسر |
| `sql/030` `fn_price_turnover_task` | `v_share := 70` ثابتاً حرفياً حين لا باقة (`TODO(M2)`) | الوثيقة تقول 85 — فمهام الدفع-عند-الطلب تُثبَّت على 70 |

على الأسعار الحيّة: مهمة `studio` بـ7000 هللة تُعطي الشريك اليوم 4900 من SQL (70% من
الإجمالي) و5174 من core — والصحيح بالوثيقة (`85% من الصافي`) هو الثاني.

### القرار: صيغة واحدة، ومصدر النسبة صف منشور

```
cleaning_gross  = partner_basis_halalas            -- base + urgent + season، شامل الضريبة، بلا الحقيبة
vat             = round(cleaning_gross × 15 / 115) -- كما fn_rederive_invoice_totals (نصف-بعيداً-عن-الصفر)
net             = cleaning_gross − vat
partner_share   = floor((net × share_pct + 50) / 100)   -- نصف-أعلى، أعداد صحيحة فقط
foumn_margin    = net − partner_share
```

الأمثلة المحسوبة (الأسعار الحيّة؛ تُعاد إلى المتجهات في `070`/`094`):

| الحالة | الأساس | vat | net | النصيب | الهامش |
|---|---|---|---|---|---|
| `studio` 7000 | 7000 | 913 | 6087 | **5174** | 913 |
| `studio` 7000 + استعجال 3000 + حقيبة 2500 (إجمالي 12500) | 10000 | 1304 | 8696 | **7392** | 1304 |
| `1br` 8000 + استعجال 3000 | 11000 | 1435 | 9565 | **8130** (لكل مكوّن: 5913+2218 = 8131) | 1435 |
| رسم انتظار 1000 (سطر مستقل) | 1000 | 130 | 870 | **740** | 130 |
| رسم إلغاء 2500 (سطر مستقل) | 2500 | 326 | 2174 | **1848** | 326 |
| ملاءات `partner_laundry` 1500 | — | — | — | **1200 ثابتة** | — |

- **التقريب مرة واحدة على المجموع** (أساس التنظيف)، فهو أبسط وأعدل من تقريب كل مكوّن.
- **لا عائمة (float):** الصيغة أعداد صحيحة. تكافؤ الضريبة بين core (`gross/1.15`) وSQL
  (`gross×15/115`): الكسور من مضاعفات 1/23 فلا يقع نصف مكسور أبداً.
- **الملاءات:** `price_book.linen_partner_share_halalas` (1200 افتراضياً) إعداد منشور ثابت
  المبلغ (لا نسبة)، يُدفع سطراً مستقلاً حين `price_linen_halalas > 0` على المهمة.
- **الانتظار والإلغاء:** يقرآن مبلغ الرسم المسجَّل على المضيف (`task_extra_charges` و
  `invoice_lines.line_kind` من 0017) ويطبّقان الصيغة نفسها على صافيه.
- **الباقات (D-5):** خارج الـMVP؛ أعمدة/مسارات `plan_*` القائمة تبقى بلا واجهة ولا أساس خاص —
  `price_basis` عمود 0007 يحدّد المسار، و0018 لا يضيف صيغة لـ`plan_*` (مهمة باقة بأساس 0 تنتج
  نصيباً 0 ويُنبَّه عليها حتى تقرّر 0007).

### الأساس المُثبَّت على المهمة: `partner_basis_halalas`

عمود `turnover_tasks.partner_basis_halalas` (شامل الضريبة، `check >= 0`) = `price_base +
price_urgent_fee + price_season` (أسماء `price_season_halalas` و`price_linen_halalas` من 0017).
**من يكتبه:** تعيد كتابته **كل** دالة تغيّر `price_base` (0007 `fn_reprice_unpriced_task`
و`fn_task_price_components`، و0014 `fn_ops_set_task_price`) — 0018 يملك الصيغة والعمود والقيد
فقط:

- **قيد مشغّل مؤجَّل** على `turnover_tasks` (insert/update) يتحقق من
  `partner_basis_halalas = price_base + price_urgent + price_season` لكل مهمة `price_basis`
  فيها ليس `unpriced`؛ وحارس «الشريك الخاص» (`price_basis = 'private_partner'`) أساسه 0.
  هذا الحارس يمنع أي دالة (حالية أو مستقبلية) من تغيير السعر وترك الأساس قديماً.
- **سحب القراءة:** `partner_basis_halalas` و`price_book.partner_share_pct` و
  `price_book.linen_partner_share_halalas` تُسحب من `foumn_app` لكل دور غير `ops`
  (القسم 6 من 011). يُثبَّت **اختبار كتالوجي** (يتبع جدول الملكية، صف حارس الأعمدة): أي عمود
  يطابق `price_%` أو `%basis%` أو `partner_share%` في `turnover_tasks` وكل عمود حسّاس في
  `price_book` لا يقرؤه `foumn_app` — بدور الشريك والعامل والمضيف.
- ترحيل الصفوف القائمة: `partner_basis_halalas := price_base + price_urgent` (بيانات البذر تُمسح
  في M5).

`price_book.partner_share_pct smallint not null default 85` (قيد 0..100) يحلّ محلّ الثابت `70`؛
ويُثبَّت على `turnover_tasks.partner_share_pct` عند الإنشاء. **لا افتراض صامت:** صف سعر بلا نسبة
⇒ `raise` يسمّي الإعداد الناقص.

### التنسيق مع 0007 و0014 و0017

- 0007 يملك `fn_price_base` و`fn_task_price_components` و`fn_reprice_unpriced_task` (0018 يستهلك
  مكوّناتها ولا يعدّل `fn_price_turnover_task` إلا في سطر مصدر النسبة بعد نسخة 0007).
- 0014 `fn_ops_set_task_price` يكتب الأساس بالصيغة نفسها (يُدرَج بند في تغييره عبر `/opsx:update`).
- 0017 يملك سطر الفاتورة وسلّم الإلغاء (`fn_cancellation_fee`، `task_extra_charges`) ويستهلك
  `fn_task_kit_charged_halalas` من 0018.

### الحراس (النسخة الثانية تسمّي حارسها)

| النسخة | الحارس |
|---|---|
| `partnerShareHalalas()` في core ⇄ `fn_partner_share_halalas()` في SQL | **متجهات تكافؤ**: كتلة معلَّمة بين `-- VECTORS:BEGIN` و`-- VECTORS:END` في `094_partner_share_and_statements.sql`، واختبار vitest في core **يقرأ الملف ويُخرج الكتلة** ويقارن كل صف بمخرج core |
| `fn_task_partner_share_halalas` (011) ⇄ الدالة الجديدة | الأولى تستدعي الثانية فقط، وتأكيد pgTAP على المتجهات نفسها |
| `quoteTask.totalPartnerShareHalalas` ⇄ الدالة النقية | `quoteTask` يستدعيها على (تنظيف+عاجل+موسم)؛ الحقيبة نصيبها صفر؛ الملاءات 1200 ثابتة — اختبار core |
| `PARTNER_SHARE_RATE` (core) ⇄ صفوف `price_book` | اختبار بذر يقارن القيمة المبذورة بالثابت (قيمة بذر لا مصدر تشغيل) |
| `partner_basis_halalas` ⇄ مكوّنات السعر | قيد المشغّل المؤجَّل أعلاه + pgTAP على كل مسار تسعير/إعادة تسعير |
| `fn_riyadh_week_start` (SQL) ⇄ أسبوع الفاتورة ⇄ `time/riyadh.ts` | pgTAP يقارن حدود (الأحد 23:59:59 والاثنين 00:00:00) بما تولّده الفاتورة؛ vitest بالحدود نفسها |
| `KIT_GROSS_HALALAS` (core) ⇄ `kits.price_halalas` | اختبار بذر يفشل عند أي انحراف (§7) |

## 2. نموذج البيانات

### جداول وأعمدة جديدة

| الكيان | التغيير |
|---|---|
| `partner_payout_lines` (جديد) | `id` · `payout_id` (FK restrict) · `partner_id` · `task_id` null · `related_task_id` null · `kind` ∈ {`task_share`,`linen_share`,`waiting_share`,`cancellation_share`,`reclean_credit`,`reclean_deduction`,`carry_forward`,`manual_adjustment`} · `attributed_at` · `basis_gross_halalas` · `basis_net_halalas` · `share_pct` · `amount_halalas` (موقّع) · `reason` · `actor_id` · `source_payout_id` · `created_at` |
| قيود الأسطر | `unique (task_id, kind) where task_id is not null` (كل نوع لمهمة يُدفع مرة) · `unique (source_payout_id) where kind='carry_forward'` · `check` الإشارة حسب النوع (الإضافات ≥ 0، `reclean_deduction`/`carry_forward` ≤ 0) · `manual_adjustment` يتطلّب `reason` غير فارغ و`actor_id` |
| `partner_payout_adjustments` (جديد) | تعديلات يدوية معلّقة: `partner_id` · `amount_halalas` · `reason` · `actor_id` · `applied_line_id` — تُستهلك عند الإغلاق التالي |
| `partner_payouts` (+أعمدة) | `closed_at` · `transfer_required boolean` · `hold_reason` ∈ {null,`no_payout_account`} · `failure_reason` · `attempts` · `confirmed_amount_halalas` · `shortfall_halalas` |
| `partners` (+عمود) | `provider_account_ref text null` — معرّف معتم عند المزوّد، **لا IBAN ولا بيانات مصرفية**؛ يُكتب عبر `fn_ops_update_partner` (0014) |
| `turnover_tasks` (+عمود) | `partner_basis_halalas integer not null default 0` (§1) |
| `price_book` (+عمودان) | `partner_share_pct smallint not null default 85` · `linen_partner_share_halalas integer not null default 1200` — كلاهما مسحوب القراءة عن غير `ops` |
| `task_kit_usage` (+عمود/قيد) | `outcome` ∈ {`placed`,`unavailable`} · `unique (task_id)` |
| `kit_deliveries` (+أعمدة) | `receipt_status` ∈ {`awaiting`,`received`,`contested`} · `received_quantity` · `received_at` · `received_by` · `followup_closed_at/by/reason` · `ledger_entry_id` |
| `inventory_ledger` (+عمود/قيود) | `delivery_id` null · FK `partner_id` من `cascade` إلى `restrict` و`task_id` من `set null` إلى `restrict` · `unique (task_id) where reason='task'` · `check` السبب: `adjustment` يتطلّب `note` غير فارغ و`actor_id`، `delivery` يتطلّب `delivery_id` (`NOT VALID` ثم `VALIDATE` بعد مسح البذر) |

**الكشف المُخزَّن لا العرض المحسوب:** كشف يُحسب عند القراءة يتغيّر بتغيّر النسبة أو تصحيح مهمة
لاحقاً، فيتوقف عن كونه سجلاً. الأسطر تُكتب مرة عند الإغلاق وتُحرَس بمشغّل يرفض
`UPDATE/DELETE` (نمط `task_events` القائم).

**حارس المطابقة:** الثابت `amount_halalas − shortfall_halalas = Σ lines` على كل كشف، مفروض بـ
**قيد مشغّل مؤجَّل** (`DEFERRABLE INITIALLY DEFERRED`) على `partner_payouts` وعلى إدراج
`partner_payout_lines`، فلا مسار يستطيع الالتزام بكشف مجموعه لا يساوي أسطره. يدعمه عرض
`partner_payout_reconciliation` (مجموع الأسطر ⇄ المبلغ ⇄ المؤكَّد من المزوّد).

## 3. مهمة التسوية الأسبوعية

### الأسبوع والتوقيت

- أسبوع **الاثنين 00:00 ← الاثنين التالي 00:00 (نصف مفتوح) بتوقيت Asia/Riyadh**، نفسه أسبوع
  `fn_get_or_create_weekly_invoice` (ISO)؛ يبقى تعريف واحد للأسبوع في النظام. الإغلاق صباح
  الاثنين هو أول لحظة عمل بعد انتهاء الأسبوع (الأحد 23:59) في يوم عمل مصرفي. (تقويم العرض في
  0016 يبدأ الأحد — عرض فقط؛ جدول القيم الموحَّدة في المراجعة.)
- `period_start` = الاثنين، `period_end` = الأحد؛ المفتاح الفريد القائم `(partner_id,
  period_start, period_end)` حاجز التكرار.
- `pg_cron` يعمل بـUTC على BaaS: الاثنين 08:00 رياض = **الاثنين 05:00 UTC** ⇒ `0 5 * * 1`.
  (الفاتورة تصدر الاثنين 05:00 بحسب 0017 — الكشف بعدها بثلاث ساعات.)

### الأهلية (الشروط كلها معاً)

سطر `task_share` لمهمة في الأسبوع W لشريك P:
1. `partner_id = P` و`partners.type = 'network'` (الخاص مستبعد — §8).
2. `kind in ('turnover','deep','manual')`، وحالتها الحالية `verified` أو `billed`.
3. **`price_basis <> 'unpriced'`** (حسب تسليم 0007: وإلا دُفع للشريك عن مهمة لم تُسعَّر).
4. **سطر فاتورة مسجَّل** للمهمة على المضيف (`invoice_lines` بـ`task_id` ونوع `task`).
5. لحظة الاستحقاق `attributed_at = greatest(آخر حدث verified في task_events, created_at لسطر
   الفاتورة)` داخل `[W, W+7)` — فمهمة اعتُمدت في W1 وسُعِّرت في W3 تدخل W3.
6. لا سطر `task_share` موجود لها (`unique (task_id, kind)`).

المتنازع عليها (`disputed`) تفشل الشرط 2 فتُرحَّل طبيعياً؛ تظهر في الشاشة تحت «مرحَّلة»
باستعلام حالتها الراهنة (لا علامة مخزَّنة).

**أنواع الأسطر الأخرى:**
- `linen_share`: مهمة مؤهّلة (1–6) و`price_linen_halalas > 0` ⇒ سطر ثابت
  `linen_partner_share_halalas`.
- `waiting_share`: رسم انتظار مسجَّل (`task_extra_charges.kind='waiting_fee'`) بسطر فاتورة، على مهمة
  مؤهّلة ⇒ 85% من صافيه.
- `cancellation_share` (D-3): مهمة `cancelled` لها `partner_id` (قُبلت)، شريكها شبكة، ورسم إلغاء
  مسجَّل بسطر فاتورة (`line_kind='cancellation_fee'`، ومن 0017 `fn_cancellation_fee`) ⇒ 85%
  موحَّدة من صافي الرسم (يشمل «سعر التنظيف كاملاً» بعد «في الطريق»: الحقيبة غير داخلة في الرسم
  فتُستبعد). مُلغاة قبل القبول (`partner_id` فارغ حتى القبول — 0008) أو بلا رسم ⇒ لا سطر.
  `attributed_at` = أحدث لحظتي الإلغاء وتسجيل سطر الرسم.

### `reclean` على حساب الشريك المقصّر

`fn_resolve_dispute` (020 ← 0007 `partner_fault` ← 0014 ← 0017) ينشئ مهمة `reclean` بأسعار صفر
ونسبة صفر ويحتفظ بالأصل `verified`. القاعدة:

- عند بلوغ `reclean` حالة `verified`: `S` = نصيب **المهمة الأصل** بالدالة نفسها من أساسها
  ونسبتها المثبَّتين على الأصل.
- `reclean_credit = +S` في كشف **المنفِّذ** (`child.partner_id`)، و`reclean_deduction = −S` في
  كشف **المقصّر** (`parent.partner_id`)، كلاهما بـ`task_id = الطفل` و`related_task_id = الأصل`.
- منفِّذ = مقصّر ⇒ يتعادل السطران في كشف واحد؛ منفِّذ ≠ مقصّر ⇒ المقصّر يخسر نصيب الأصل والمنفِّذ
  يربحه. تكلفة FoumN ثابتة `S` في الحالتين. لا سطر فاتورة للمضيف (أساس الطفل 0) — شرط 4 لا ينطبق
  على `reclean` (يُستثنى صراحةً).
- توجيه `reclean` إلى المقصّر نفسه تلقائياً (`primary_partner`) مملوك لـ0014/0008 وخارج هذا
  التغيير (المراجعة §5).

### الخصم الجزئي للمضيف

`partial_credit` (إشعار دائن 0017) **تتحمّله FoumN**: لا ينقص نصيب الشريك ولا يظهر في كشفه.
(قرار منسّق D-قائم؛ البديل «خصم بنسبة النصيب» مرفوض لحماية H5.)

### الإغلاق (دالة واحدة، معاملة واحدة، قفل عام)

`fn_close_partner_payout_week(p_week_start date default null)` — `security definer`، تقبل `ops`
فقط؛ المسار الآلي يفتح معاملة بهوية `ops` ومعرّف فاعل **`system:cron:payouts-close`**:

```
1. week := coalesce(p_week_start, الاثنين السابق للحظة الآن بتوقيت الرياض)   -- مرفوض إن لم يكن اثنين
2. pg_advisory_xact_lock(مفتاح ثابت للإغلاق)                                  -- تشغيلان متزامنان يتسلسلان
3. المرشَّحون = شركاء الشبكة الذين لهم سطر مؤهّل (أي نوع) أو ترحيل أو تعديل معلّق، وليس لهم كشف
   لهذه الفترة (من لهم كشف يُتخطّى كلياً)
4. لكل مرشَّح: insert partner_payouts (المبلغ 0 مؤقتاً) ... on conflict (partner_id, period) do nothing
5. الأسطر: task_share · linen_share · waiting_share · cancellation_share · زوج
   reclean_credit/reclean_deduction (قد يقع في كشف شريك آخر من المرشَّحين) · carry_forward للكشف
   السابق ذي shortfall > 0 غير المرحَّل · manual_adjustment لكل تعديل معلّق (ثم applied_line_id)
   -- كلها on conflict do nothing
6. لكل كشف: total := Σ lines
     total > 0 → amount := total, transfer_required := true, status := pending,
                 hold_reason := (provider_account_ref is null ? 'no_payout_account' : null)
     total ≤ 0 → amount := 0, shortfall := −total, transfer_required := false, status := succeeded
7. أدرج الإشعارات (§ 4) في الصندوق الصادر بوسم notif-emits
```

- **جسم قابل للاختبار + غلاف جدولة** (قاعدة سجل 060): الدالة تُختبر بدور التطبيق مباشرةً، والمسار
  `/api/cron/payouts-close` غلاف رقيق يفتح الهوية `system:cron:payouts-close` ويستدعيها؛ يُسجَّل في
  سجل الجدولة `(name, schedule, kind, target)` الذي يملكه Guardian، ويقرؤه اختبار 050 لا بعدّ
  رقم.
- **Idempotent:** إعادة التشغيل لا تضيف سطراً ولا كشفاً. أسبوع قديم يدوياً للعمليات فقط ويُسجَّل
  في `audit_log`.
- كشف **موجود** لا تُضاف إليه أسطر بعد إغلاقه؛ المجموع المؤجَّل يلتقط أي خلل في ترتيب الخطوات.
- كشف صفري يخرج `succeeded` بلا `provider_ref` وبلا `paid_at`، وتُظهره الواجهة «مغلق بلا تحويل».

### آلة حالات الكشف

```
                   total ≤ 0
   (إغلاق) ─────────────────────► succeeded[transfer_required=false]   « مغلق بلا تحويل »
      │ total > 0
      ▼
   pending ──hold_reason=no_payout_account──► pending[محجوز] ──ops: تسجيل الحساب (0014)──► pending
      │ route payouts-submit: createPartnerTransfer ok
      ▼
   processing ──webhook succeeded / poll──► succeeded  « مدفوع »
      │
      └─webhook failed / rejected──► failed ──ops: إعادة المحاولة──► processing   (attempts+1)
```

`refunded` لا يُستعمل (ارتداد بنكي بعد النجاح — سؤال 6). الانتقال **عبر RPC فقط**
(`fn_payout_mark_submitted`، `fn_payout_apply_provider_event`، `fn_payout_retry`،
`fn_payout_refresh_holds`) ومشغّل يمنع التراجع من `succeeded`.

### مسارات التنفيذ الآلي

| المسار | الجدولة (UTC) | الوظيفة |
|---|---|---|
| `/api/cron/payouts-close` | `0 5 * * 1` | يستدعي `fn_close_partner_payout_week` ثم يشغّل إرسال التحويلات |
| `/api/cron/payouts-submit` | `*/15 * * * *` | يستدعي `fn_payout_refresh_holds()` (يفرج عن محجوز صار لشريكه حساب)؛ يلتقط `pending` غير المحجوز فيرسل `createPartnerTransfer` ثم `fn_payout_mark_submitted`؛ ويستعلم `getTransfer` عن `processing` أقدم من 6 ساعات؛ وينبّه `ops` على `processing` > 72 ساعة |

المسارات مطابقة لشرط `fn_cron_assert_configured`، وتفشل **بصوت** إن لم يُهيَّأ الأساس/السر. فشل
شبكة أثناء الإرسال يترك الكشف `pending` فيلتقطه التشغيل التالي بنفس مفتاح العملية. لا كتابة على
`partners` من 0018 إطلاقاً: الإفراج يكتب `partner_payouts` فقط.

## 4. الأمان وRLS

بنود H5 لكل سياسة نبدّلها (سبب مكتوب في تعليق السياسة + إثبات بقاء الحالات في pgTAP: الإيجابي
والسلبي معاً، أي أن المسارات المشروعة السابقة ما زالت تعمل):

| السياسة القديمة | الجديدة | السبب | الإثبات |
|---|---|---|---|
| `partner_payouts_ops_all` | `select` لـ`ops` + كتابة عبر RPC فقط | الثابت 6: المال لا يُكتب مباشرة | `ops` تقرأ كل الكشوف؛ INSERT/UPDATE/DELETE مباشر يفشل؛ RPC تنجح؛ الشريك يرى كشوفه فقط |
| `inventory_ledger_ops_all` | `select` لـ`ops` + RPC | الإلحاقية | `ops` تقرأ الدفتر؛ التعديل المباشر يفشل؛ `fn_adjust_kit_stock` تنجح |
| `kit_deliveries_ops_all` | `select` + RPC | تتبّع الاستلام | كما سبق |
| `task_kit_usage_ops_all` | `select` + RPC | واحد لكل مهمة | كما سبق |

- `partner_payout_lines`: أعمدة الأساس والنسبة (`basis_gross_halalas`، `basis_net_halalas`،
  `share_pct`) **مسحوبة** من `foumn_app` بنمط 011 القسم 6، وتصل `ops` عبر عرض
  `ops_partner_payout_lines` بدالة تفحص الدور؛ الشريك يقرأ `partner_statement_lines` (المبلغ
  والنوع والتاريخ والوسم فقط).
- مشغّل `BEFORE UPDATE OR DELETE` على `inventory_ledger` و`partner_payout_lines` يرفع استثناء
  (حزام فوق سحب الامتيازات — القاعدة 20).
- كل دالة `security definer` بـ`set search_path = public, pg_temp` و`revoke execute ... from
  public` (⟨rev-06⟩)، ويُضاف اختبارا 031/060 الكتالوجيان (المراجعة §2.1) تلقائياً.
- `fn_consume_task_kit(p_task_id)` يقبل العامل المعيَّن على المهمة (هويته في `current_app_org()`
  كما في 011) و`ops`؛ ويرفض غيرهما.
- **الإشعارات المُدرجة** (الصفوف فقط؛ تُسجَّل القوالب في سجل 0013 بوسم `notif-emits` على الدالة
  المُدرِجة، D-4): واتساب للشريك `payout_sent` · `payout_failed` · `kit_delivery_recorded`؛
  `in_app` للعمليات فقط (لا صندوق وارد للشريك في الـMVP): `payout_held` ·
  `payout_discrepancy` · `kit_delivery_contested` · `kit_delivery_unconfirmed`. كبح التنبيهات
  المتكررة يرث آليات 0003.

## 5. واجهة المزوّد (`PaymentProvider` من 0017)

0017 يملك الواجهة والصندوق الدائم للويبهوك والتحقق من التوقيع. 0018 **يضيف** عمليات التحويل
فقط (الاسم النهائي يتبع ما يستقرّ عليه 0017 ولا يُفترض):

| العملية | الدخل | المخرج | ملاحظات |
|---|---|---|---|
| `createPartnerTransfer` | `{ idempotencyKey, partnerAccountRef, amountHalalas, currency:'SAR', statementId, description }` | `{ providerRef, state:'accepted'\|'rejected', reason? }` | المبلغ عدد صحيح بالهللة؛ المفتاح `payout:<payoutId>:a<attempt>` مشتق من العملية التجارية |
| `getTransfer` | `{ providerRef }` | `{ state:'processing'\|'succeeded'\|'failed', amountHalalas, reason? }` | للاستعلام الدوري **ولإعادة الجلب قبل الفعل** عند ويبهوك |
| `parseTransferWebhook` | `{ rawBody, signature }` | `{ eventId, type:'transfer.succeeded'\|'transfer.failed', providerRef, idempotencyKey, amountHalalas, reason? }` | يمرّ بالصندوق الدائم نفسه؛ التوقيع الفاشل ⇒ 400، فشل التخزين ⇒ 503 |

- **المفتاح والمحاولات:** الأولى `a1`. التحويل الفاشل يزيد `attempts` ويُنشئ مفتاحاً جديداً `a2`
  عندما تعيد `ops` المحاولة؛ **إعادة الإرسال بعد انقطاع الشبكة** تبقى بنفس المفتاح. حالة «الأول
  نجح متأخراً ثم أعادت `ops` المحاولة»: `a2` لا يُرسَل إلا بعد `getTransfer(a1)` يثبت أنه ليس
  `succeeded`؛ وإلا يُعلَّم الكشف مدفوعاً ولا يُرسَل شيء.
- **المحوّل الوهمي (`MockPaymentProvider`):** سلوكه من بادئة `provider_account_ref` (`mock_ok_`،
  `mock_fail_`، `mock_slow_`، `mock_dup_`) لاختبار حتمي: نجاح، رفض فوري، نجاح متأخر، حدث مرتين/خارج
  الترتيب. يُحقن بالتبعية. لا SDK ولا تبعية جديدة. **مقبس الاختبار (0019):** عنوان المزوّد
  الأساسي متغيّر بيئة اختبار يملكه هذا التغيير ليستعمل 0019 المحوّل الوهمي على النشر.
- **الحدّ بين القاعدة والتطبيق:** التطبيق يستدعي المزوّد ثم يكتب النتيجة عبر RPC؛ لا RPC تتصل
  بالشبكة.
- **المطابقة:** كل `succeeded` يخزّن `confirmed_amount_halalas`؛ `partner_payout_reconciliation`
  يُظهر أي كشف مجموع أسطره ≠ مبلغه ≠ المؤكَّد، وتُنبَّه عليه `ops`.
- رسوم المزوّد (~2.5%) تُخصم من هامش FoumN: مبلغ التحويل = مبلغ الكشف كاملاً.
- **حساب التحويل:** `ops` تُدخل `provider_account_ref` في `fn_ops_update_partner` (يُضاف المعامل
  `p_provider_account_ref` في تغيير 0014 — طلب تنسيق مسجَّل في tasks 5.3). 0018 لا يكتب
  `partners`.

## 6. Q3 — ما نفعله إن تأخّر

الافتراض الأساسي: واجهة + محوّل وهمي الآن، والحقيقي لاحقاً. **إن بلغنا M4 بلا مزوّد** فخيار
التجربة في ADR 0006 هو محوّل `ManualBankTransfer`: `createPartnerTransfer` لا يتصل بشيء؛ يضع
الكشف `processing` ويُظهره لـ`ops` في قائمة «بانتظار تأكيد يدوي»؛ تحوّل `ops` من البنك خارج النظام
ثم «تم التحويل» بمرجع بنكي وسبب ⇒ RPC تكتب `succeeded` بفاعل منسوب وسطر في `audit_log`.
**كلفته:** عبء أسبوعي يدوي، **ومرور مال الشريك عبر حساب FoumN** ما دام التحصيل عند Moyasar بلا
تقسيم (الموضع التنظيمي الذي يحذّر منه ADR 0006؛ مقبول للتجربة بـ20 وحدة فقط). IBAN الشركاء يبقى
خارج قاعدتنا. **لا يُعتمد افتراضاً:** يحتاج قرار المؤسس؛ وإن اعتُمد يُضاف بـ`/opsx:update`.

## 7. دفتر المخزون

### الإلحاقية والرصيد

- الرصيد **لا عمود له**: `fn_kit_balance(partner, kit) = coalesce(Σ delta, 0)` وعرض
  `partner_kit_balances` (`security_invoker`). قيد مشغّل مؤجَّل يتحقق عند كل إدراج أن الرصيد
  الناتج `>= 0` — **عند نقطة الاختناق** فلا دالة جديدة تتجاوزه (القاعدة 20).
- كل كتابة تأخذ `pg_advisory_xact_lock(hashtextextended(partner||kit))` قبل قراءة الرصيد؛ فتنافس
  عاملين على الحقيبة الأخيرة يُسلسَل.

### الدوال (RPC)

| الدالة | الدور | الفعل |
|---|---|---|
| `fn_consume_task_kit(task_id)` | العامل المعيَّن / ops | يحجز القفل؛ إن وُجد `task_kit_usage` للمهمة فيرجع بلا أثر؛ رصيد ≥ 1 ⇒ `placed` + سطر دفتر `-1` بسبب `task`؛ رصيد 0 ⇒ `unavailable` بلا سطر دفتر |
| `fn_record_kit_delivery(partner, kit, qty, note)` | ops | يُدرج `kit_deliveries` (`awaiting`) وسطر دفتر `+qty` بسبب `delivery` فوراً |
| `fn_confirm_kit_delivery(delivery, received_qty)` | partner_admin للشريك | يساوي المسجَّل ⇒ `received`؛ يخالفه ⇒ `contested`؛ **لا يغيّر الرصيد** |
| `fn_adjust_kit_stock(partner, kit, delta, reason)` | ops | سبب غير فارغ؛ سالب أكبر من الرصيد ⇒ يرفض بذكر الرصيد؛ يُكتب `audit_log` |
| `fn_close_kit_delivery_followup(delivery, reason)` | ops | يُغلق متابعة تسليم بسبب |
| `fn_task_kit_charged_halalas(task_id)` | داخلية (تستهلكها 0017) | `price_kit` عند `placed`، 0 غير ذلك |

**نقطة التماس مع 0011 (جدول الملكية، الترتيب 0011 ← 0018 ← 0017):** عملية `confirm_kit` في
0011 تسجّل صورة المرحلة `kit` ثم تستدعي `fn_consume_task_kit`؛ 0011 يحذف المشغّل القديم
`trg_turnover_tasks_kit_consumption`/`fn_task_kit_consumption` (الخصم عند `completed` بلا صورة،
مخالف لـ`task-execution`). ملف 0018 `083_kit_stock_ledger.sql` يتضمن `drop trigger if exists`
و`drop function if exists` كذلك **idempotent** أياً سبق الآخر، والحارس اختبار pgTAP أن إكمال مهمة
بلا تأكيد لا يكتب أي سطر دفتر، وأن `to_regprocedure('fn_task_kit_consumption()') is null`.

### تنبيه النقص

`fn_inventory_low_stock_check` (040) يبقى بمنطق «العبور» وكبح 24 ساعة (⟨inv-01⟩ و0003)، لكن
`v_threshold := 7` يُستبدل بـ`fn_kit_weekly_consumption(partner, kit)`:

```
history_days := الأيام منذ أول سطر بسبب task لهذا (الشريك، الصنف)
إن history_days < 14 أو الاستهلاك صفر → 7
وإلا → ceil( Σ(−delta) للسبب task خلال آخر 28 يوماً (بتوقيت الرياض) ÷ 4 )
```

الافتراضي 7 ثابت واحد في SQL. «الأيام المتبقية» = `balance ÷ (weekly ÷ 7)` تُحسب في الاستعلام.

### قوالب الحقائب (بيانات لا كود)

كل قالب = صف `kits` لكل (فئة × نوع وحدة) = **8 صفوف**، السعر ثابت للفئة: **أساسية 2500،
موسّعة 3500 هللة** (D-1: الصفوف الحيّة هي العقد؛ الموسّعة مؤقتة وتُراجَع بعد W0 بتحديث صف لا
كود). `02-pricing.md` (1500/2300) وصف «ما قبل الأسبوع صفر» ويُحدَّث ليطابق. الكميات **قيم ابتدائية
افتراضية** (سؤال 5) كصفوف `kit_items`:

| البند | studio | 1br | 2br | 3br | الفئة |
|---|---|---|---|---|---|
| منشفة حمام (استخدام واحد) | 2 | 2 | 2 | 2 | أساسية |
| منشفة يد (استخدام واحد) | 2 | 2 | 2 | 2 | أساسية |
| صابون | 1 | 1 | 2 | 2 | أساسية |
| شامبو | 1 | 1 | 2 | 2 | أساسية |
| طقم أسنان | 2 | 2 | 2 | 2 | أساسية |
| ورق تواليت (لفة) | 2 | 2 | 3 | 4 | أساسية |
| كيس نفايات | 2 | 2 | 3 | 4 | أساسية |
| ماء (قارورة) | 4 | 4 | 4 | 4 | موسّعة (+) |
| قهوة / شاي / سكر (طقم) | 1 | 1 | 1 | 1 | موسّعة (+) |
| مناديل (علبة) | 1 | 1 | 2 | 2 | موسّعة (+) |

الحارس: اختبار بذر يقارن أسعار صفوف `kits` المبذورة بـ`KIT_GROSS_HALALAS` (تُحدَّث إلى
`{ basic: 2500, extended: 3500 }`)؛ وتسعير المهمة يقرأ `kits.price_halalas` (⟨price-02⟩). سعر
«الحقيبة العائلية 4500» القديم للـ3br **يُلغى** (السعر ثابت للفئة).

### الحقيبة والفاتورة

قاعدة 0018: مبلغ الحقيبة يدخل ما يُحصَّل من المضيف **فقط** إن وُجد `task_kit_usage.outcome =
'placed'`. `fn_task_kit_charged_halalas` تعيد `price_kit` أو 0؛ وبناء السطر (`price_total =
base+kit+urgent+season+linen+waiting`) **ملك 0017** بدالة 0007 `fn_task_price_components`. تأكيد
pgTAP هنا: 12500 ⇒ 10000 حين `unavailable` (ضريبة 1304 داخل 10000). التأكيد يسبق `verified` دائماً.

## 8. الشريك الخاص

- `partners.type = 'private'`: لا كشف ولا تحويل ولا أسطر (الأهلية 1) **مهما كان سعر التنظيف
  المخزَّن** على المهمة. (D-8: الفرد الخاص `worker` فقط وإسناده آلي؛ «بلا رسوم تنظيف» فرع في
  `fn_price_base` يملكه 0007 فيكون `price_base = 0` و`price_basis = 'private_partner'`.)
  اختبار pgTAP: مهمة `verified` لشريك خاص بأساس > 0 لا تنتج سطراً.
- المخزون يعمل كما للشبكة: تسلّم `ops` الحقائب للخاص، ويُخصم من رصيده، وتدخل الحقيبة فاتورة
  المضيف.

## 9. الشاشات (Stitch)

لا شاشة معتمدة اليوم؛ المجلدات الثلاثة فارغة. **لا تنفيذ قبل `spec.md` بحالة `approved`**.
المبادئ المشتركة: توكنز `--fn-*` فقط · الأرقام المالية `IBM Plex Mono` عبر `Money`/`Numeric`
(0009) وأدوات `@foumn/i18n` للتنسيق · خصائص منطقية · فاتح + داكن · 360px · أيقونات Lucide ·
`EmptyState` / `Skeleton` بشكل البيانات · **مكوّنات 0009 كما هي، لا استخراج ولا بناء مواز:**
`KitBadge` (للحقيبة حصراً)، `Banner`، `StatusPill`، `Dialog variant="drawer"`، `DataTable`
(`cardsBelow`/`density`)، `Field`.

**قاعدة V-1:** `kit` و`needs-attention` متطابقان لوناً في التوكنز، فالتمييز **بالأيقونة والنص
دائماً**: الحقيبة `PackageCheck` + «حقيبة» (`KitBadge`)؛ النقص `AlertTriangle` + «مخزون منخفض»
(نغمة `needs-attention`). لا يُستعمل `kit` لتحذير ولا يُتّكل على اللون وحده.

### `partner/inventory` — مخزون الحقائب

- **سؤال الثلاث ثوانٍ:** «هل يكفي مخزوني هذا الأسبوع؟»
- **البنية:** بطاقة لكل صنف (`KitBadge` + الرصيد + الاستهلاك الأسبوعي + الأيام المتبقية +
  علامة «مخزون منخفض»)؛ **شريط «تسليمات بانتظار تأكيدك» = `Banner`** (نغمة `active`)، وفيه
  الإجراء الأساسي الوحيد «تأكيد الاستلام» (الكمية مملوءة مسبقاً + خيار «الكمية مختلفة» في
  `Dialog`)؛ قائمة حركات لكل صنف (التاريخ، السبب، الكمية الموقّعة، الرصيد بعدها، نص السبب، رمز
  المهمة المختصر).
- **الحالات:** فارغة · تحميل (هياكل) · خطأ + إعادة محاولة (سطري) · منخفض · لا استهلاك (لا
  تقدير أيام) · تسليم متنازع عليه (قيد المراجعة).
- **المصدر:** `partner_kit_balances`، `inventory_ledger`، `kit_deliveries`.

### `partner/payouts` — التحويلات

- **سؤال الثلاث ثوانٍ:** «كم حُوِّل لي وما الذي ينقص؟»
- **البنية:** بطاقة «الأسبوع الجاري» (أعداد فقط)؛ قائمة الكشوف (الفترة، **`StatusPill`** للحالة،
  المبلغ، عدد المهام)؛ تفصيل الكشف: أسطر المهام، «ملاءات»، «انتظار»، «نصيب رسم إلغاء»، قسم
  «خصومات وإعادة تنظيف»، قسم «مرحَّلة» (بلا مبلغ ضمن المجموع)، المجموع، سبب الحجز/الفشل
  بالعربية البسيطة، **تصدير CSV** (إجراء أساسي لتصدير الكشف المفتوح).
- **نغمات `StatusPill` (خمس نغمات):** مغلق بلا تحويل = `scheduled` · بانتظار الإرسال = `scheduled`
  · محجوز = `needs-attention` · قيد التحويل = `active` · مدفوع = `done` · فاشل = `failed`؛ كلٌّ
  بنص + أيقونة.
- **الحالات:** فارغة (يشرح موعد الإغلاق) · تحميل · خطأ · محجوز · قيد التحويل · مدفوع · فاشل ·
  مغلق بلا تحويل (+ رصيد مرحَّل سالب يُشرح) · كشف بمئات الأسطر (ترقيم/«تحميل المزيد»).
- **التصدير:** CSV بـUTF-8 مع BOM، المبالغ بالريال بخانتين من الهللات بالأعداد الصحيحة، من خادم
  التطبيق بصلاحية الشريك؛ لا عمود أساس ولا نسبة ولا ضريبة.
- **المصدر:** `partner_payouts`، `partner_statement_lines` (العرض المقيَّد).

### `ops/kits` — حقائب العمليات

- **سؤال الثلاث ثوانٍ:** «من يوشك أن يخلص مخزونه، وما الذي يحتاج متابعتي؟»
- **البنية:** `DataTable` (الشريك × الصنف: رصيد، استهلاك، أيام متبقية، علامة نقص) مرتّب
  بالأقرب للنفاد؛ «تسليم» (الإجراء الأساسي الوحيد) و«تعديل» حواران (`Dialog`)؛ لسان «بحاجة
  متابعة»: تسليمات متنازع عليها/غير مؤكَّدة 72 ساعة، ومهام «لا حقيبة» لسبعة أيام؛ تفصيل دفتر
  الشريك والصنف بكل فاعل.
- **الحالات:** فارغة · تحميل · خطأ · رفض تعديل (سبب ناقص / أكبر من الرصيد برسالة تذكر الرصيد) ·
  نجاح بتأكيد ظاهر · 360px (بطاقات).
- **قسم «تحويلات متعثرة»** (محجوزة/فاشلة، إعادة محاولة) في `ops/partners` (يملكه 0014، يصحّحه
  0009 في خريطة الشاشات)؛ تسجيل حساب التحويل يتم في بيانات الشريك ذاتها.

### مسار الاعتماد

`design/stitch/<role>/<screen>/spec.md` من `_TEMPLATE` لكل شاشة ← مراجعة
`design-persona-walkthrough` («أحمد» للشاشتين الأوليين، وفريق العمليات للثالثة) ←
`design-ui-finish-gate-reviewer` ← `approved` ← `foumn-stitch-implementer` ← `implemented`.
بلا تصدير Stitch يُقبل `spec.md` عكسي مع لقطات معاينة حيّة دليلاً (V-7).

## 10. البدائل المرفوضة

| البديل | لماذا رُفض |
|---|---|
| عمود `balance` على جدول المخزون | ينحرف عن الدفتر عند أول مسار يتجاوزه؛ الاشتقاق لا ينحرف |
| الكشف عرضاً يُحسب عند القراءة | يتغيّر بالنسبة والتصحيحات فيتوقف عن كونه سجلاً |
| نصيب = نسبة × الإجمالي شاملاً الحقيبة (011 اليوم) | يدفع للشريك من الضريبة والحقيبة |
| تقريب كل مكوّن على حدة (core اليوم) | فارق هللة لكل مهمة ذات استعجال؛ تقريب واحد أبسط وأعدل |
| نصيب الملاءات والانتظار ضمن سطر المهمة | الملاءات تقسيم ثابت 1200/1500 لا 85%؛ فصلها يُبقي الصيغتين بسيطتين (D-2) |
| تعويض الإلغاء 20/25 | D-3: 85% موحَّدة، نسخة واحدة من السلّم عند 0017 |
| تحويل لكل مهمة عند `verified` | آلاف تحويلات صغيرة بكلفة مزوّد لكل واحد ومطابقة مستحيلة |
| الدفع عند `completed` | ينقض شرط U11 (المعتمد حصراً) |
| أسبوع الأحد–السبت أو إغلاق الأحد | يُنتج تعريفين للأسبوع، وإغلاق الأحد يسبق انتهاء أسبوع ISO |
| إعادة محاولة آلية للتحويل الفاشل | الفشل غالباً بيانات حساب لا عطل عابر؛ تظهر لـ`ops` فوراً |
| `fn_register_partner_payout_account` من 0018 | يكتب `partners` (ملك 0014) ويعيد مشكلة D-16؛ الإفراج عن الحجز بقراءة فقط |
| تحويل بنكي يدوي افتراضاً | يضع مال الشريك على حساب FoumN؛ خيار تجربة بقرار مكتوب (§6) |
| ائتمان الدفتر بعد تأكيد الشريك فقط | شريك لا يضغط ⇒ مخزون موجود يعطي «لا حقيبة»؛ الإقرار لا الشرط |
| إبقاء `ops_all` على الدفتر ومنع التعديل بمشغّل فقط | طبقة واحدة؛ الثابت 6 يطلب الكتابة عبر RPC |
| إبقاء الخصم عند `completed` | يخالف `task-execution` ويخصم من حقيبة لم توضع |
| استخراج `KitBadge` من `TaskCard` هنا | 0009 يملكه (V-3)؛ بناء موازٍ يكرّر المكوّن |

## 11. مخاطر وأسئلة مفتوحة

| # | السؤال / الخطر | الافتراض | يحسمه |
|---|---|---|---|
| 1 | **Q3** مزوّد الدفع | واجهة + محوّل وهمي؛ الحقيقي لاحقاً (§5، §6) | المؤسس / W0 |
| 2 | الخصم الجزئي للمضيف | تتحمّله FoumN؛ نصيب الشريك لا يتغيّر (محسوم من المنسّق) | — |
| 3 | الحقيبة الموسّعة 3500 مؤقتة (D-1)؛ كميات المحتويات §7 | قيم ابتدائية | مديرو الشركات (W0) |
| 4 | ارتداد بنكي بعد `succeeded` (`refunded`) | غير مغطّى؛ مطابقة يدوية | بعد اختيار المزوّد |
| 5 | الشريك ينتظر نافذة الاعتراض (حتى 24 ساعة بعد القدوم التالي) | مقبول؛ الشاشة تعرض العدد «داخل نافذة الاعتراض» | مراقبة بعد التجربة |
| 6 | FoumN تتحمّل خطر تحصيل المضيف (يُدفع للشريك عمله المعتمد) — D-6 | تخفّفه بوابة البطاقة في 0017 | 0017 |
| 7 | 0014 `fn_ops_update_partner` بلا معامل `provider_account_ref` | يُطلب منه إضافته (tasks 5.3) | 0014 |
| 8 | `fn_price_turnover_task` مشترك مع 0007 | §1 «التنسيق» | عند التنفيذ |
| 9 | مهمة باقة (`plan_*`) أساسها 0 ⇒ نصيب 0 | تنبيه فقط؛ الباقات خارج الـMVP (D-5) | 0007 |
