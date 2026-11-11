# Tasks — 0008 محرك التوزيع

**الترتيب مقصود:** الحراس (متجهات التكافؤ) أولاً لأن نسختَي السياسة لا تتباعدان إلا إن وُجدتا
بلا حارس؛ ثم `core` النقي؛ ثم المخطط؛ ثم الدوال — كل دالة باختبار pgTAP فاشل قبلها، بدور
`foumn_app`؛ ثم الإشعارات؛ ثم المسار والإجراءات. **لا شاشة في هذا التغيير** (لا قسم «اعتماد
التصميم»، ولا Stitch). لا `npm install` من وكيل فرعي.

الرمز ⟨D-§⟩ يحيل إلى قسم في `design.md`.

## 0 — قبل الكتابة

- [ ] قراءة `openspec/specs/dispatch/spec.md` و`notifications/spec.md` و`design.md` هذا
- [ ] التحقق من اكتمال 0006 و0007 (أو ثبات واجهتيهما): ‏`slack_minutes` يُكتب عند إدراج
      المهمة وعند تعديل الحجز، ومصدر مدة التنفيذ القانوني محسوم ⟨OQ7⟩
- [ ] تنسيق مع `foumn-rls-guardian` على قائمة §13 قبل لمس `010`/`011`/`020`، ومع 0007 على `030` و`fn_create_manual_task` (§2-ب أدناه)
- [ ] الرجوع إلى `docs/product/05-mvp-change-review.md` (D-6، D-7، D-8، D-15، وجدول الملكية §2): ملف SQL الخاص بي `036`، وأرقام pgTAP `080`–`087`، و`035` ملك 0006
- [ ] تشغيل `npm run test` و`npm run test:rls --workspace=@foumn/db` على الأساس وتدوين العدد
      (15 ملف pgTAP / 297 تأكيداً وقت الكتابة) لمقارنته في البند 10

## 1 — الحراس: متجهات التكافؤ ⟨D-§9⟩

- [ ] اختبار فاشل: `parity-vectors.test.ts` يقرأ `packages/core/src/dispatch/parity-vectors.json`
      ويتحقق من `offerDeadline` و`shouldBroadcast` و`capacitySliceOf` ومعرّفات القوالب — الملف غير موجود فيفشل
- [ ] اختبار فاشل: `transition-vectors.test.ts` يقرأ `packages/core/src/state/transition-vectors.json` ويتحقق أن
      `TASK_TRANSITIONS` يساويه صفاً بصف (من، إلى، الأدوار) — **0008 يبدأ هذا الملف** وكل تغيير لاحق يضيف صفه
- [ ] كتابة `parity-vectors.json`: مهلة (slack: −30، 0، 2، 3، 60، 89، 90، 91، 1439، 1440، 1441)،
      بثّ (1439 ← true، 1440 ← false)، شرائح (`2026-11-05T00:00+03` ← `00:00-04:00`،
      `15:59` ← `12:00-16:00`، `16:00` ← `16:00-20:00`، `23:59` ← `20:00-24:00`)، انتقالات،
      قوالب
- [ ] كتابة `transition-vectors.json` بالجدول القائم كاملاً + صفوف 0008: `scheduled→accepted` (system)،
      `scheduled→escalated` (system, ops)، `accepted→offered` (partner_admin, ops)، مع `owner` لكل صف وحقل `probe` اختياري
- [ ] اختبار فاشل لمولّد `gen-dispatch-parity.mjs` (يُنتج SQL ثابتاً من JSON ثابت — snapshot)
- [ ] كتابة المولّد (يقرأ الملفين) وتوليد `081_dispatch_parity.sql` (سياسة + شرائح + قوالب + صفوف `probe` من الانتقالات) (يفشل أولاً لأن الدوال SQL غير موجودة، ثم يمرّ في البند 4)
- [ ] خطوة CI: إعادة التوليد ثم `git diff --exit-code` ⟨**اسأل أولاً** — تعديل `.github/workflows/`⟩

## 2 — `packages/core` (اختبار ثم تنفيذ، لكل بند)

- [ ] `policy.ts`: ثابت `MIN_OFFER_DEADLINE_MINUTES = 1`، دالة `hasUsableSlack(slack)`
      (slack < 3 ⇒ false)، `capacitySliceOf(instant)`، `capacitySlicesForWindow(windowStart,
      latestStart)`، `RISK_OPS_GRACE_MINUTES = 10`
