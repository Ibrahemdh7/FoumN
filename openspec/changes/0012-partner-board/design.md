# Design — 0012 لوحة الشريك الحيّة

> **الاتفاق:** `⟨pb-N⟩` = قرار في هذا الملف تُحيل إليه `tasks.md`. أسماء الجداول والدوال والملفات
> مكانها هنا لا في `specs/`. ما سمّيناه «افتراضاً» (A1…) قابل للاستبدال خلف واجهة واحدة ولا يُعامَل حقيقةً.
> **المرجع الملزم للملكية والأرقام والقرارات:** `docs/product/05-mvp-change-review.md` (D-7 · D-9 · V-2 · V-3 · V-5 ·
> §2.1 جدول الدوال · §2.2 أرقام SQL · §2.3 أرقام pgTAP · §2.4 القيم الموحَّدة). لا يُكرَّر نصّه هنا؛ يُحال إليه بالرقم.

## 0. ملخص القرارات

| # | القرار | لماذا (سطر) |
|---|---|---|
| ⟨pb-1⟩ | بطاقات العروض تُقرأ بدالة `fn_partner_offer_cards()` (`security definer`، `stable`) لا بالعرض الآمن | `partner_id` على المهمة **فارغ حتى القبول** (§2.4)، فلا عرض آمن يُظهر مهمة عرضٍ معلّق؛ والدالة تعيد الحقول الآمنة وحدها. 0008 يحذف توسيع السياسة من جهته (§2.1) فتبقى هذه الدالة المسار الوحيد |
| ⟨pb-2⟩ | المهام/العمّال تُقرأ بـ`partner_visible_tasks` + `partner_safe_properties` + `workers` + `task_dispatch_state` بصلاحيات `partner_admin` | العروض الآمنة جاهزة ومُختبَرة (`security_invoker`، 011)؛ و`task_dispatch_state` يقرؤه الشريك لمهامه بسياسة 0008 |
| ⟨pb-3⟩ | الكتابة: القبول/الرفض/إعادة البثّ عبر RPC من 0008، التعيين عبر `fn_assign_worker` (**ملكي**)، الدعوة عبر `fn_invite_worker` ← `fn_create_invitation` (0010)، التعطيل/التفعيل عبر `fn_set_worker_active`، اللغة `UPDATE` مباشر بسياسة `workers_partner_all` | الكتابة المحروسة RPC دائماً؛ إدارة الفريق مسموحة بالسياسة منذ 010 عدا ما يمسّ الجلسات والدعوات |
| ⟨pb-4⟩ | نتيجة القبول تُصنَّف من **ردّ `fn_accept_offer` نفسه** (`outcome` jsonb، أو `DETAIL` الاستثناء `22023`) بدالة نقية | 0008 جعلها تعيد `accepted`/`already_accepted`/`slice_full` وترفع `superseded`/`expired`/`withdrawn`/`declined` برمز في `DETAIL` — فلا حاجة لدالة قراءة ثانية (حُذفت `fn_partner_offer_outcome` من الخطة الأولى) |
| ⟨pb-5⟩ | التنبؤ: اللوحة **تقرأ** `task_dispatch_state.risk_stage` و`risk_predicted_finish` المخزَّنين (D-15)، لا معادلة ثانية | القاعدة 21 |
| ⟨pb-6⟩ | الشريك الخاص: سياسات `RESTRICTIVE` (مهام، عروض، وحدات) + سطر حارس في `fn_accept_offer` بعد انتقالها إلى ملف التوزيع | الدالة `security definer` تتجاوز RLS، فالقراءة وحدها لا تكفي |
| ⟨pb-7⟩ | التحديث: استقصاء `GET /api/partner/board` كل 20 ثانية بخطّاف `usePolling` (ملكي، يستهلكه 0014 بـ30 ث و0016 بـ60 ث) | الـRealtime خارج الـMVP، وواتساب قناة الاستعجال |
| ⟨pb-8⟩ | العدّاد يعتمد ساعة الخادم المُرسَلة مع البيانات + `performance.now()` | ساعة جوال خاطئة تُظهر عرضاً منتهياً حيّاً أو العكس |
| ⟨pb-9⟩ | لا تفاؤل في الواجهة: لا فعل يظهر منجزاً قبل تأكيد الخادم | `OffersList` الحالية تُخفي العرض فور اللمس |
| ⟨pb-10⟩ | التعطيل: `fn_set_worker_active(worker, active)` **ذرّية** (تحديث `workers.active` + إبطال جلسات العامل في معاملة واحدة)؛ `fn_resolve_active_role` ملك 0010 (شرط `active = 1`) ولي عليها **اختبار pgTAP فقط** | نصف تعطيل (علم بلا إبطال، أو العكس) ثغرة؛ ولا ملكية متداخلة على 022 |
| ⟨pb-11⟩ | الشاشات التفاعلية على مكوّنات 0009: `Dialog variant="drawer"`، `Field`، `RadioGroup`، `SegmentedControl`، `Banner`، `KitBadge`، و`TaskCard` بواجهة `alert`/`kit` | V-3: `Sheet` حُذفت كمكوّن مستقل؛ لا أبني مكوّناً يشبه ما في 0009 |
| ⟨pb-12⟩ | اختبارات المكوّنات في Node: دوال نقية + `renderToStaticMarkup`، والتفاعل في Playwright (جواب المنسّق: لا jsdom) | `apps/web/vitest.config.ts` بيئة `node` وتضمّ `src/**/*.test.ts` فقط |

