# design — 0016 يوم المضيف

هنا **كيف**: أسماء الدوال والعروض والمسارات والخوارزميات — وكلها ممنوعة في `spec.md`.
المواصفات تصف ما يُلاحَظ؛ هذا الملف يصف الآلية، والبدائل المرفوضة، وحارس كل نسخة ثانية.

> **المرجع الملزم للقرارات والملكية:** `docs/product/05-mvp-change-review.md` (D-1…D-17 · V-1…V-8
> · جدول الملكية §2). هذا الملف يطابقه ولا يكرّر نصه؛ يُحال إليه بالرقم.
> **قاعدة العمل:** المؤسس يطلب التنفيذ بلا استشارة. كل قرار أدناه محسوم بخيار واحد مع سببه.

## 1. مصدر الحقيقة وحارس كل نسخة ثانية

| الحقيقة | مكانها الوحيد | مَن يقرؤها | الحارس |
|---|---|---|---|
| موعد انتهاء الاعتراض | دالة SQL نقية `fn_task_dispute_deadline(window_end, completed_at, evidence_at)` في `020` | عمود `dispute_deadline_at` في `host_task_progress`؛ `fn_dispute_task`؛ `fn_auto_verify_due_tasks` — **والواجهة تعرضه ولا تحسبه** | pgTAP 099 يقارن العمود بالدالة؛ اختبار Vitest ساكن `no-deadline-arithmetic.test.ts` يفشل إن ظهر حساب 24 ساعة قرب dispute في `apps/web/src` |
| محتوى التقرير (الصور، القائمة، الملاءات/الحقيبة، الملاحظات، بطاقة العامل) | `fn_task_report_projection(task_id)` **ملك 0010** (مغلَّفة `SECURITY DEFINER` بفحص ملكية للمضيف/العمليات — جدول الملكية) | صفحة `/r/<token>` (هذا التغيير) وتقرير المضيف المسجَّل دخوله | pgTAP 0010 يثبّت مفاتيحها؛ اختبار هنا يقارن عرض الصفحة بمخرجها |
| «كم صورة مطلوبة/وصلت؟» | `fn_task_photo_coverage` **ملك 0011** | `host_task_progress` وتقرير المهمة | pgTAP 099: العمود = الدالة حرفياً؛ لا عدّ مستقل |
| خطر التأخر | يحسبه **0008** (`predictedMarginMinutes`) ويخزّنه في `task_dispatch_state.risk_stage` | عمود `at_risk` يُقرأ فقط | فحص ساكن: لا استيراد دالة تنبؤ في `apps/web` |
| سبب احتباس التوزيع (بانتظار وسيلة دفع) | نقطة الاختناق في `fn_dispatch_begin` **ملك 0008** | عمود `hold_reason` يُقرأ فقط | pgTAP 099: يطابق ما يكتبه 0008 |
| حدود اليوم/الأسبوع/الشهر بتوقيت الرياض | `packages/core/src/time/riyadh.ts` (امتداد: `riyadhDayBounds` · `riyadhRangeBounds`) | الاستعلام يستقبل instants جاهزة | فحص ساكن: لا `AT TIME ZONE` ولا حساب منطقة زمنية يدوي في `apps/web/src/lib/host` |
| تعريف «مغطى» وترتيب «تحتاج انتباهاً» | وحدة نقية `packages/core/src/turnover/coverage.ts` | «اليوم» والتقويم | اختبار شمولية على `ALL_TASK_STATUSES` |
| انتقالات الحالة | `core/state/machine.ts` ↔ `020`؛ **ملف المتجهات `transition-vectors.json` (يبدأه 0008)** | Vitest وpgTAP يتولّدان منه | هذا التغيير يضيف صفوفه فقط (§7.5) |
| تنسيق الريال/التاريخ/الوقت | `@foumn/i18n` (`formatSar` `formatDate` `formatTime` `formatDateTime`) — V-5 | كل الشاشات | ESLint يمنع التنسيق اليدوي في `apps/web/src/lib/host` و`components/host` |
| سعر الطلب اليدوي | `fn_quote_task_price` **ملك 0007** | نموذج الطلب | pgTAP 099: ما يُثبَّت عند الإنشاء = اقتباس لحظته |
| مفاتيح `host.*` | `packages/i18n/messages/ar.json` | الشاشات | اختبار تكافؤ المفاتيح القائم |

## 2. «اليوم»: استعلام المهام وحدود اليوم

### الحدود
`riyadhDayBounds(dateKey)` تُرجع `{ start, end }` كـ`Date` (UTC instants) لـ`[00:00, 24:00)` بتوقيت
الرياض، و`riyadhRangeBounds(view, anchorDateKey)` للأسبوع (بداية الأحد — عرض فقط، وأسبوع الفوترة
الاثنين بقرار مستقل) والشهر (شبكة 6 أسابيع). الصفحة تحسبها على الخادم وتمرّرها معاملات؛ **لا
حساب منطقة زمنية داخل SQL** (القاعدة 21).

### موضع التعريف (ملف جديد بعد 020/026/036)
عروض المضيف ودوال القراءة تُعرَّف في **`037_host_portal.sql`** (يجب أن يلي `036` لأن `at_risk`
و`hold_reason` يقرآن `task_dispatch_state`، و`026` لأن التقدم يقرأ `fn_task_photo_coverage`) —
**لا في `011`**، و`011` لا يذكرها. الملف يمنح كائناته هو (نمط `070`): `revoke … from public`
ثم `grant execute … to foumn_app` للدوال و`grant select` للعروض (011 §1 ألغى المنح الافتراضية).
يُسجَّل رقم الملف في جدول ملكية `05-mvp-change-review.md` §2.2 (بند للمنسّق).
وبما أن فحص «كل العروض `security_invoker`» في 011 يعمل عند تطبيق 011 فقط، يُعيد اختبار
pgTAP 099 الفحص نفسه على الكتالوج بعد تطبيق 037.