- [ ] `travel.ts` (جديد): `DEFAULT_TRAVEL_MINUTES = 30`، واجهة `TravelEstimator`،
      `estimateTravelMinutes(district, table)` — حالة حيّ بلا تقدير ← 30
- [ ] `prediction.ts`: اختبارات ثم `predictedMarginMinutes` (= دقائق العمل حتى نهاية النافذة − (تنقّل + مدة)) و`willMissWindowWithCalendar` (= الهامش < 0)، **وتصديرهما** من `packages/core/src/index.ts` ليستهلكهما 0012/0014/0016 دون إعادة حساب (D-15) — الحالات: حدّ مطابق
      (14:00+120 = 16:00 ← هامش 0 ← false، 14:01 ← هامش −1 ← true)، بعد «في الطريق» (travel = 0)، الجمعة
      (نهاية 14:00، الآن 11:10، 80 دقيقة مطلوبة ← true لأن المتاح 50)، نافذة منتهية ← true
- [ ] `state/machine.ts`: اختبار ثم ثلاث قواعد: `scheduled → accepted` (`system`)، `scheduled → escalated` (`system`, `ops`)،
      `accepted → offered` (`partner_admin`, `ops`)، وتحديث اختبار تغطية كل الحالات؛ يطابق `transition-vectors.json`
- [ ] `dispatch/events.ts` (جديد): معرّفات القوالب وأنواع أحداث `task_events` وأسباب التصعيد
      كثوابت مُصدَّرة (مصدر واحد في TS)
- [ ] تصدير الجديد من `packages/core/src/index.ts`

## 2-ب — إصلاح مقارنات `NULL` (قبل أي تفريغ لـ`partner_id`) ⟨D-§3-ب⟩

- [ ] pgTAP فاشل في `083`: `partner_admin` لشريك P2 يلغي مهمة `offered` لا شريك لها ← **يُرفض** (`42501`)
      والمهمة تبقى `offered`؛ وكذلك صاحب العرض المعلّق نفسه؛ و`fn_assign_worker` لشريك آخر ← يُرفض
      (اليوم يمرّ لأن `NULL <> x` تعطي `NULL`)
- [ ] `is distinct from` + رفض صريح لـ`NULL` في `fn_cancel_task` و`fn_assign_worker` (ملف `020`، بمراجعة الحارس)
- [ ] **بعد** خُضرة ما سبق: تعديل `030` (الإدراج في `fn_recompute_task_for_booking`) و`fn_create_manual_task`
      ليكتبا `partner_id` فارغاً؛ pgTAP: مهمة جديدة من حجز ومن طلب يدوي `partner_id is null`
      (ملفا 0007/الحارس — يُنسَّق التسلسل، وتُراجَع اختبارات `021` و`042` المتأثرة)

## 3 — المخطط والهجرة (Drizzle + SQL)

- [ ] pgTAP فاشل `080_dispatch_schema_and_indexes.sql`: الجداول الثلاثة موجودة؛ قيمتا
      `superseded`/`withdrawn`؛ الفهران الفريدان (إدراج عرض معلّق ثانٍ لنفس الشريك ← `23505`؛
      قبول ثانٍ لنفس المهمة ← `23505`) — **قيد فريد بنيوياً** (يُفحص `pg_index.indisunique`)؛ `foumn_app` بدور `ops` يقرأ `task_dispatch_state` ولا يكتبه (`UPDATE` ← `42501`)؛ `partner_slots`: `UPDATE(booked_count)` مسحوب، `UPDATE(capacity)` ممنوح (نمط 011 §6)
- [ ] `packages/db/src/schema/dispatch.ts` + تصدير في `index.ts` + تحديث `offerResponseEnum`
      وفهرسَي `task.ts` (والتأكد أن `index.test.ts` يخضرّ)
- [ ] `npm run generate --workspace=@foumn/db` ثم تطبيق الهجرة المولَّدة وتكوّتها؛ ثم
      `npm run supabase:migrations --workspace=@foumn/db`
- [ ] ⟨**اسأل أولاً**⟩ ترحيل أي صفوف `task_offers` معلّقة مكرّرة قبل الفهرس الفريد (استعلام
      كشف مكتوب في الهجرة كما فعل `task-01`)