## 1. العقد مع التغييرات الشقيقة (افتراضات صريحة)

ما يلي ما نحتاجه من التغييرات الشقيقة. إن اختلف شيء يُعدَّل المحوّل المذكور وحده (آخر عمود) لا الشاشات.

| # | الافتراض | المالك | يُحبَس خلف |
|---|---|---|---|
| A1 | `fn_decline_offer(offer, reason)`؛ الأسباب الخمسة **من 0008** حصراً: `busy` `too_far` `no_staff` `capacity` `other` (§2.4) — ثابت يصدّره `@foumn/core/dispatch`، ولا نسخة محلية | 0008 | `lib/partner/dispatch-rpc.ts` + جدول مفاتيح i18n مُصنَّف بالنوع (نقص مفتاح = فشل ترجمة) |
| A2 | `fn_rebroadcast_task(task, reason)` (D-7): `accepted → offered` للشريك **الآخر من لقطة التوزيع**؛ **تُسحب المهمة فوراً** ويُفرَّغ الشريك والعامل وتُحرَّر الشريحة؛ ترفض خارج `accepted`؛ لا تُعاد على شركتنا. **طلب إلى 0008:** تُدرج إشعار `worker_unassigned` للعامل المفرَّغ (لأن إدراجه في `fn_assign_worker` لا يغطي هذا المسار) | 0008 | `dispatch-rpc.ts` |
| A3 | `task_dispatch_state` يقرؤه `partner_admin` لمهامه (سياسة 0008 §2.1)؛ الأعمدة `risk_stage ∈ none/partner_alerted/ops_alerted` و`risk_predicted_finish` و`primary_partner_id`/`backup_partner_id` (لقطة) | 0008 | `lib/partner/at-risk.ts` |
| A4 | `fn_accept_offer` وحدها مسار القبول، تعيد jsonb (`outcome`) وتُنقل إلى `036_functions_dispatch.sql`؛ 0013 يستدعيها لردّ «قبول» | 0008/0013 | `dispatch-rpc.ts` |
| A5 | `requireRole("partner_admin")` يعيد `scopeId = partners.id` حقيقياً (جدول `partner_admins` في 0010) | 0010 | اعتماد صلب (§13) |
| A6 | `fn_create_invitation(p_kind, p_phone, p_target…)` من 0010: `kind='worker'` يتطلب `workers.id` موجوداً وشركة الداعي، ويُدرج صف `invitation` في الصندوق الصادر بالرمز الخام لـ0013، ولا SMS. قوالب `worker_assigned` و`worker_unassigned` تُسجَّل في سجل 0013 بوسم `notif-emits` | 0010/0013 | `fn_invite_worker` |
| A7 | **0009 يسلّم** (ملحق V-3 الموقَّع) `Dialog`(+`drawer`) · `Banner` · `RadioGroup` · `SegmentedControl` · `Field` · `KitBadge` · `TaskCard` (`alert {tone,label}`، `kit {label,state}`) · `EmptyState` (`illustration`) و**دوال التنسيق من `@foumn/i18n`**: `formatSar` `formatDate` `formatTime` `formatDateTime` (V-5). لا احتياط محلي بـ`Intl` | 0009 | استيراد مباشر — لا ملف `format.ts` عندي |
| A8 | `toE164Saudi` في `apps/web/src/lib/phone.ts` (0010) هو المطبِّع الوحيد؛ SQL يقارن الأرقام فقط | 0010 | `roster-schema.ts` يستورده |
| A9 | في 0010 أداة إبطال جلسات مستخدم (دالة أو حذف من `auth.sessions` بصلاحية مناسبة) تستدعيها `fn_set_worker_active` في معاملتها؛ إن لم تتوفر فالمفعول الفوري يبقى بشرط `active` في الدخول وتُوثَّق الفجوة | 0010 | `fn_set_worker_active` |
| A10 | `usePolling(intervalMs)` ملكي أنا؛ مواقع الاستهلاك الأخرى تمرّر الفاصل | 0012 | `lib/use-polling.ts` |

**ملف SQL لهذا التغيير** غير مرقَّم في §2.2 من وثيقة المراجعة؛ المقترح `086_partner_board.sql` (أول رقم حر بعد 083) ويؤكده المنسّق. يمنح كائناته هو (نمط 070). و**pgTAP ملف واحد: `098_partner_board.sql`** (§2.3). `fn_assign_worker` تُعدَّل **في مكانها في 020** (توقيعها لم يتغير فلا `drop`).

## 2. مصدر البيانات ⟨pb-1⟩⟨pb-2⟩

كل قراءة داخل `withRole("partner_admin", active.userId, active.scopeId, tx => …)` — لا `db()` العاري. ملف واحد
للاستعلامات: `apps/web/src/lib/partner/board-queries.ts` (خادم فقط) يعيد **لقطة** قابلة للتسلسل:

```
BoardSnapshot {
  serverNow: ISO          // العدّاد (⟨pb-8⟩) ووقت «آخر تحديث»
  offers:   OfferCard[]   // من fn_partner_offer_cards()
  day:      "today"|"tomorrow"
  groups:   { exceptions, accepted, active, completed } : BoardTask[]
  roster:   { id, name, lang, active, firstLoginPending }[]
  load:     { workerId, windowStart, windowEnd }[]     // لترتيب القائمة القصيرة
  facts:    { activeWorkers, assignedUnits }           // للحالة الفارغة
}
```