### العرضان (`security_invoker = true`)
نفس نمط `host_ops_tasks`: الصفوف عبر RLS بصلاحيات المستدعي وشرط `where` طبقة ثانية، **بلا
أعمدة سعر**. الفصل لسبب أداء: التجميعات لا يُسقطها المخطِّط حين لا تُختار أعمدتها، فالتقويم
الشهري (قد يمرّ بـ750 صفاً) يقرأ **الأول وحده**، و«اليوم» والتقرير يضمّان الثاني بـ`join … using (id)`.

**`host_task_feed` (النواة):**

| العمود | المصدر |
|---|---|
| `id, property_id, kind, parent_task_id, status, pending_upload, window_start, window_end, slack_minutes, partner_id` | `turnover_tasks` |
| `property_label, district, checkin_time` | `properties` |
| `partner_name` | `partners` (سياسة `partners_host_select` قائمة) |
| `has_next_booking` | `exists` على `bookings` المؤكّدة التالية — يحدّد أن `window_end` قدوم حقيقي لا +24 ساعة افتراضية |
| `is_manual` | `booking_id is null` |
| `at_risk` | `coalesce(ds.risk_stage <> 'none', false)` من `task_dispatch_state` (§4) |
| `hold_reason` | من حالة التوزيع (0008): `awaiting_payment_method` أو `null` (⟨A10⟩ الاسم الفعلي يُثبَّت عند 0008) |

**`host_task_progress` (الإثراء — «اليوم» والتقرير فقط):**

| العمود | المصدر |
|---|---|
| `checklist_done, checklist_total` | عدّ عناصر `checklist_results.items` المكتملة |
| `photos_uploaded, photos_required` | **`fn_task_photo_coverage`** (0011) |
| `photos_before, photos_after` | عدّ حسب الطور (لأزواج الغرف فقط) |
| `issues_count` | `task_photos` بطور `issue` |
| `kit_confirmed, linen_sets_used` | `task_kit_usage` / `turnover_tasks` |
| `completed_at` | آخر حدث `completed` في `task_events` |
| `evidence_at` | `greatest(max(task_photos.uploaded_at), آخر حدث إعفاء من الصور)` — الإعفاء هو حدث `fn_ops_waive_missing_photos` (0014، D-11) |
| `dispute_deadline_at` | `fn_task_dispute_deadline(window_end, completed_at, evidence_at)` — `null` قبل الاكتمال، ويبقى مملوءاً بعد الاعتماد (ليُعرض «انتهت مهلة الاعتراض في …») |
| `disputed_at, dispute_resolved_at` | أحداث `disputed` / `dispute_resolved` |
| `guest_waiting` | مشتق من الأحداث: آخر `guest_present` بلا إنهاء بعده (`guest_left` إعلان المضيف أو `guest_left_after_wait` من العامل — D-14؛ بلا عمود) |
| `booking_cancelled_after_at` | حدث `booking_cancelled_after_completion` (0007) |

شاشة «اليوم» تُصدر **ثلاث جمل ثابتة العدد** في معاملة `withRole` واحدة:

1. `select … from host_task_feed f join host_task_progress p using (id) where (f.window_start >= :dayStart and f.window_start < :dayEnd) or (f.window_start < :dayStart and f.status in ('offered','accepted','en_route','in_progress','escalated','disputed')) or (f.window_start < :dayStart and f.status = 'completed' and p.dispute_deadline_at > now())` — اليوم + العالق من أمس + المفتوح للاعتراض.
2. `select * from fn_host_unit_day(:dateKey)` — `security invoker`: التسمية والحي والقدوم اليوم (من `bookings.checkin_date`) وأقرب مغادرة قادمة. **لا اسم ضيف أبداً** (الثابت 5): العمود غير موجود.
3. `select * from fn_host_worker_cards(:taskIds::uuid[])` — `security definer` مجمَّعة (§5).

«لا N+1» معرَّف **بالاختبار**: اختبار تكامل يعدّ الجمل ويؤكد أنها ≤ 3 لمضيف بوحدة كما لمضيف بـ25 وحدة/200
مهمة. **لماذا ثلاث لا واحدة؟** دقة الحبيبة تختلف (مهمة/وحدة/عامل) ودمجها في `jsonb_agg` يفقد النوع.

الفهرس: `turnover_tasks (property_id, window_start)` مركّب جديد في 037 والمخطط معاً (القائم
`window_start` منفرداً لا يخدم شرط RLS على الوحدات). هدف الأداء: الجمل الثلاث < 150ms بمجموعها
على بذر 25 وحدة/200 مهمة (`EXPLAIN (ANALYZE)`).

### التحديث الحي
`usePolling` الذي يملكه **0012** (خطّاف واحد؛ جدول القيم الموحَّدة: مضيف **60 ثانية**) يستدعي
`router.refresh()` والصفحة مرئية. لا مكوّن تحديث خاص بالمضيف. يحقق «خلال 60 ثانية» دون قناة حيّة.

## 3. تصنيف «مغطى» والترتيب (`core/turnover/coverage.ts`)