## 4 — الدوال (لكل بند: ملف/تأكيد pgTAP فاشل ← تنفيذ في `036_functions_dispatch.sql`)

> كل دالة تغيّر `turnover_tasks` تضع `fn_grant_row_write` في السطر الملاصق للـ`UPDATE`
> وتُضاف إلى `060_fn_write_scope.sql`. كل دالة `SECURITY DEFINER` بـ`search_path = public, pg_temp`
> وتُعدّ في `031`.

`083_dispatch_begin_advance.sql`:
- [ ] الأساسي `network` + slack 180 ← عرض تسلسلي واحد، مهلة 30، الحالة `offered`،
      `partner_id` ما زال `NULL`
- [ ] **بوابة الدفع (D-6):** نسخة اختبار من `fn_dispatch_payment_gate` تعيد `false` ← المهمة تبقى `scheduled`،
      `phase='awaiting_payment_method'`، لا عرض ولا تصعيد ولا إشعار شريك؛ عند `true` يبدأ التوزيع في الفحص التالي؛
      `fn_dispatch_release_hold` (ops) يتجاوزها بحدث `payment_gate_waived` وغير ops ← `42501`
- [ ] slack 60 ← مهلة 20؛ slack 3 ← مهلة 1؛ slack 2 و0 ← `escalated` (`no_slack`) بلا عروض
- [ ] نافذة منتهية (`window_end` قبل الآن) ← `escalated` (`no_slack`)
- [ ] slack 90 ← بثّ: عرضان `mode=broadcast` وإشعاران
- [ ] الأساسي `private` من المؤسسة نفسها وله عامل نشط واحد ← `accepted`، `assigned_worker_id` = ذلك العامل،
      لا صفّ في `task_offers`، حدث `auto_assigned`؛ بلا عامل نشط ← `escalated` (`no_worker`)
- [ ] الأساسي `private` من مؤسسة مختلفة ← `escalated` (`partner_mismatch`)
- [ ] الاحتياطي `private` ← عرض عادي لا إسناد تلقائي
- [ ] السعة: الأساسي ممتلئ ← يُعرض على الاحتياطي + حدث `dispatch_skipped_capacity`؛ الاثنان
      ممتلئان ← `capacity_full`؛ شريحة بلا صفّ ← غير محدودة؛ نافذة تمتد على شريحتين
      (14:00–18:00، مدة 60) ← الأولى ممتلئة والثانية حرّة ← مؤهَّل
- [ ] `fn_dispatch_assign_direct` (ops، بإقرار السعة): تعيين من `scheduled`/`escalated` يتجاوز الامتلاء ويسجّل الإقرار؛ غير ops ← `42501`
- [ ] **يُنفَّذ عند هبوط 0014** (عمود `partners.active`): شريك معطَّل لا يُعرض عليه ولا يقبل (`partner_inactive`)؛
      الاثنان معطَّلان ← `escalated` (`capacity_full`)
- [ ] اللقطة: تغيير `properties.backup_partner_id` بعد البدء لا يغيّر مَن يُعرض عليه عند الانتهاء
- [ ] `fn_decline_offer`: التسلسلي ← عرض الاحتياطي في المعاملة نفسها بمهلة محسوبة؛ بثّ: رفض
      واحد لا يصعّد؛ رفض الاثنين ← `escalated` (`both_declined`) + إشعار `ops`؛ شريك آخر لا
      يرفض عرض غيره (`42501`)؛ رفض عرض غير معلّق ← خطأ بسبب
- [ ] إعادة عرض `ops` من `escalated` (`fn_offer_task`): مهلة جديدة، `round + 1`، الحدث باسم
      الفاعل، العروض القديمة تبقى `expired`/`declined`
- [ ] التنفيذ: `fn_dispatch_begin`، `fn_dispatch_advance`، `fn_dispatch_create_offer`،
      `fn_dispatch_escalate`، `fn_dispatch_assign_private`، `fn_decline_offer`، وإعادة كتابة
      `fn_offer_task` (التوقيع نفسه)