| الجزء | المصدر | ملاحظة |
|---|---|---|
| العروض المفتوحة | `fn_partner_offer_cards()` | تعيد: معرّف العرض والمهمة، النمط (`sequential`/`broadcast`)، `expires_at`، تسمية الوحدة والحي، نافذة المهمة، **نصيب الشريك** (هللات) عبر `fn_task_partner_share_halalas`، وجود حقيبة. **لا** سعر مضيف ولا رمز دخول ولا هوية مضيف ولا شريك آخر. تفلتر `partner_id = current_app_org()` و`response = 'pending'` و`expires_at > now()`، وتفشل مغلقة عند هوية فارغة (rev-05). تنسيق المبلغ بـ`formatSar` |
| المهام | `partner_visible_tasks` ⨝ `partner_safe_properties` ⨝ `workers` (الاسم) ⨝ `task_dispatch_state` (`risk_*` ولقطة الشريكين) ⨝ `kits` (الاسم عبر `kit_id`) | حدود اليوم تُحسب في Node (`lib/partner/day.ts` فوق `packages/core/src/time/riyadh.ts` — القاعدة 4) وتُمرَّر حدوداً UTC؛ **ممنوع** `at time zone` ثانٍ |
| تقدّم قائمة التحقق | عدّ `checklist_results` للجارية | سياسة `checklist_results_partner_select` القائمة؛ إن لم تفِ يُحذف الشريط ولا تُوسَّع السياسة |
| العمّال | `workers` بسياسة `workers_partner_all` | `user_id is null` ⇒ «بانتظار الدخول الأول» |
| الحمل | `partner_visible_tasks` للمسنَدة في اليوم نفسه | للقائمة القصيرة وتنبيه التداخل |

**المجموعات** (القيم المعيارية حرفياً؛ `scheduled`/`offered` لا مجموعة لهما — المعروضة في قسم العروض؛ `cancelled` تُخفى):

| المجموعة | الحالات | ملاحظة |
|---|---|---|
| متعثرة ومعترض عليها (**أولاً** إن وُجدت) | `escalated` · `disputed` | لا شرط إضافي: `partner_id` يُملأ عند القبول فقط (§2.4)، فكل صف يعيده العرض الآمن قبلته هذه الشركة |
| مقبولة | `accepted` | ترتيب داخلي: بلا عامل ← عامل معطَّل ← معيَّنة |
| في الطريق وجارية | `en_route` · `in_progress` | |
| مكتملة | `completed` · `verified` · `billed` | + رقاقة «بانتظار رفع الصور» عند `pending_upload` (منطقية فقط) |

**الحقيبة:** تُعرض بـ`KitBadge {label, state}` من 0009 عبر `TaskCard.kit` (V-3): `label` اسم الحقيبة من `kits.name`،
و`state` من القيم التي يعرّفها 0009. **لا جدول محلي لمستوى الحقيبة** (حُذف `kit-tier.ts` من الخطة الأولى)،
ولا مستوى مخمَّن؛ مهمة بلا `kit_id` بلا شارة.

## 3. التدفقات الكتابية

### 3.1 القبول ⟨pb-3⟩⟨pb-4⟩⟨pb-9⟩

```
OfferCard.قبول ─► acceptOffer({offerId}) [Server Action]
   1. requireRole("partner_admin")           (دفاع بالعمق)
   2. zod: offerId uuid
   3. withRole(tx) → select fn_accept_offer(:offerId)
        ردّ jsonb: outcome = accepted        → {ok, outcome:"accepted"}
                              already_accepted → {ok, outcome:"already_mine"}  (واتساب سبق — نجاح لا خطأ)
                              slice_full     → {ok:false, reason:"capacity"}   (رُفض تلقائياً داخل الدالة)
        استثناء 22023 و DETAIL ∈ superseded / expired / withdrawn / declined
                                          → {ok:false, reason:<DETAIL>}
        معرّف ليس لشريكي أو معدوم           → {ok:false, reason:"not_found"} (الرد نفسه — لا تسريب وجود)
        غير ذلك (شبكة/خادم)                → {ok:false, reason:"network"} — البطاقة وزرّها يبقيان
```

- التصنيف → رسالة ووضع في `lib/partner/offer-outcome.ts` (دالة نقية بجدول حقيقة، تُختبر بكل القيم). `superseded` ⇒
  «أُسندت المهمة لشريك آخر» بلا اسم؛ `expired` ⇒ «انتهت مهلة العرض»؛ `withdrawn` ⇒ «أُلغيت المهمة»؛ `declined` ⇒ «سبق رفضه»؛
  `capacity` ⇒ «لا طاقة لديكم في هذه الفترة — رُفض العرض تلقائياً».
- قراءة `DETAIL` من خطأ postgres.js (`error.detail`)؛ يُختبر على قاعدة محلية لا بالمحاكاة وحدها.
- **واتساب = لوحة:** 0013 يستدعي `fn_accept_offer` نفسها (A4). مسار قبول واحد ⇒ لا حالتان لتُزامَنا.
- **لا تفاؤل:** `resolved[offer.id]` قبل `await` في `OffersList` الحالية تُحذف. الانتظار = زر معطّل بدوّار وبقاء البطاقة.

### 3.2 الرفض