`classifyHostTask({ status, atRisk, guestWaiting, holdReason, pendingUpload }) → 'covered' | 'awaiting' | 'attention' | 'excluded'`:

| الحالة | التصنيف |
|---|---|
| `accepted` `en_route` `in_progress` `completed` `verified` `billed` | `covered` — **إلا** إن كان `atRisk` أو `guestWaiting` فـ`attention` |
| `scheduled` `offered` | `awaiting` (محايد) — **إلا** إن كان `holdReason` فـ`attention` (احتباس بانتظار وسيلة دفع) |
| `escalated` `disputed` | `attention` |
| `cancelled` | `excluded` |

المهمة في فئة واحدة فقط (الأسبقية للانتباه) فلا يتضاعف العدّ. `pendingUpload` لا يغيّر التصنيف
(نص «الصور قيد الرفع» فقط). `summarizeCoverage → { total, covered, awaiting, attention, state }` و
`state = 'all_covered'` **فقط إن** `awaiting = 0 && attention = 0 && total > 0`.
`sortHostTasks`: `attention` أولاً (`escalated` ثم `guest_waiting` ثم `at_risk` ثم المحتبسة ثم `disputed`،
كلٌّ بزمن النافذة الأبكر)، ثم الباقي بالزمن، و`excluded` أخيراً.

**النغمات (V-2):** التنبؤ بالتأخر والانتظار والاحتباس = `needs-attention`؛ `failed` (تعبير `StatusBadge`
لـ`escalated`) للمتعثرة فعلاً فقط؛ إجراء التعافي («الضيف غادر»، «أضف وسيلة دفع») زر `primary`
تركوازي؛ `danger` للهدّام فقط (سحب الاعتراض لا يُعدّ هدّاماً — تأكيد عادي).

**عتبة «هامش ضيق»:** لا عتبة في الواجهة؛ الخطر = نتيجة 0008 فقط، وضيق الهامش يُرى بعرض «القدوم
التالي 4:00 م» بجانب النافذة. تسقط نسخة ثانية من عتبة الاستعجال (D-1: `slack < 180` عند التسعير).

## 4. التنبؤ بالتأخر — من 0008 بلا نسخة ثانية (D-15)

0008 يحسب في TypeScript (`predictedMarginMinutes` على `workingMinutesBetween`، و
`willMissWindowWithCalendar = margin < 0`) ويخزّن النتيجة في `task_dispatch_state`
(`risk_stage`: `none` | `partner_alerted` | `ops_alerted`)، واللوحات **تقرأ المخزَّن ولا تعيد
الحساب**، و`host_owner` يقرأ الصف عبر مهمة وحدته. فـ`at_risk` عمود مشتق فقط. (أ) الخطر يُرفع
لمهمة `accepted` بلا «في الطريق» فيزول طبيعياً بعدها؛ (ب) اختبار هنا يتأكد أن مضيفاً آخر لا يرى خطر
مهمة غيره. إن غيّر 0008 الأسماء تتغير عبارة العمود فقط.

## 5. الصور: روابط موقّعة قصيرة العمر تُصدَر عند القراءة

- الصفحة **لا تضمّن رابط تخزين أبداً.** `<img src="/api/tasks/{taskId}/photos/{photoId}">`.
- `GET` يحلّ جلسة المضيف العادية، ثم `withRole("host_owner", …)` يختار صف `task_photos` (تفرض
  `task_photos_host_select` ملكية المؤسسة). لا صف ⇒ **404** (لا تسريب وجود)، ثم
  **`signReadUrl(path)` من 0011** (بعميل الخدمة؛ آمن لأن التحقق سبقه) بمهلة 60 ثانية — أقصر
  من الـ300 الافتراضية لأن المتصفح يتبع التحويل فوراً — ويردّ `302` مع `Cache-Control: private, no-store`
  و`Referrer-Policy: no-referrer`. صفحة `/r/<token>` توقّع صورها بنفسها بـ`signReadUrl` نفسها (§6).
- صورة العامل: `/api/tasks/{taskId}/worker-photo` تتحقق عبر `fn_host_worker_cards` قبل التوقيع.
- `fn_host_worker_cards(p_task_ids uuid[])` `security definer` بـ`search_path = public, pg_temp`
  وفحص `host_owner` وملكية **كل** معرّف (الغريب يُسقَط بصمت)؛ تُرجع الاسم ومسار الصورة واسم
  الشريك — لا هاتف. توسعة مجمَّعة لـ`fn_task_worker_card` لا بديل عنها؛ pgTAP يؤكد تطابق
  نتيجتيهما لمهمة واحدة.

**مرفوض:** (أ) روابط بعمر 5–15 دقيقة مضمَّنة عند التصيير: تتكسر في صفحة تبقى مفتوحة وتُنسخ من
اللقطات. (ب) دلو عام. (ج) توقيع من المتصفح. **الثمن:** قفزة إضافية لكل صورة؛ يُخفَّف بـ
`loading="lazy"`.

## 6. صفحة الرابط `/r/<token>` — ملكها 0016، ومحمّلها 0010

الواقع المعتمد في 0010 §7: رمز معتم 256 بتاً مُجزَّأ في `report_links`، **72 ساعة**، **قراءة فقط**،
بلا كوكي، و`fn_report_by_token` تعيد إسقاط `fn_task_report_projection` بلا سعر ولا كود دخول
ولا أي مهمة أخرى. والإجراءات (اعتراض/تقييم) تتطلب **جلسة حقيقية**. التقسيم الملزم (جدول الملكية):