`082_dispatch_accept_race.sql` ⟨D-§4⟩:
- [ ] قبول P1 على بثّ ← `accepted`؛ ثم قبول P2 ← خطأ `22023` بـ`DETAIL=superseded`، وعرض P2
      `superseded`، وحدث `accepted` واحد فقط للمهمة
- [ ] قبول P1 مرتين ← `already_accepted` بلا حدث ثانٍ
- [ ] قبول بعد `expires_at` بثوانٍ دون تشغيل الفحص ← `expired`؛ وعند `expires_at` نفسها ← `expired`
- [ ] قبول عرض مهمة `cancelled` ← `withdrawn`
- [ ] إدراج قبول ثانٍ مباشر بدور `ops` ← `23505` (الفهرس الفريد هو الضمانة الأخيرة)
- [ ] السعة: القبول يحجز في أبكر شريحة حرّة؛ `slice_full` ← يرجع `outcome=slice_full`، عرضه
      `declined` (`capacity`)، والتوزيع يتقدم، **بلا** `raise`
- [ ] الخاسر لا يُحجز له شيء؛ `booked_count` يزيد مرة واحدة للفائز
- [ ] حارس نصّي: في `pg_proc.prosrc` لـ`fn_accept_offer` يسبق `fn_lock_task` أول `for update`
      على `task_offers` (يفشل إن عُكس ترتيب الأقفال)
- [ ] pgTAP: `to_regprocedure('fn_accept_offer(uuid)')` موجودة بنوع الإرجاع `jsonb`، و**لا تُعرَّف في `020`** (فحص نصّي لملف المصدر)
- [ ] التنفيذ: **نقل** `fn_accept_offer` من `020` إلى `036` — `drop function if exists fn_accept_offer(uuid)` ثم `create` ومنحها في `036` وحذفها وسطر منحها من `020`، `fn_dispatch_reserve_slice`,
      `fn_dispatch_release_slice`

`084_dispatch_sweep.sql`:
- [ ] الفحص يبدأ مهمة `scheduled` بلا حالة، ولا يبدأ مهمة بدأت، ولا يلمس `scheduled` أُعيد عرضها يدوياً
- [ ] عروض `expires_at <= now` ← `expired` ثم الاحتياطي ثم `escalated` (`no_acceptance`)
- [ ] ترقية إلى بثّ: تغيير `slack_minutes` من 1500 إلى 600 أثناء عرض تسلسلي ← عرض الاحتياطي
      بثاً ومهلته من تلك اللحظة، وعرض الأول يتحوّل `mode=broadcast` دون تغيير موعد انتهائه
- [ ] سحب عروض مهمة غير `offered` (حزام فوق المشغّل)
- [ ] تشغيلان متداخلان: الثاني يردّ `skipped` (قفل استشاري محجوز من جلسة أخرى في الاختبار)
      ولا يتكرر عرض
- [ ] فشل مهمة واحدة (شريك محذوف) لا يوقف الباقي، ويزيد `start_attempts`، وبعد 5 يصعَّد
      `dispatch_error`
- [ ] `fn_dispatch_health`: 3 عروض متأخرة بعد 5 دقائق ← `overdue_offers=3`،
      `oldest_overdue_seconds` ≈ 300؛ `last_sweep_at` يتحدّث
- [ ] التنفيذ: `fn_dispatch_sweep`، `fn_dispatch_health`، جدول `dispatch_heartbeat`

`085_dispatch_prediction_state.sql`:
- [ ] `fn_dispatch_prediction_candidates` تعيد `accepted` ضمن 24 ساعة وكل ذي `risk_stage<>'none'`، وتُرجع
      `expected_duration_minutes` من `fn_execution_minutes(unit_type, kind)` (0007، يستبدل `fn_expected_execution_minutes`) و`en_route_at`
- [ ] `fn_dispatch_flag_risk` تخزّن `risk_margin_minutes` من حكم TypeScript
- [ ] `fn_dispatch_flag_risk('partner')` ← مرحلة + إشعار؛ مكرراً ← `stale` بلا إشعار ثانٍ؛
      `'ops'` قبل `partner_alerted` ← مرفوض؛ على مهمة ضغط عاملها «في الطريق» ← `stale`