لمسة «رفض» تفتح `Dialog variant="drawer"` بخمسة أسباب في `RadioGroup` بأزرار كاملة العرض؛ اختيار السبب يرسل (لمسة واحدة)،
والإغلاق دون اختيار لا يرسل. القائمة **مستوردة** من 0008 (A1) — لا قائمة SQL مقابلة عندي ولا حارس مقارنة؛ حارسي مفاتيح الترجمة
المصنَّفة بنوع `Record<DeclineReason, MessageKey>` (إضافة سبب في 0008 تكسر البناء حتى يُترجم).

### 3.3 التعيين وإعادة التعيين ⟨pb-3⟩

`fn_assign_worker` (020) **ملكي**، تُشدَّد في مكانها (القاعدة 21)، و0008 يحذف بند الإشعار من جهته (§2.1):

1. العامل `active = 1` وإلا استثناء برمز مستقر `worker_inactive` (22023)؛ وعامل شركة أخرى مرفوض (القائم).
2. نفس العامل المسنَد حالياً ⇒ بلا أثر (لا حدث ولا إشعار مكرّر).
3. تغيّر العامل ⇒ حدث `worker_assigned` في `task_events` (`from`/`to` في `meta`)، وصف `notifications` للجديد (`worker_assigned`،
   `lang = workers.lang`) وللسابق إن وُجد (`worker_unassigned`) — **في المعاملة نفسها**. الحمولة: تسمية الوحدة والحي والنافذة، بلا رمز دخول
   ولا بيانات ضيف (ثابت 5). السطران يحملان وسم `-- notif-emits: worker_assigned, worker_unassigned` (§2.4).
4. الحالة تبقى `accepted`؛ بعد `en_route` ترفض الدالة (الشرط القائم) فلا يعرض الزر.

ترتيب القائمة القصيرة دالة نقية `lib/partner/shortlist.ts`: (١) بلا تداخل نافذة، (٢) أقل مهام في اليوم، (٣) الاسم بـ`localeCompare("ar")`.
التداخل **تنبيه لا منع**. العرض بـ`RadioGroup` داخل `Dialog variant="drawer"`.

### 3.4 البثّ للاحتياطي (D-7)

الزر يظهر على المهمة المعلَّمة **حين تحمل لقطة التوزيع شريكاً آخر غير شركتنا** (`primary_partner_id`/`backup_partner_id` في
`task_dispatch_state`) — فالمقصود «الآخر» لا «الاحتياطي» حرفاً حين نكون نحن الاحتياطي؛ وإلا يظهر «لا يوجد شريك احتياطي — تواصل
مع العمليات». اللمسة تستدعي `fn_rebroadcast_task` (A2) بسبب ثابت تحدده 0008. **الدلالة: المهمة تُسحب فوراً** من الشركة (تُفرَّغ من
الشريك والعامل)، فتغادر اللوحة عند اللقطة التالية، ويُعرض على العميل فوراً تأكيد «بُثّت للاحتياطي وسُحبت من لوحتك». لا زر يبقى للتكرار؛
وتكرار الطلب من شبكة بطيئة تُجيب عنه الدالة بأنها لم تعد `accepted` فيُعامَل نجاحاً عاجزاً (idempotent) لا خطأً. بما أنه فعل لا رجعة
فيه بعد اللمسة، يُسأل: هل تلزم خطوة تأكيد؟ (سؤال 8) — الافتراض: لا، تنفيذاً لـ«بلمسة» وتخفيفاً بالنص الواضح على الزر
(«بثّ للاحتياطي — تُسحب من لوحتك»).

### 3.5 إدارة العمّال ⟨pb-3⟩⟨pb-10⟩

| الفعل | الآلية | ملاحظات |
|---|---|---|
| إضافة | `fn_invite_worker(p_phone, p_name, p_lang)` `security definer` | تفحص أولاً ثم تُنشئ `workers` (`user_id` فارغ) ثم **تستدعي `fn_create_invitation('worker', …)`** (A6) في المعاملة نفسها؛ لا إدراج مستقل في الصندوق الصادر ولا قالب `worker_invite` (حُذف) ولا SMS. تعيد `(worker_id, outcome)` بـ`outcome ∈ created / exists_active / exists_inactive / unavailable`. `unavailable` تغطي «نشط لدى شركة أخرى» **وكل ما لا نريد كشفه** برسالة واحدة. الصيغة: SQL يقارن الأرقام فقط (`^9665[0-9]{8}$` بعد إزالة غير الأرقام) |
| تطبيع الجوال | `lib/partner/roster-schema.ts` (Zod 4) يستورد `toE164Saudi` (0010) | لا مطبِّع ثانٍ؛ حارس تطابق صيغة SQL مع TS = متجهات الاختبار التي تصدّرها 0010 (أو مصفوفة مشتركة صغيرة إن لم تصدّرها) تُشغَّل على الجهتين |
| اللغة | `UPDATE workers SET lang` | سياسة `workers_partner_all` القائمة؛ قيد Zod `ar/en/ur` |
| تعطيل/تفعيل | `fn_set_worker_active(p_worker_id, p_active)` `security definer` | **ذرّية**: للـ`partner_admin` صاحب العامل أو `ops`؛ تحدّث `active` وتُبطل جلسات العامل (A9) في المعاملة نفسها؛ تعيد عدد مهامه المفتوحة (إعلامي، يُعرض قبل التأكيد بقراءة سابقة)؛ عامل شركة أخرى ⇒ `not_found`. الحارس `fn_guard_workers_self_managed_columns` يقيّد دور `worker` فقط فلا يمنعها |