1. **الصفحة `app/r/[token]/page.tsx` ملك 0016**؛ المحمّل (`fn_report_by_token`) والرمز ملك 0010؛
   `signReadUrl` ملك 0011. الصفحة تحمّل بالرمز، توقّع كل صورة بـ`signReadUrl`، وتصيّر `ReportEvidence`.
2. **مكوّن الأدلة واحد:** `ReportEvidence` (الصور المزدوجة ← قائمة التحقق ← الملاءات والحقيبة ←
   الملاحظات والبلاغات) يصيّره الرابط وتقرير المضيف المسجَّل دخوله بمخرج الإسقاط نفسه، وتقرير
   المسجَّل يضيف حوله ما لا يخصّ الرابط (الحالة والمهلة والاعتراض والتقييم) من `host_task_progress`.
   لا إعادة تركيب للمحتوى (القاعدة 21).
3. **زر «اعتراض» على صفحة الرابط:** يحوّل إلى تسجيل الدخول بـOTP ثم يعود إلى
   `/tasks/<id>?dispute=1` (يفتح ورقة الاعتراض)؛ `next` يُرمَّز صراحةً (القاعدة 18).
4. بعد الـ72 ساعة (وقد يمتدّ الاعتراض أبعد) يدخل المضيف من التطبيق، وصفحة التقرير الموقَّعة تعرض
   الموعد صراحةً؛ والرابط المنتهي يطلب OTP ثم يعود للتقرير نفسه.
5. الرؤوس: `Cache-Control: no-store` · `X-Robots-Tag: noindex, nofollow` · `Referrer-Policy:
   no-referrer` (تأكيد لما في 0010).

**مرفوض:** جلسة بنطاق مهمة تسمح بالاعتراض من الرابط — يتعارض مع قرار 0010 الأشدّ؛ لمستا OTP
لا تُفسدان U5/U6 لأن **القراءة** هي ما يعد به الرابط.

## 7. الاعتراض

### 7.1 المهلة
```sql
create function fn_task_dispute_deadline(p_window_end timestamptz,
                                         p_completed_at timestamptz,
                                         p_evidence_at timestamptz)
returns timestamptz language sql immutable as $$
  select greatest(p_window_end,
                  coalesce(p_completed_at, '-infinity'),
                  coalesce(p_evidence_at, '-infinity')) + interval '24 hours'
$$;
```
- `window_end` هو القدوم التالي حين يوجد (قاعدة `turnover-generation`)، وإلا +24 ساعة من البداية؛
  ويتحرك الموعد تلقائياً حين يتغير `window_end` بحجز لاحق. **لا نسخة ثانية من «القدوم التالي».**
- `completed_at` و`evidence_at` (آخر صورة وصلت أو إعفاء العمليات منها) أرضيتان: **A1 مقبولة (D-12)**.
- لمهمة `manual` النهاية ما اختاره المضيف. والموعد **24 ساعة مطلقة** لا بتقويم SLA (الجمعة/رمضان).

### 7.2 `fn_dispute_task(p_task_id uuid, p_reason text, p_photo_path text default null)` (في `020`)
تغيير التوقيع ⇒ `drop function if exists fn_dispute_task(uuid, text)` ثم `create` ثم تعديل سطر المنح
في مكانه، وpgTAP يؤكد `to_regprocedure('fn_dispute_task(uuid,text)') is null`. الفحوص بالترتيب
داخل `fn_lock_task` (تتسلسل مع الاعتماد التلقائي): دور `host_owner` (أو `ops` يتجاوز الموعد ويسجّل
السبب) · السبب 3–500 · ملكية المؤسسة · الحالة `completed` **فقط** (يُحذف `verified`) · النوع ليس
`reclean` للمضيف ⟨A2⟩ · `now() <= fn_task_dispute_deadline(...)` وإلا `22023` بـ`detail =
'dispute_window_closed'` و`hint` = الموعد · لا حدث `disputed` سابق (`already_disputed`) · مسار الصورة
يبدأ بـ`disputes/<task_id>/`. الأثر: `disputed` + حدث `disputed` بـ`meta = { reason, photo_path,
deadline_at }`. التطبيق يترجم `detail` إلى `window_closed`/`already_disputed`/`not_completed`.

### 7.3 الصورة
صورة واحدة (≤ 10MB) في **دلو خاص منفصل `dispute-evidence`** (`SUPABASE_DISPUTE_BUCKET` في
`.env.example` بقيمة وهمية) بحدّ حجم وأنواع (jpeg/png/webp/heic) على مستوى الدلو — روابط الرفع
الموقّعة لا تفرض حجماً. `POST /api/uploads/sign` (يعيد بناءه 0011) يُوسَّع بـ`purpose: "dispute"`
لـ`host_owner` فقط بمهمة مملوكة `completed` ضمن المهلة. العميل يصغّر إلى 1600px بـ`canvas`.
الصورة اليتيمة مقبولة (احتفاظ 12 شهراً). **مرفوض:** `task_photos` بطور `issue` (يخلط أدلة العامل
بالمضيف وتحرسه سياسات 0003 للعامل).