- [ ] `fn_dispatch_clear_risk` ← `none` + حدث؛ نوبة لاحقة تزيد `risk_episode`
- [ ] `fn_rebroadcast_task`: `accepted` ← `offered` للشريك الآخر وحده، يُفرَّغ الشريك والعامل
      ويُحرَّر الحجز؛ بعد `en_route` ← مرفوض؛ شريك آخر ← `42501`؛ بلا بديل ← `escalated`
- [ ] التنفيذ: `fn_dispatch_prediction_candidates`، `fn_dispatch_flag_risk`،
      `fn_dispatch_clear_risk`، `fn_rebroadcast_task`

## 5 — الإشعارات (الإدراج فقط) ⟨D-§8⟩

`086_dispatch_notifications.sql`:
- [ ] عرض تسلسلي ← إشعار `task_offered` واحد للشريك المعروض عليه بـ`ar` وموعد الانتهاء؛ البثّ ← اثنان؛
      إعادة عرض `ops` للشريك نفسه بعد 5 دقائق من انتهاء عرضه ← إشعار جديد (موضوع مستقل)
- [ ] إسناد الشريك الخاص ← `task_assigned_private` واحد **للعامل** (`worker:<id>`) بـ`workers.lang` (`ur` ← أردي، `ar` ← عربي)، وبلا `task_offered`
- [ ] **لا إشعار `worker_assigned` من 0008** (`fn_assign_worker` ملك 0012)؛ pgTAP: استدعاء `fn_assign_worker` لا يُدرج إشعاراً من هذا التغيير
- [ ] تصعيد ← إشعار `ops` داخل التطبيق واحد بالسبب والساعات المتبقية؛ تصعيد ثانٍ بعد إعادة العرض ← ثانٍ
- [ ] تنبؤ ← `task_at_risk` للشريك ثم لـ`ops` (مرة لكل مرحلة لكل نوبة)
- [ ] إلغاء مهمة مبثوثة ← `task_cancelled` لكل صاحب عرض معلّق فقط
- [ ] تراجع المعاملة (`savepoint` ثم `rollback to`) ← لا إشعار متبقٍّ
- [ ] تشغيلان متداخلان ← إشعار واحد
- [ ] تعديل `fn_task_status_notify` (040): إسقاط `offered` وفرع `ops` عند `escalated`؛ والتحقق أن
      `021_turnover_engine_and_append_only_events.sql` و`050_cron_and_outbox.sql` لا يعتمدان عليهما
- [ ] تسجيل القالبين `task_assigned_private` و`task_at_risk` (والمعاد استخدامه) في سجل 0013 بوسم `notif-emits` في الدالة المُدرِجة (D-4)
- [ ] التنفيذ: مشغّلا `task_offers` والإلغاء، وإدراجات الدوال

## 6 — رؤية الشريك لعرضه (عقد مع 0012، بلا توسيع سياسات) ⟨D-§7⟩

`087_dispatch_visibility.sql` بدور `foumn_app` — **اختبارات سلبية وحدودية فقط**؛ المسار الإيجابي
(`fn_partner_offer_cards`) ملك 0012 واختباره عنده (`098`):
- [ ] شريك بعرض معلّق **لا** يقرأ `turnover_tasks` ولا `task_events` ولا `task_photos` مباشرة (صفر صفوف)
- [ ] شريك بلا عرض ولا إسناد لا يرى شيئاً
- [ ] بعد فوز الأول: الثاني ما زال بلا قراءة مباشرة (تأكيد أن لا سياسة اتّسعت)
- [ ] `partner_admin` لا يستطيع `UPDATE partner_slots SET booked_count` (يفشل)، ويستطيع `capacity`
- [ ] سياسات `task_dispatch_state` (قراءة `ops` فقط) و`dispatch_travel_estimates` و`dispatch_heartbeat`: كل دور من الأربعة
      (إيجاباً وسلباً)
- [ ] إسقاط ما كان مقترحاً: لا تعديل على `turnover_tasks_partner_select` ولا `fn_task_partner_share_halalas` (§7.1–7.3 محذوفة)
- [ ] التنفيذ في `010`/`011` (الجداول الجديدة وقيد `partner_slots` فقط) على يد الحارس

## 7 — المسار والإجراءات (`apps/web`)