**الدخول:** `fn_resolve_active_role` ملك 0010 ويتضمن `workers.active = 1`. لا أعدّلها؛ أكتب في `098` **اختباراً** يكسر لو عاد فرع نشط
بلا الشرط (العامل المعطَّل لا يعيد دوراً؛ والمفعَّل يعيده). أثر مقصود: الجلسة القائمة تفقد دورها عند أول طلب لأن الدور يُحلّ لكل طلب.

**مهام العامل المعطَّل:** تبقى `assigned_worker_id` (لا `UPDATE` جماعي بلا إذن المدير)؛ اللوحة تعلّمها وتتيح إعادة التعيين قبل `en_route`.
بعده: العلامة + «تواصل مع العمليات» (0014).

**الموافقة (PDPL):** إرسال واتساب دعوةً لرقم عامل لم يوافق بعد — مراجعة `data-privacy-officer` مهمة في 0013 (D-4)؛ لا أحجز صفاً ولا أخترع
علامة حمولة هنا، والسياسة التي تحددها 0013 تسري على صف `invitation` من `fn_create_invitation`.

## 4. التنبؤ دون نسخة ثانية ⟨pb-5⟩

القرار D-15: مصدر واحد في 0008 (`predictedMarginMinutes` على تقويم SLA)، **مخزَّن** في `task_dispatch_state`. لذا:

- المحوّل `lib/partner/at-risk.ts` يقرأ `risk_stage` و`risk_predicted_finish` ويعيد `Map<taskId, { stage, predictedFinishAt }>`. أي
  `risk_stage <> 'none'` ⇒ علامة. `ops_alerted` تضيف سطر «العمليات تتابع المهمة».
- **الحارس** (القاعدة 21): اختبار معماري في `apps/web` يفشل لو ظهر `willMissWindow` أو `willMissWindowWithCalendar` أو
  `predictedMarginMinutes` أو `travelMinutes` تحت `src/components/partner` أو `src/lib/partner` أو `app/**/(partner)`.
- العرض عبر `TaskCard alert={{ tone: "needs-attention", label: "لن تلحق" }}` (V-2) + سطر «نتوقّع الانتهاء 4:25 م» بـ`formatTime`
  (توقيت الرياض). أيقونة `AlertTriangle` + نص + نغمة `needs-attention` — **ليست `failed`** (محجوزة للمتعثرة فعلاً). تظهر العلامة للمسنَدة
  قبل `en_route` ولا تُخزَّن محلياً: تزول بزوال السبب عند اللقطة التالية (`fn_dispatch_clear_risk` عند 0008).
- **V-1:** لأن `kit` و`needs-attention` متطابقان فعلياً في التوكنز، تُفرَّق العلامة عن الحقيبة بالأيقونة والنص دائماً
  (`AlertTriangle` + «لن تلحق» ≠ `PackageCheck` + اسم الحقيبة).

## 5. الشريك الخاص ⟨pb-6⟩

نطاق المتطلب: الشريك الخاص **الشركة** التي لها `partner_admin`. الشريك الخاص **الفرد** يملك دور `worker` فقط ولا يفتح هذه اللوحة، ويُسند
إليه آلياً بلا عرض (D-8، 0008 `fn_dispatch_assign_private`)؛ لا يخصّني.

التهديد: وحدة مضيف آخر تصل إلى شريك خاص (إعداد خاطئ). 0008 يمنع الإنشاء (`partner_mismatch` عند البدء) وهذا خط الدفاع الأخير:

- `fn_partner_may_see_property(p_property_id, p_partner_id)` — `security definer` `stable`، `search_path = pg_catalog, public, pg_temp` (rev-06):
  `true` للشبكة؛ وللخاص إن كان `properties.org_id = partners.org_id`؛ وإلا `false`؛ المدخل الفارغ ⇒ `false` (يفشل مغلقاً). `security definer`
  لازم: سياسة على `properties` لا تستعلم `properties` من داخلها (فخ التكرار اللانهائي في 010).
- سياسات `AS RESTRICTIVE FOR SELECT` على `turnover_tasks` و`task_offers` و`properties` تضيف الشرط لـ`partner_admin` وتُجمع بـ`AND` فلا
  توسّع شيئاً. ما يستعلم `turnover_tasks` داخل سياساته (`task_events`، `task_photos`، `checklist_results`، `task_dispatch_state`) يرثها لأن
  الاستعلام الفرعي يُقيَّم بصلاحيات المستدعي — **يُثبَت بـpgTAP لا بالاعتقاد**.
- `partner_visible_tasks` لا يُعاد إنشاؤه (`security_invoker` فيرث).
- `fn_accept_offer` (`security definer`) تحتاج فحصاً صريحاً. الدالة صارت ملك 0008 في `036_functions_dispatch.sql` (§2.1)، وترتيب الدمج
  **0008 ← 0012 (هذا السطر فقط)**: استدعاء `fn_partner_may_see_property` ورفض `42501`. لا أعدّل 020 لأجلها.
- خارج هذا التغيير: منع المضيف من تعيين شريك خاص لا يخصّه عند الكتابة (0015).

## 6. التحديث الدوري بلا Realtime ⟨pb-7⟩⟨pb-8⟩

- `GET /api/partner/board?day=today|tomorrow` (`Cache-Control: no-store`) يستدعي `getBoardSnapshot` نفسها التي يستدعيها الـServer Component —
  مصدر استعلام واحد، حارسه اختبار استيراد.