### 7.4 التدفق
```
completed ──(host: fn_dispute_task, قبل الموعد)──► disputed ──(ops: fn_resolve_dispute)──► verified
   │                                                  │  └─ approve | partial_credit | reclean(+طفل)
   │                                                  └─(host: fn_withdraw_dispute)───────► verified
   └──(job: fn_auto_verify_due_tasks, بعد الموعد)──► verified ──► billed (0017)
                       ▲ بعد الموعد: fn_dispute_task ترفض window_closed
```
- الأحداث: `disputed` · `dispute_withdrawn` · `dispute_resolved` (قائم) · `verified` بـ`meta.auto = true`.
- **0014** يقرأ `reason` و`photo_path` من حدث `disputed` (لا جدول اعتراضات: الأحداث إلحاقية أصلاً).
- الإشعارات: مشغّل `fn_task_status_notify` (`040`) تملك قائمته النهائية 0013 (0008 ← 0014 ← 0013)،
  و0014 يضيف `in_app` للعمليات؛ 0016 لا يضيف مشغّلاً ويختبر تكاملياً أن الاعتراض يُنتج الصفوف المتوقعة.
- **السحب `fn_withdraw_dispute(p_task_id)`** (في `020`): `host_owner`، الحالة `disputed` فقط، إلى
  `verified` بحدث `dispute_withdrawn`. يُضاف صفه إلى `transition-vectors.json` (`disputed → verified`
  بـ`ops` و`host_owner`). السحب = اعتماد العمل. السباق مع الحسم يسلسله `fn_lock_task`.

### 7.5 انحراف آلة الحالة عن SQL — يُحسم هنا
`machine.ts`: `completed→verified` بـ`ops/system` فقط، ولا `verified→disputed`؛ بينما SQL: `fn_verify_task`
تقبل `host_owner` و`fn_dispute_task` تقبل `verified`. القرار: **الآلة صحيحة**. ⇒
`fn_verify_task(p_task_id uuid, p_auto boolean default false)` تقبل `ops` فقط، و**`drop function if
exists fn_verify_task(uuid)`** قبل `create` (تغيير توقيع) مع تعديل سطر المنح في مكانه وتأكيد
`to_regprocedure('fn_verify_task(uuid)') is null`. و`fn_dispute_task` تُسقط `verified`. صفوف
`transition-vectors.json` الجديدة: `completed→disputed` (`host_owner`) · `verified→disputed` غير
قانوني · `disputed→verified` (`ops`, `host_owner`) · `completed→verified` (`ops`, نظام).

## 8. الاعتماد التلقائي

- `fn_auto_verify_due_tasks(p_limit integer default 200) returns integer` (في `037`، دور `ops`):
  `completed and not pending_upload and fn_task_dispute_deadline(...) <= now()` بـ`for update skip
  locked`، ثم `fn_verify_task(id, true)` لكل صف داخل كتلة استثناء فرعية (فشل مهمة لا يوقف الباقي) مع
  حدث `auto_verify_failed`؛ وترجع عدد الناجح. جسم القرار هذا قابل للاختبار منفصلاً عن الغلاف.
- **`pending_upload`:** المهمة بصور ناقصة **لا تُعتمد** (تحمي دليل المضيف). لا تبقى عالقة للأبد:
  بعد وصول الصور أو **بعد إعفاء العمليات** (`fn_ops_waive_missing_photos` في 0014، D-11، الذي يمسح العلامة
  ويسجّل حدثاً) تصير مؤهَّلة، وموعدها يُحسب من لحظة آخر دليل (`evidence_at`). تنبيه العمليات
  على الصور المتأخرة (ساعتان) ملك 0011/0014.
- **التسجيل:** صف في **سجل الجدولة** الذي يملكه الـGuardian في `060` (`name = foumn_auto_verify`،
  `schedule = */5 * * * *`، `kind = http`، `target = /api/cron/auto-verify`)؛ اختبار `050` يقرأ
  السجل لا يعدّ رقماً. ويُعاد توليد `supabase/migrations` (`npm run supabase:migrations`).
- `POST /api/cron/auto-verify` بنمط `dispatch-sla`: `isAuthorizedCronRequest` ثم
  `withOps("cron:auto-verify", …)`، يردّ `{ verified, failed }` و**500 إن `failed > 0`**.
- **لماذا كل 5 دقائق:** المهلة **تُفرض في الرفض** (`fn_dispute_task`) لا في الوظيفة؛ فتأخر الوظيفة لا
  يمنح المضيف نافذة. الدفعة 200 تكفي لتراكم ساعة.
- **الفشل بصوت:** `pg_cron` يبقى `succeeded` لأنه يدرج في طابور `pg_net` فقط؛ الـ500 يظهر في
  `net._http_response`. لذلك حارس تراكم: المسار يحسب المهام المتجاوزة للموعد منذ >30 دقيقة ولم تُعتمد
  ويُدرج تنبيه عمليات `in_app` (⟨A6⟩ بالمسار الذي أضافه 0003 لتراكم الإشعارات؛ وإلا يبقى الـ500 والسجل
  ويُرفع بند لـ0014). فشل الوظيفة = فواتير لا تصدر.
- **عدم التكرار:** `fn_verify_task` ترفض غير `completed`، وفوترة «مرة واحدة» (0003) تحرس السطر.

## 9. التقييم بالاستثناء

- الشرط (حُسم اعتراضها ولم تُقيَّم) يُحسب من حدث `dispute_resolved` وجدول `ratings` — لا عمود جديد.
- الكتابة: إدراج مباشر عبر `ratings_host_all` (القائمة، شريك المهمة نفسه — 0003). **قيد فرادة** جديد
  `unique (task_id)` في 037 والمخطط معاً بعد فحص بيانات البذر.
- «تذكير في اليوم» مرفوض (يناقض U6). استثناء «لم يحضر العامل» مؤجَّل: لا إشارة له في المخطط.

## 10. الطلب اليدوي و«الضيف غادر»