- [ ] اختبار Vitest فاشل للمسار `dispatch-sla` (يُحاكى `withOps`): 401 بلا سرّ؛ نجاح يعيد
      كل العدّادات؛ `skipped` يتخطى التنبؤ؛ خطأ الفحص ← 500؛ خطأ مهمة واحدة في التنبؤ ← يستمر
      ويُعدّ في `errors`؛ حكم TypeScript يمرّر الحالات الأربع (حدّ، جمعة، بعد «في الطريق»، حيّ بلا تقدير)
- [ ] تنفيذ المسار + تحديث واجهة `DispatchSlaResult` وتصحيح تعليق «الاستدعاء المتزامن»
- [ ] اختبارات إجراءات `acceptOffer` و`declineOffer` و`broadcastToBackup`: تحقق Zod، تحويل
      `DETAIL` إلى رموز نتيجة ثابتة (`superseded` `expired` `withdrawn` `slice_full` `not_allowed`)،
      لا نصوص عربية مضمَّنة في الإجراء (النصوص من `@foumn/i18n` في 0012)
- [ ] تنفيذ الإجراءات الثلاثة عبر `withRole("partner_admin", …)` وRPC (`assignWorker` ملك 0012 — لا تُوصَّل هنا)
- [ ] إضافة مفاتيح الأخطاء الثابتة إلى `packages/i18n` (ar فقط في هذا التغيير؛ العرض بيد 0012)

## 8 — التكامل والسباق الحقيقي ⟨D-§4-د⟩

- [ ] `packages/db/tests/integration/dispatch-race.test.ts`: اتصالان `foumn_app`، بثّ لشريكين،
      `Promise.all` لقبولين × 25 تكراراً ← في كل تكرار قبول واحد بالضبط وعرض `superseded` واحد؛ يفشل
      (لا يُتخطّى) إن كانت `CI=true` والبيئة غائبة
- [ ] اختبار تكامل ثانٍ: فحصان متزامنان (`Promise.all`) على 30 مهمة `scheduled` ← 30 عرضاً لا أكثر
- [ ] سيناريو شامل بالساعة المحاكاة (`p_now`): إنشاء 10:00 ← عرض أساسي ← انتهاء 10:30 ← احتياطي ← رفض
      ← `escalated` ← إعادة `ops` 10:40 ← قبول ← تعيين عامل ← تنبؤ 14:01 ← «في الطريق» 14:06 ← محو

## 9 — الوثائق

- [ ] `docs/architecture/02-task-lifecycle.md`: صفّا الانتقال الجديدان (`scheduled → accepted` للشريك
      الخاص، `accepted → offered` لإعادة البثّ) وتصحيح صفّ «تصعيد بالتنبؤ» ليصير تعليماً بلا تغيير حالة
- [ ] `docs/architecture/03-windows-and-sla.md`: شبكة الشرائح، مراحل التنبيه، تقدير الحيّ
- [ ] رأس `036_functions_dispatch.sql`: قاعدة «رفع مقابل إرجاع»، ترتيب الأقفال، فهرس الدوال

## 10 — التحقق (الدليل هو المخرج نفسه)

| الأمر | المتوقع |
|---|---|
| `npm run typecheck` | 7 حزم بلا أخطاء |
| `npm run lint` | 7 حزم بلا تحذيرات، لا خصائص فيزيائية |
| `npm run test` | كل الحزم خضراء؛ يشمل `parity-vectors.test.ts` و`transition-vectors.test.ts` واختبار المسار والإجراءات |
| `npm run test:rls --workspace=@foumn/db` | 0 فشل؛ عدد الملفات ≥ 23 (15 + `080`…`087`)؛ يُدوَّن العدد الفعلي في `PROGRESS.md` |
| `npm run test --workspace=@foumn/db` (التكامل، `CI=true` وبيئة Postgres) | `dispatch-race` يمرّ 25/25 |
| إعادة توليد التكافؤ ثم `git status --porcelain packages/db/tests/pgtap/081_dispatch_parity.sql` | لا فرق |
| `npm run supabase:migrations --workspace=@foumn/db` ثم `git status --porcelain supabase/` | لا فرق إضافي بعد التكوّت |
| `npm run db:up && npm run db:seed` على قاعدة محلية | ينجح بلا تغيير في `seed.ts` (التوقيعان محفوظان) |
| إعادة توليد `081` من الملفين ثم `git diff --exit-code` | لا فرق |
| `openspec validate 0008-dispatch-engine --strict` | `Change '0008-dispatch-engine' is valid` |
| `openspec validate --all --strict` | كل التغييرات والمواصفات صالحة |
| ⟨**اسأل أولاً**⟩ `npm run provision:verify` | القراءة وحدها مسموحة؛ التطبيق على الحيّة بيد المنسّق بعد كل موجة (القاعدة 23) |