- **`usePolling` ملكي** (`apps/web/src/lib/use-polling.ts`، نواة جدولة نقية `polling-schedule.ts` قابلة للاختبار في Node):
  `usePolling({ intervalMs, task })` يعيد `{ stale, lastOkAt, refresh }`؛ يعمل والتبويب مرئي (`visibilitychange`) والشبكة متصلة (`online`)؛
  تحديث فوري عند العودة؛ بعد 3 إخفاقات متتالية يتباطأ إلى ثلاثة أضعاف الفاصل (حدّ أعلى 60 ث) ونجاح واحد يعيده. الفاصل **ثابت لكل شاشة**
  من §2.4: الشريك 20 ث (`PARTNER_POLL_MS`)، 0014 يمرّر 30 ث، 0016 يمرّر 60 ث.
- **لماذا لا Realtime:** (١) `01-scope-mvp.md` يخرج «Realtime المتقدم»؛ (٢) غير مقيس مع RLS على كرانل (القاعدة 12)؛ (٣) أقل مهلة عرض
  `min(30, slack/3)` دقائق و20 ثانية جزء صغير منها، والاستعجال الحقيقي يصل بالواتساب (0013).
- **العدّاد ⟨pb-8⟩:** اللقطة تحمل `serverNow`؛ العميل يحسب `now = serverNow + (performance.now() − t0)` ويمرّره إلى `CountdownTimer` (نقيّ:
  يأخذ `now`). القبول يُفحص دائماً في الخادم (`expires_at <= now` في `fn_accept_offer`) فالعدّاد عرض لا إنفاذ.
- ملاحظة وصولية: `CountdownTimer` يحمل `aria-live="polite"` يتغير كل ثانية فيُغرق قارئ الشاشة؛ يُطلب من 0009 `aria-live="off"` مع إعلان
  العتبات؛ وإن لم يفعل نُجريه بتعديل صغير (`tasks.md` §4).

## 7. الشاشات الأربع وحالاتها

`offers` و`day-board` قسمان في مسار واحد (`/partner`)، و`assign-worker` `Dialog` تفاعلي، و`workers` مسار مستقل. لكل شاشة
`design/stitch/partner/<id>/spec.md` من `_TEMPLATE/spec.md` (المجلدات اليوم فارغة)، ولا كود قبل `approved` + `CHECKLIST.md`. إن لم يتوفر
تصدير Stitch يُقبل `spec.md` عكسي مع لقطات معاينة حيّة (V-7).

| الشاشة | المسار | المكوّنات (0009 أولاً) | الإجراء الأساسي (لكل بطاقة/صف — V-8) |
|---|---|---|---|
| `partner/offers` | `/[locale]/(partner)/partner` (قسم أعلى) | `Card` + `CountdownTimer` + `Button size="lg"` + `Dialog drawer` + `RadioGroup` | «قبول» (تركوازي)؛ «رفض» ثانوي |
| `partner/day-board` | نفسه (قسم أسفل) | `SegmentedControl` (اليوم/غداً)، `TaskCard` بـ`alert`/`kit`، `Banner`، `EmptyState` (`illustration`)، `Skeleton` | «عيّن عاملاً» على المقبولة بلا عامل؛ «بثّ للاحتياطي» **`primary`** على المعلَّمة (V-2) |
| `partner/assign-worker` | `Dialog variant="drawer"` داخل `/partner` | `Dialog`، `RadioGroup`، `EmptyState` | «تعيين» (تركوازي) |
| `partner/workers` | `/[locale]/(partner)/partner/workers` | `Card`، `Dialog drawer` (الإضافة والتأكيد)، `Field`، `SegmentedControl` (اللغة)، `Banner` | «أضف عاملاً»؛ عند الخلوّ هو الوحيد |

| الحالة | offers | day-board | assign-worker | workers |
|---|---|---|---|---|
| **فارغة** | القسم يختفي؛ إن خلت اللوحة كلها فالحالة الفارغة بحقائقها | مجموعة بلا مهام لا تُرسم؛ «لا مهام اليوم» + حقائق | لا عمّال نشطون ⇒ `EmptyState` + رابط «أضف عاملاً» | بلا عمّال ⇒ `EmptyState` بإجراء أساسي وحيد |
| **تحميل** | `Skeleton` بشكل بطاقة العرض | `Skeleton` بشكل `TaskCard` ×3 | صفوف `Skeleton` | صفوف `Skeleton` |
| **خطأ** | `Banner` «قد تكون البيانات قديمة» + إعادة محاولة؛ فشل الفعل ⇒ رسالة سطرية | نفسه | رسالة داخل الـ`Dialog` + إعادة | رسالة + إعادة |
| **RTL** | منطقية فقط؛ العدّاد `dir="ltr"` | تبويبان نصيّان بلا أسهم | `Dialog` من الأسفل | الجوال `dir="ltr"` |
| **داكن** | توكنز تتبدّل وحدها | `needs-attention` على الداكن | — | — |
| **360px** | الزرّان عموديان بعرض كامل تحت 400px | زر البثّ بعرض كامل | `Dialog` ≤ 85dvh بتمرير داخلي | الإضافة في `Dialog` لا صفحة |
| **خاصة** | منتهٍ، مُغلق لشريك آخر، أُلغي، لا طاقة، قيد الإرسال، فشل اتصال | معيَّنة، بلا عامل، عامل معطَّل، «لن تلحق»، «العمليات تتابع»، «بُثّت وسُحبت»، لا شريك آخر، `pending_upload` | عامل ذو تداخل | بانتظار الدخول، معطَّل، تأكيد التعطيل بعدد المهام، رقم مكرر/غير صالح/غير متاح |