### الطلب اليدوي (`fn_create_manual_task` في `020` — الترتيب 0007 ← 0016 ← 0017، C4)
0007 يعدّل التسعير و`p_kind`؛ 0016 يضيف في المقدّمة بعد فحص الملكية: `p_window_end <= now()` ⇒
`22023` بـ`detail = 'window_in_past'` · `p_window_start < now()` ⇒ تُرفع إلى `now()` · للمضيف `p_kind`
= `manual` فقط · تداخل (`tstzrange &&`) مع مهمة غير منتهية لنفس الوحدة (`scheduled, offered, accepted,
en_route, in_progress, escalated`) ⇒ `22023` بـ`detail = 'overlaps_open_task'` و`hint` = معرّف المهمة.
المنتهية (`completed, verified, billed`) و`disputed` لا تمنع. `partner_id` يُكتب فارغاً (قيمة موحَّدة §2.4
في المراجعة). `seed.ts` يحوي مهاماً يدوية بنوافذ ماضية ⇒ تصير نسبية لـ`now()`.

### السعر قبل التأكيد (D-13)
`fn_quote_task_price(unit, kind, window)` (قراءة، ملك 0007، تستهلك `fn_task_price_components`) تُنادى
من إجراء خادم `quoteManualClean` عند كل تغيير في الوحدة أو النافذة (تأخير 300ms)؛ الناتج هللات
شاملة الضريبة مفصَّلة (أساس · استعجال · حقيبة) وتُعرض بـ`formatSar`. **لا حساب سعر في العميل ولا
في TS** (القاعدة 21). عند الإرسال يعيد الخادم الاقتباس ويقارنه بالمعروض: إن اختلف الإجمالي لا تُنشأ
المهمة ويُطلب تأكيد ثانٍ. لا سعر منشور ⇒ رفض صريح (لا مهمة صفرية — عقد 0003).

### التبنّي عند ظهور الحجز لاحقاً وبقاء «الضيف غادر»
**C1–C3 صارت بنوداً في 0007** (جدول الملكية: `fn_declare_guest_left` يقبل `en_route` ويسجّل الإعلان
عند وجود انتظار ويتبنّى الحجز اللاحق للمهمة اليدوية). 0016 يملك **اختبار التكامل** فقط
(سيناريوهات `calendar-sync` delta والشرطان أدناه). اشتراطات المضيف على الدالة: قبول
`scheduled/offered/accepted/en_route`؛ رفض `in_progress` فما بعد بـ`detail` مسمّى؛ التكرار بلا أثر
ثانٍ؛ مهمة بلا حجز (`is_manual`) ⇒ الزر لا يظهر؛ البداية المعلنة تنجو من المزامنة (`guest_left_at`).
حدثا إنهاء الانتظار: إعلان المضيف `guest_left` وإنهاء العامل `guest_left_after_wait` (D-14).

### الواجهة
نموذج الطلب اليدوي: وحدة (`Field` منسدلة بالحي)، «من متى» و«حتى متى» بقيم افتراضية من الخادم
(`computeWindow` من `core/turnover/window`)، وكتلة السعر المفصَّل، ثم التأكيد. يفتح من زر ثانوي
«طلب تنظيف» في رأس «اليوم» ومن ورقة «المزيد»؛ لا زر `accent` أساسي في «اليوم» (شاشة اطمئنان)
فلا يُنافَس إلا بإجراءات التعافي داخل الشرائط.

## 11. التقويم

- **المصدر:** `host_task_feed` وحده بنطاق الأسبوع/الشهر + جملة على `bookings` للحجوب. لا إثراء (§2).
- **النطاق:** الأسبوع يبدأ الأحد (CLDR لـ`ar-SA` — عرض فقط، ⟨A4⟩) والشهر 6 أسابيع، والتنقل ±12 شهراً.
- **التبديل:** `SegmentedControl` (أسبوع/شهر) من 0009 (V-3).
- **التصفية:** `?view=week|month&date=YYYY-MM-DD&district=<مُرمَّز>`؛ القيمة تُرمَّز صراحةً وتُتحقَّق أنها
  حيّ لوحدة للمضيف (القاعدة 18)؛ المجهول يُتجاهل. الحالة في الـURL لا التخزين المحلي.
- **الحجوب:** `block_pending` ⇒ خلية بنقش مائل ونص «بانتظار تأكيدك» تفتح ورقة التأكيد التي يبنيها
  0015 (استيراد لا نسخة)؛ المؤكَّد ⇒ «غير متاح». لا تنبيه جديد.
- **سطح المكتب:** شبكة أسبوعية (صفوف = وحدات مجمّعة بالحي) وعلى الجوال قائمة أيام — مكوّن واحد بنقطة
  كسر `lg`.

## 12. الشاشات الأربع وحالاتها