## 11 — إغلاق

- [ ] `PROGRESS.md`: M1→M2 («التوزيع يعمل»)، عدد pgTAP الفعلي، سطر في «سجل التحديثات»
- [ ] `LESSONS.md` إن فاجأ شيء، والمرشَّحة سلفاً: (أ) ترتيب أقفال ثابت «مهمة ← عروض ← شرائح»
      لأن قبول يقفل العرض أولاً وفحصاً يقفل المهمة أولاً = جمود محتمل؛ (ب) pgTAP جلسة واحدة
      لا يثبت التزامناً — الإثبات اختبار تكامل باتصالين وقيد فريد؛ (ج) `raise` يُلغي أثره فما
      يجب حفظه يُرجَع لا يُرفع. وسطر في «القواعد المستخلصة» لكل مُدخل
- [ ] **مراجعة شاملة للفرع كلّه** (القاعدة 22) بـ`specialized-codebase-archaeologist` (قراءة
      فقط) مع قائمة الملفات المتغيّرة: `036`, `020` (حذف `fn_accept_offer`، إصلاح `NULL`), `030`, `040`, `010`/`011` (الحارس)، `core/dispatch/*`,
      `core/state/machine.ts`, مسار `dispatch-sla`, `dispatch-actions.ts`, مولّد التكافؤ — وتنبيه
      بأن ما عداها قد يكون عمل وكيل شقيق. يُكلَّف صراحةً بثلاثة: ملفات **خارج النطاق** يمسّها المتطلب
      (`seed.ts`، `050`، `060`) · **أدوات التحقق** نفسها (هل المولّد يفحص ما يدّعيه؟ هل اختبار
      السباق يفشل فعلاً عند تعطيل القفل؟) · **حالة مشتركة تعبر المهام** (`app.*` GUC، `partner_slots`، القفل الاستشاري)
- [ ] تجربة تخريب للحارس: تعطيل `for update` مؤقتاً ← يجب أن يفشل اختبار التكامل؛ تعطيل فهرس القبول
      الفريد ← تفشل `080` و`082`
- [ ] أرشفة بـ`/opsx:archive` بعد النشر والتحقق: وتحويل أي `ADDED` يصقل متطلباً أساسياً بالاسم
      نفسه إلى `MODIFIED` (قبل الأرشفة، على نهج 0003)

## توجيه الوكلاء

| القسم | الوكيل | ملاحظة |
|---|---|---|
| 1 · 2 · 7 · 8 | `foumn-turnover-engineer` | مالك `core/dispatch`، والمسار، والإجراءات |
| 2-ب · 3 · 4 · 5 | `foumn-turnover-engineer` | المنطق التجاري للدوال؛ ‏`036` ملف جديد له؛ إصلاح `NULL` و`030` بالتنسيق مع 0007 |
| 2-ب (مراجعة) · 3 (ترحيل) · 6 · تعديل `010`/`011`/`031`/`060` · مراجعة `020` و`040` | `foumn-rls-guardian` | يملك السطح الأمني؛ يرفض أي تغيير سياسة بلا pgTAP |
| تحقق من تدفقات الحالات والفروع (الخطأ والتعافي) قبل البند 4 | `specialized-workflow-architect` (يُسمّى في هذه الجلسة **Workflow Architect**) | شجرة تدفق: بدء ← عرض ← قبول/رفض/انتهاء ← تصعيد ← إعادة عرض، وتدفق التنبؤ؛ مخرجه اختبار القبول لا شيفرة |
| ‏9 (وثائق) | `foumn-turnover-engineer` | |
| 11 مراجعة ما قبل الدمج | `specialized-codebase-archaeologist` (يُسمّى **Codebase Archaeologist**) | قراءة فقط |
| أمن الشيفرة المولَّدة | `security-ai-generated-code-auditor` | اختياري بعد 4 و6: مسار `SECURITY DEFINER` الجديد |