**قرار الحالة الفارغة:** لا بيانات تجريبية موسومة؛ مدير الشركة قد يلمس «قبول» على عرض ظنّه حقيقياً. «الشاشة الأولى تُظهر الحقيقة» تتحقق
بحقائبه الفعلية (فريق، وحدات، ما ينتظره).

**الأهداف:** `Button size="lg"` (48px) لكل إجراء على اللوحة؛ الحالي `size="sm"` (32px) مخالفة تُصحَّح (أحمد في سيارة).

**معرّفات الاختبار (`data-testid`، يطلبها 0019 §2.7):** `offer-card` · `offer-countdown` (يلفّ `CountdownTimer`) · `offer-accept` ·
`offer-decline` · `decline-reason` (مع `data-reason`) · `assign-worker-open` · `assign-worker-option` (مع `data-worker-id`) ·
`assign-worker-confirm` · `task-rebroadcast`. القاعدة (0009): `getByRole`/`getByLabel` أولاً، والمعرّف حيث لا يكفي.

## 8. التوكنز والخطوط والأيقونات

- **الألوان:** `--fn-*` فقط. `accent` لإجراء البطاقة الأساسي. **«لن تلحق» و«عامل معطَّل — أعد التعيين» و«بانتظار الرفع»: `status-needs-attention*`**؛
  `status-failed*` للمتعثرة فعلاً فقط؛ «بثّ للاحتياطي» **`primary`** لا `danger` (V-2: إجراء تعافٍ؛ `danger` للهدّام). «بانتظار الدخول الأول»:
  `status-scheduled*`. الكهرماني `kit` لشارة الحقيبة وحدها، وتُفرَّق عن `needs-attention` بالأيقونة والنص (V-1). لا hex خام.
- **الخطوط:** عناوين الأقسام `font-display` (Readex Pro، أوزان 0009)؛ الجسم Plex Sans Arabic؛ **العدّاد والمبالغ وأرقام الجوال بـ`font-mono`**
  (IBM Plex Mono) مع `tabular-nums`. الأوزان وارتفاعات السطر من 0009 (V-4) — لا قيمة مخترعة. اللغة تُكتب في الواجهة «الأردية».
- **الأيقونات (Lucide، `currentColor`):** `Timer`/`Clock`، `Check`، `X`، `AlertTriangle`، `Send`، `UserPlus`، `UserX`، `RotateCcw`، `WifiOff`،
  `RefreshCw` — لا اتجاهية فلا تُعكس. حارس الأسماء (القاعدة 14): اختبار يستورد القائمة من الحزمة.
- **الحركة:** انتقال حالة فقط 120–200ms؛ `prefers-reduced-motion` يعطّلها.
- **الأرقام والتواريخ (V-5):** كلها من `@foumn/i18n` (`formatSar` `formatDate` `formatTime` `formatDateTime`)؛ لا `Intl` في كودي.

## 9. الوصولية

- البطاقة `<li>`؛ العدّاد `role="timer"` (انظر §6)؛ أسماء الأزرار تتضمن الوحدة («قبول عرض شقة 3 — العزيزية»).
- `Dialog`: حبس التركيز وإعادته و`Esc` (من 0009)؛ `RadioGroup` بالأسهم.
- التركيز المرئي وAA فاتح وداكن؛ لا معلومة بلون وحده («لن تلحق» نص+أيقونة؛ المنتهي نص «انتهى العرض»).
- رسائل النتيجة في منطقة `aria-live="polite"` سطرية على البطاقة (V-8: الخطأ سطري، النجاح Toast إن لم يغيّر القائمة).

## 10. كل نسخة ثانية وحارسها (القاعدة 21)

| الحقيقة | النسخة الثانية | الحارس |
|---|---|---|
| معادلة التنبؤ | لا نسخة — اللوحة تقرأ المخزَّن | اختبار معماري يمنع أسماء الدوال تحت مسارات الشريك |
| أسباب الرفض | لا نسخة محلية (مستوردة من 0008) | `Record<DeclineReason, MessageKey>` بالنوع |
| صيغة الجوال | `toE164Saudi` (0010) ↔ regex الأرقام في SQL | متجهات 0010 على الجهتين |
| أسماء دوال RPC | جدول `dispatch-rpc.ts` | اختبار يقرأ `packages/db/sql/*.sql` ويؤكد وجود كل اسم |
| نافذة «اليوم» | `riyadh.ts` يحسب؛ لا SQL ثانٍ | الاستعلام يستقبل حدوداً؛ اختبار نصي يمنع `at time zone` في `board-queries.ts` |
| سياسة الشريك الخاص | قراءة (RESTRICTIVE) + قبول (`fn_accept_offer`) | pgTAP 098 يختبر المسارين |
| لقطة اللوحة | الصفحة والمسار | كلاهما يستدعي `getBoardSnapshot` (اختبار استيراد) |
| دخول العامل المعطَّل | شرط `active` في 0010 | اختبار 098 (لا أملك الدالة) |
| `supabase/migrations` | مولَّدة من `packages/db/sql` | حارس CI + `npm run supabase:migrations` |
| تكافؤ مفاتيح i18n | ar/en/ur | `messages.test.ts` |

## 11. البدائل المرفوضة