| الشاشة | المسار | البنية | فارغة | تحميل | خطأ |
|---|---|---|---|---|---|
| اليوم | `(host)/page.tsx` | رأس «اليوم · الخميس 10 سبتمبر» + «N وحدات» ← **شريط «بانتظار وسيلة دفع»** (`Banner`، نغمة `needs-attention`) ← ملخص التغطية (`Banner`) ← «تحتاج انتباهك» ← «اليوم» ← «من أمس» ← «مفتوحة للاعتراض» (مطوية) ← «وحدات بلا مغادرة» (مطوية >3) ← القدومات | بلا وحدات: يوم نموذجي موسوم «مثال» + CTA (0015)؛ بلا مغادرة: «لا مغادرات اليوم» + التالية | شريط + 3 بطاقات هيكلية | رسالة + «إعادة المحاولة»، **بلا بيانات قديمة** (§14) |
| التقويم | `(host)/calendar/page.tsx` | `SegmentedControl` ← تصفية الحي ← شبكة/قائمة | `EmptyState` «لا مهام في هذا الحي» | هيكل شبكة | كاليوم |
| التقرير | `(host)/tasks/[id]/page.tsx` | رأس (الوحدة، الشارة، `WorkerCard`، خط زمني) ← `ReportEvidence` (صور مزدوجة بالغرفة ← قائمة ← ملاءات/حقيبة ← ملاحظات/بلاغات) ← ملاحظة «أُلغي الحجز» ← الاعتراض/الحالة/القرار/التقييم | ما قبل التنفيذ | صور مربّعة هيكلية | رسالة؛ غير مملوكة ⇒ 404 |
| الاعتراض | جزء من التقرير | زر ← `Dialog variant="drawer"`: سبب + صورة ← إرسال؛ بعده شريط حالة + سحب | — | زر معطّل | أخطاء مسمّاة |
| الرابط | `app/r/[token]/page.tsx` | `ReportEvidence` + زر «اعتراض» (يحوّل لـOTP) | — | هيكل | رمز منتهٍ ⇒ OTP |

- **المكوّنات من 0009 (V-3) لا بناء موازٍ:** `TaskCard` بواجهته الأساسية (`alert {tone,label}` بدل
  `attention`، `kind`، `kit {label,state}` عبر `KitBadge`)، و`PhotoGrid` بوضع `pairs` (أزواج قبل/بعد
  بالغرفة، قراءة فقط، نص الجانب الناقص) بدل مكوّن `BeforeAfterPairs` الخاص، و`Dialog variant="drawer"`،
  `Banner({tone,icon,title,action})`، `StatusPill`، `SegmentedControl`، `Field`، `Toast`، `Avatar`.
  **0016 لا يعدّل `TaskCard` ولا `PhotoGrid`** (C5)؛ إن نقص في واجهتهما شيء يُرفع على 0009.
- **خاص بالمضيف في `apps/web/src/components/host/`:** `CoverageSummary` (فوق `Banner`)،
  `PaymentHoldBanner`، `ReportEvidence`، `DisputePanel`، `RatingPrompt`، `ManualCleanForm`،
  `GuestWaitingAction`.
- **الحقيبة:** `kitTier` لا يُمرَّر من المضيف (0015 §3.2 يفحص ويفشل)؛ `KitBadge` بحالة {مخطّطة · مؤكَّدة
  بصورة · بلا حقيبة} من `kit_id` و`kit_confirmed`. الكهرماني للحقيبة وحدها.
- **اليوم النموذجي:** `lib/host/sample.ts` — الوحدة التي يبنيها 0015 (`SampleUnitCard`) وتتوسّع هنا
  بمهام اليوم النموذجي؛ محتوى منتج لا بذر؛ لا يدخل أي عدّ ولا رابط. (0015 يسمّيه حالياً `sample-unit.ts`؛
  الاسم النهائي يُثبَّت عنده ويُرفع كبند تنسيق.)
- **تسميات اليوم النسبية («اليوم/غداً/أمس»):** `relativeDayLabel(dateKey, todayKey)` في `lib/host/`
  بـ`riyadhDateKey` من `@foumn/core` والنصوص من i18n (0009 يتركها لهذا التغيير).
- **أيقونات** Lucide فقط (الاتجاهية تُعكس). **حركة** 120–200ms وتُعطَّل بـ`prefers-reduced-motion`.
- **المزيد:** ورقة سفلية (`Dialog`) فيها «طلب تنظيف يدوي» والإعدادات والفريق.

## 13. سطح المكتب لأم سعود — نفس المكوّنات

لا تصميم موازٍ. غلاف سطح المكتب `(host)/layout.tsx` تحت `lg:` ملك 0015 ونستهلكه. على `lg`: «اليوم»
عمودان (القائمة + عمود لاصق بالملخص والقدومات)، الشرائط أعلى العمود الأول، والتقرير بصور 4 أعمدة.
قسم «وحدات بلا مغادرة» المطوي وتصفية الحي يخدمان 25 وحدة دون تمرير. اختبار بصري عند 1440/390/360.

## 14. الخطوط والأرقام والحالات الخاطئة

- **العنوان «اليوم · الخميس 10 سبتمبر»:** `font-display` (Readex Pro) بـ`headline-lg` (24/36/600 — V-4)
  وبقية الشاشة IBM Plex Sans Arabic. الأوزان من 0009.
- **الأرقام والتواريخ والمبالغ:** من `@foumn/i18n` وحده (`formatSar` `formatDate` `formatTime`
  `formatDateTime`) — لا تنسيق يدوي في الصفحات؛ الاستثناء الوحيد حدود اليوم (core).
  المبلغ الظاهر: السعر المقتبس وقيمة الخصم الجزئي، هللات ÷ 100 «شاملة الضريبة».
- **«بلا بيانات قديمة»:** مواصفة `today/spec.md` الأصلية تبقي بيانات محلية مع شارة «قديمة» عند الخطأ؛
  **تُلغى**: «كلها مغطاة» قديمة أخطر من رسالة خطأ؛ وهو نص سياسة البيانات القديمة في V-8 (ممنوعة في
  «اليوم»). `app/sw.ts` الحالي يمرّر `defaultCache` فكانت «اليوم» القديمة ستظهر بلا اتصال؛ **0011 §9
  يعيد كتابته** ويمنع تخزين HTML شخصي — فلا تعديل هنا، بل اختبار تحقق (بلا شبكة تظهر صفحة الخطأ).

## 15. بوابة التصميم (Stitch) والمخاطر

لا تصدير Stitch لهذه الشاشات. **V-7 مقبولة:** `spec.md` عكسي مع لقطات معاينة حيّة (فاتح/داكن × 1440/390)
دليلاً بدل رابط Stitch، ويُسجَّل في `design/README.md` وCHECKLIST §7 (مهمة 0009). التسلسل: `design-ux-architect`
يكتب `spec.md` للثلاث الناقصة ويحدّث `today/spec.md` ← `design-persona-walkthrough` ← `customer-success-manager`
(تدفق الاعتراض) ← `design-ui-finish-gate-reviewer` ← `approved` (مع ملاحظة غياب التصدير) ← التنفيذ ← لقطات
المعاينة تُراجَع ← `implemented`.

## 16. الافتراضات (قابلة للاستبدال)

| # | الافتراض | يتغيّر ماذا إن أخطأ |
|---|---|---|
| A1 | أرضية المهلة = اكتمال التقرير (ووصول آخر دليل) + 24 ساعة — **مقبولة D-12** | سطر في `fn_task_dispute_deadline` |
| A2 | `completed` وحدها تقبل الاعتراض؛ `reclean` لا يُعترض عليها | فحص في `fn_dispute_task` |
| A3 | `task_dispatch_state.risk_stage` مصدر الخطر وسياسته تسمح للمضيف | عبارة عمود `at_risk` |
| A4 | الأسبوع يبدأ الأحد (عرض فقط) | مدخل في `riyadhRangeBounds` |
| A6 | مسار تنبيه تراكم يُعاد استعماله | بند لـ0014 |
| A7 | دلو الاعتراض المنفصل | اسم متغيّر بيئة |
| A9 | الحجز المتبنَّى إن أُلغي لا يلغي المهمة اليدوية | سيناريو `calendar-sync` الثالث |
| A10 | اسم/مكان `hold_reason` يحدده 0008 | عبارة عمود في العرض |
| A11 | `fn_quote_task_price(unit, kind, window)` بمعاملات (وحدة، نوع، بداية، نهاية) | استدعاء واحد في الخادم |

## 17. البدائل المرفوضة

| البديل | لماذا رُفض |
|---|---|
| جدول `task_disputes` | نسخة ثانية من حقيقة الأحداث الإلحاقية؛ 0014 يقرأ الحدث |
| حساب المهلة في TypeScript | ثلاث نسخ تتباعد (القاعدة 21) |
| `supabase-js` Realtime للتحديث الحي | نعمل بـGUC لا JWT؛ RLS في Realtime تُقيَّم بالـJWT |
| تخزين نسخة «اليوم» للأوفلاين | يعرض «كلها مغطاة» قديماً |
| زر «اعتمد الآن» للمضيف | غير موجود في المواصفة؛ ويكرر انحراف الآلة |
| تقييم بعد كل مهمة / تذكير في «اليوم» | يناقض U6 |
| وظيفة اعتماد داخل Postgres بلا HTTP | `fn_verify_task` تحتاج دور تطبيق؛ نمط `pg_cron → /api/cron/*` مُختبَر |
| جلسة بنطاق مهمة للاعتراض من الرابط | يتعارض مع قرار 0010 |
| تعريف العروض في `011` | `011` لا يذكر كائناً يُعرَّف بعده (جدول الملكية) |
| مكوّنات خاصة (`BeforeAfterPairs`, `HostDayRefresher`, تمديد `TaskCard`/`PhotoGrid`) | عند 0009 (`pairs`, `alert`) و0012 (`usePolling`) |
| حساب سعر الطلب في TS | نسخة ثانية؛ الاقتباس من 0007 |
| تواريخ الاعتراض بتقويم SLA | مهلة المضيف ساعات مطلقة مفهومة |

## 18. اعتماديات وأسئلة مفتوحة

**اعتماديات (تُتحقَّق في `tasks.md` §1):** D1 0008 `risk_stage` و`hold_reason` · D2 0010
`fn_task_report_projection` (مغلَّفة) و`fn_report_by_token` · D3 0009 المنسّقات/الأوزان/المكوّنات (V-3) ·
D4 0007 `fn_declare_guest_left` (C1–C3) و`fn_quote_task_price` وحدث الإلغاء بعد الاكتمال · D5 0011
`fn_task_photo_coverage` وأحداث `guest_present` و`signReadUrl` · D6 0015 ورقة تأكيد الحجب وغلاف
`(host)/layout.tsx` و`sample` · D7 0013 رسالة الاكتمال بالرابط وقائمة المشغّل · D8 0014 قراءة حدث
`disputed` و`fn_ops_waive_missing_photos` · D9 0012 `usePolling` · D10 0017 شاشة «طريقة الدفع».

**محسوم بقرارات المنسّق:** Q1 (V-7) · Q2 (D-13) · Q4 (D-12) · C1–C3 في 0007 · C4 الترتيب 0007 ← 0016 ·
C5 واجهة `TaskCard` عند 0009 · C6 `reclean` عند 0014.

**مفتوح:** Q3 — قناة الدعم الظاهرة بعد انتهاء مهلة الاعتراض («تواصل مع الدعم»): قيمة تشغيلية تُضاف
إلى الإعدادات؛ إلى أن تصل تُعرض عبارة «للاستفسار تواصل مع الدعم» بلا رقم.