| البديل | لماذا رُفض |
|---|---|
| Supabase Realtime للعروض | خارج الـMVP، غير مقيس مع RLS على كرانل، والاستعجال بالواتساب |
| `router.refresh()` فقط | لا يكشف الفشل فلا يظهر «بيانات قديمة» |
| Server Action للاستقصاء | الأفعال تُسلسَل وللكتابة؛ `GET` أبسط وقابل للاختبار |
| دالة `fn_partner_offer_outcome` لتصنيف الفشل | 0008 تعيد `outcome` وتضع رمز السبب في `DETAIL` — الدالة نسخة ثانية |
| توسيع `turnover_tasks_partner_select` بفرع «عرض معلّق» (§7 في 0008) | يكشف أعمدة السعر (RLS لا يفلتر أعمدة) ويتصادم مع الجداول التابعة؛ حُذف من 0008 وصارت `fn_partner_offer_cards` المسار |
| تعديل `fn_resolve_active_role` من 0012 | ملك 0010؛ ملكيتان على 022 تتصادمان |
| مكوّن `Sheet` أو `AddWorkerSheet` | V-3: `Dialog drawer` الوحيد؛ ومكوّن بحقول أصلية يدخل `FIELD_FILES` بلا داعٍ — نستعمل `Field` |
| جدول محلي لمستوى الحقيبة | `KitBadge {label,state}` من 0009 |
| احتياط `Intl` ريثما يصل 0009 | V-5: التنسيق من `@foumn/i18n` فقط |
| UPDATE مباشر لـ`workers.active` | نصف تعطيل بلا إبطال جلسات |
| إدراج `worker_invite` مستقل في الصندوق الصادر | D-9: مدخل واحد `fn_create_invitation` |
| `danger` لزر البثّ ولون `failed` للتنبؤ | V-2 |
| بيانات تجريبية موسومة في اللوحة الفارغة | خطر قبول عرض وهمي |
| `@testing-library/react` + jsdom | جواب المنسّق: لا |
| جدول بدل بطاقات | الجوال أولاً؛ `TaskCard` المشترك |
| نص حر لسبب الرفض | سائق يقود؛ والقائمة قابلة للعدّ في 0014 |

## 12. الاختبارات

- **pgTAP بدور `foumn_app` — ملف واحد `098_partner_board.sql`:** الشريك الخاص (قراءة وقبول)، `fn_partner_offer_cards`، `fn_assign_worker`
  المشدَّدة، `fn_invite_worker`، `fn_set_worker_active` (ذرّية)، واختبار دخول العامل المعطَّل (على `fn_resolve_active_role` من 0010).
- **Vitest (Node):** `board-groups` · `shortlist` · `offer-outcome` · `roster-schema` · `day` (حدود الرياض) · `at-risk` · `dispatch-rpc` ·
  `polling-schedule` · مكوّنات بـ`renderToStaticMarkup` · اختبارات الحراس.
- **Playwright** (Pixel 7 + سطح مكتب): قبول، قبول بعد واتساب، انتهاء المهلة، رفض بسبب، تعيين وإعادة تعيين، بثّ وسحب، إضافة وتعطيل عامل (ودخوله
  مرفوض)، شريك خاص، قطع الشبكة، لقطات فاتح/داكن.
- لا أمر يكتب على الحيّة من وكيل فرعي (القاعدة 23).

## 13. المخاطر والترتيب

| الخطر | التخفيف |
|---|---|
| **A5:** بلا ربط `partner_admin` (0010) لا اختبار عبر الواجهة | تُبنى الاستعلامات وpgTAP الآن؛ التحقق بالواجهة بعد 0010 |
| رقم ملف SQL غير محجوز | `086_partner_board.sql` مقترح، يؤكده المنسّق |
| تعديل `fn_assign_worker` في 020 من 0008 و0012 | حُسم: الدالة ملكي؛ 0008 يحذف بند الإشعار |
| `fn_accept_offer` تنتقل إلى 036 | سطري يُضاف بعد دمج 0008 فقط |
| الإشعار قبل اعتماد قوالب Meta | الصف يُكتب ويبقى `pending` |
| ملحق 0009 لم يُوقَّع/يُنفَّذ بعد | الشاشات لا تبدأ قبله؛ لا بدائل محلية |

## 14. الأسئلة المفتوحة

1. هل يطلب 0008 من `fn_rebroadcast_task` إدراج `worker_unassigned` (A2)؟ — طلب أُرسل لا قرار.
2. شكل إبطال الجلسات في 0010 (A9).
3. قيم `state` في `KitBadge` من 0009 وما يُمرَّر منها للمهمة المسنَدة.
4. رقم ملف SQL (§1).
5. صورة العامل خارج النطاق (يُقترح 0011).
6. تعيين `reason` في إعادة البثّ (قيمة ثابتة يحددها 0008).
7. هل يُرسَل الرمز الخام ليُعرض للمدير نسخةً احتياطية إذا تأخر اعتماد قالب الدعوة عند Meta؟ — قرار 0010/0013.
8. هل يلزم تأكيد قبل «بثّ للاحتياطي» لأنه يسحب المهمة؟ — الافتراض: لا.

**أُجيبت:** علامة «لن تلحق» = `task_dispatch_state.risk_stage`؛ لا jsdom؛ «القادمة» خارج النطاق (اليوم والغد فقط، تُعيَّن المقبولة عند اقتراب يومها)؛ مستوى الحقيبة عبر `KitBadge`؛ أسباب الرفض من 0008؛ الدخول المعطَّل ملك 0010.
