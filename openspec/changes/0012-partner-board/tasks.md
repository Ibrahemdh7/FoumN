# Tasks — 0012 لوحة الشريك الحيّة

**الترتيب مقصود.** (١) بوابة التصميم أولاً — لا كود شاشة قبل `approved`. (٢) القاعدة بإثباتها (pgTAP بدور `foumn_app`) قبل أي
استهلاك لها. (٣) المنطق النقي قبل المكوّنات. (٤) كل بند تنفيذ يسبقه بند يكتب اختباره الفاشل؛ لا اختبار بعد الكود «للتوثيق».
`⟨pb-N⟩` = قرار في `design.md`. الملكية والأرقام: `docs/product/05-mvp-change-review.md`.

**ما يُنفَّذ الآن وما ينتظر:** أقسام 0–3 تبدأ فور بدء التغيير. أقسام 4–7 تحتاج 0008 (A1–A4) و0009 (ملحق V-3 الموقَّع وأدوات
`@foumn/i18n`) و0010 (جلسة `partner_admin` حقيقية A5، `fn_create_invitation` A6)؛ تُبنى الأجزاء النقية قبلها ويُؤجَّل التحقق عبر الواجهة
ولا يُختلق مسار جلسة ولا بديل محلي لمكوّن 0009.

## 0 — اعتماد التصميم (يسبق أي كود شاشة)

- [ ] `design/stitch/partner/offers/spec.md` من `_TEMPLATE/spec.md` كاملاً بلا حقل فارغ: القسم 2 («ما العرض القادم وكم بقي لي؟»)،
      القسم 3 بحالاتها في `design.md` §7 (فارغة · تحميل · خطأ · RTL · داكن · 360px + منتهٍ/مُغلق/أُلغي/لا طاقة/قيد الإرسال/فشل اتصال)،
      القسم 4 جدول الحقول ← `fn_partner_offer_cards()`، القسم 5 «قبول»
- [ ] `design/stitch/partner/day-board/spec.md`: المجموعات الأربع وترتيبها، تبويب اليوم/الغد (`SegmentedControl`)، علامة «لن تلحق»
      (`TaskCard alert`، نغمة `needs-attention`، نص+أيقونة) وسطر الوقت المتوقع، «العمليات تتابع»، «بثّ للاحتياطي» **`primary`** وما بعده
      («بُثّت وسُحبت من لوحتك»)، «لا شريك آخر»، «عامل معطَّل — أعد التعيين»، رقاقة «بانتظار الرفع»، `KitBadge`
- [ ] `design/stitch/partner/assign-worker/spec.md`: `Dialog variant="drawer"`، `RadioGroup` المرتَّب، تنبيه التداخل، وضع إعادة التعيين، «لا عمّال نشطون»
- [ ] `design/stitch/partner/workers/spec.md`: القائمة، إضافة بالجوال (`Field`)، `SegmentedControl` للّغة («الأردية»)، تأكيد التعطيل بعدد المهام، حالات رفض الرقم الأربع، «بانتظار الدخول الأول»
- [ ] كل `spec.md` يذكر أسئلته المفتوحة من `design.md` §14 (٣ و٥ و٨ خصوصاً) مجاباً أو معلَّماً خارج النطاق (القسم 7 من `CHECKLIST.md`)؛
      وإن غاب تصدير Stitch يُقبل `spec.md` عكسي مع لقطات معاينة حيّة (V-7)
- [ ] `design-persona-walkthrough`: جولة «أحمد» في السيارة (يد واحدة، شبكة ضعيفة، عرض ينتهي بعد 5 دقائق) على الشاشات الأربع؛ كل ملاحظة تُدمج أو تُرفض بسبب
- [ ] `design-ui-finish-gate-reviewer` يجتاز `design/handoff/CHECKLIST.md` بنداً بنداً (RTL، 360px، داكن، الحالات، AA، 48px، العربي النهائي، التوكنز، الكهرماني للحقيبة فقط)
- [ ] تغيير حالة كل `spec.md` إلى `approved` (آخر خطوة، لا قبل اجتياز البوابة)

## 1 — العقود والتحضير

- [ ] تأكيد A1–A4 مع كاتب 0008: توقيعات `fn_decline_offer(offer, reason)` و`fn_rebroadcast_task(task, reason)`، شكل ردّ `fn_accept_offer` (`outcome`) ورموز `DETAIL`،
      قراءة الشريك لـ`task_dispatch_state`، وطلب إدراج `worker_unassigned` في إعادة البثّ (A2). كل اختلاف يُدوَّن في `design.md` §1
- [ ] تأكيد A6/A8/A9 مع كاتب 0010: توقيع `fn_create_invitation` لـ`kind='worker'` (وبقاء صف الصندوق الصادر للرمز الخام)، `toE164Saudi`، أداة إبطال الجلسات
- [ ] تأكيد A7 مع كاتب 0009: توقيع الملحق الموقَّع (`Dialog drawer` · `Banner` · `RadioGroup` · `SegmentedControl` · `Field` · `KitBadge` وقيم `state` · `TaskCard alert/kit` · `EmptyState illustration` · `formatSar/formatDate/formatTime/formatDateTime`)
- [ ] تأكيد رقم ملف SQL (`086_partner_board.sql` مقترح) مع المنسّق (غير مذكور في §2.2)
- [ ] إبلاغ كاتب 0019 بمعرّفات `data-testid` (`design.md` §7) وكاتبَي 0014/0016 بأن `usePolling` ملكي وتوقيعه

## 2 — قاعدة البيانات (`foumn-rls-guardian`، شجرة عمل معزولة، pgTAP **قبل** كل إصلاح)

اختبارات pgTAP تُكتب أولاً وتفشل ثم تُنفَّذ الدوال/السياسات؛ كلها بدور `foumn_app` لا المالك. **ملف pgTAP واحد: `tests/pgtap/098_partner_board.sql`** (§2.3).
ملف SQL: `sql/086_partner_board.sql` يمنح كائناته هو (نمط 070)؛ `011` لا يذكر شيئاً منها.

- [ ] 098 · `fn_partner_offer_cards`: شريك يرى عروضه المعلّقة وحدها؛ عرض مبثوث يظهر لكلٍّ من شريكيه رغم أن `partner_id` للمهمة فارغ؛ لا يرى
      الآخر عرض غيره؛ المنتهي/المقبول/المرفوض/المُسحَب غائب؛ **لا عمود** سعر مضيف ولا رمز دخول ولا هوية؛ هوية فارغة ⇒ صفر صفوف (rev-05)؛
      المضيف والعامل لا يستطيعان
- [ ] `fn_partner_offer_cards()` (`security definer`، `stable`، `set search_path = pg_catalog, public, pg_temp`، `revoke … from public` ثم `grant execute … to foumn_app`) ⟨pb-1⟩
- [ ] 098 · الشريك الخاص: شريك خاص لا يرى مهمة/عرض/وحدة مضيف آخر عبر `partner_visible_tasks` و`task_offers` و`properties` و`partner_safe_properties`؛ ولا
      `task_events`/`task_photos`/`checklist_results`/`task_dispatch_state` لتلك المهمة (وراثة الاستعلام الفرعي — **تُثبَت**)؛ شريك الشبكة والمضيف
      والعمليات لا يتأثرون؛ **القبول يُرفض (`42501`)** لعرض على وحدة مضيف آخر مُنشأ بسياق ops
- [ ] `fn_partner_may_see_property` + ثلاث سياسات `RESTRICTIVE FOR SELECT` ⟨pb-6⟩
- [ ] سطر الحارس في `fn_accept_offer` — **بعد** انتقالها إلى `036_functions_dispatch.sql` وتغيير 0008 (ترتيب §2.1: 0008 ← 0012)؛ لا تعديل لها في 020
- [ ] 098 · `fn_assign_worker`: عامل معطَّل ⇒ `worker_inactive`؛ عامل شركة أخرى ⇒ رفض؛ إعادة التعيين قبل `en_route` تنجح وتكتب حدثاً (`from`/`to`)
      وصفّي إشعار (`worker_assigned` للجديد بلغته، `worker_unassigned` للسابق)؛ التعيين لنفس العامل بلا حدث ولا إشعار؛ بعد `en_route` يُرفض؛
      الحمولة بلا رمز دخول ولا بيانات ضيف؛ `to_regprocedure` للتوقيع القديم ما زال صالحاً (لم يتغير التوقيع)
- [ ] تشديد `fn_assign_worker` **في مكانها (020)** ⟨pb-3⟩ مع وسم `notif-emits: worker_assigned, worker_unassigned` (سجل 0013)
- [ ] 098 · `fn_invite_worker`: النتائج الأربع؛ `unavailable` لرقم نشط لدى شريك آخر **بلا فرق ظاهر** عن أي `unavailable` آخر؛ صيغ مرفوضة؛ لغة خارج `ar/en/ur`؛
      تنشئ `workers` وتستدعي `fn_create_invitation` فيظهر صف `invitation` **واحد** في الصندوق الصادر وبلا صف `worker_invite`؛ لا ينشأ عامل لشريك آخر؛
      المضيف/العامل لا ينفذان
- [ ] `fn_invite_worker(p_phone, p_name, p_lang)` تستدعي `fn_create_invitation('worker', …)` (A6) ⟨pb-3⟩ — **لا إدراج مستقل في الصندوق الصادر**
- [ ] 098 · `fn_set_worker_active`: الذرّية (فشل الإبطال يتراجع عن `active`)؛ `partner_admin` يعطّل/يفعّل عمّاله فقط (عامل شركة أخرى ⇒ `not_found` بلا فرق عن المعدوم)؛
      تعيد عدد المهام المفتوحة؛ بعد التعطيل تنتهي جلسات العامل (A9)؛ إعادة التفعيل تعيد دخوله بلا دعوة جديدة
- [ ] `fn_set_worker_active(p_worker_id, p_active)` ⟨pb-10⟩
- [ ] 098 · دخول العامل المعطَّل: `fn_resolve_active_role` لا تعيد دوراً لعامل `active = 0` وتعيده لمفعَّل (**اختبار فقط — الدالة ملك 0010**؛ يعمل بعد دمجه)
- [ ] تمديد الفحوص الكتالوجية القائمة (031/060) إن لزم: كل `SECURITY DEFINER` جديد فيه `pg_temp`؛ لا دالة جديدة تمنح تصريحاً على `partners`/`workers`
- [ ] `npm run supabase:migrations --workspace=@foumn/db` ثم التأكد أن لا انجراف؛ لا تغيير في `src/schema/*` (المتوقع)

## 3 — المنطق النقي والمحوّلات (`engineering-frontend-developer`)

كل بند: اختبار Vitest يفشل أولاً ← تنفيذ. الملفات تحت `apps/web/src/lib/partner/` ما لم يُذكر.

- [ ] `packages/core/src/time/riyadh.test.ts`: `riyadhDayBounds(dateKey)` تعيد [بداية، نهاية) UTC ليوم الرياض (منتصف الليل، الجمعة والسبت، رمضان — لا أثر) ← إضافتها في `riyadh.ts`
      (يراجعها `foumn-turnover-engineer`) ⟨القاعدة 4⟩
- [ ] `day.test.ts` ← `day.ts`: `today|tomorrow` ⇒ حدود الرياض؛ جوال ساعته خاطئة (النتيجة من `serverNow` لا من ساعة العميل)
- [ ] `board-groups.test.ts` ← `board-groups.ts`: المجموعات الأربع والترتيب الداخلي (بلا عامل ← معطَّل ← معيَّنة)، `scheduled/offered/cancelled` تُستبعد، مهمة غداً لا تظهر اليوم
- [ ] `shortlist.test.ts` ← `shortlist.ts`: مثال المتطلب (رشيد ← كريم ← سليم + تنبيه التداخل)، التساوي بالاسم العربي، المعطَّل مستبعد، فريق فارغ
- [ ] `offer-outcome.test.ts` ← `offer-outcome.ts`: `accepted` · `already_accepted` (نجاح) · `slice_full` · `DETAIL` ∈ `superseded/expired/withdrawn/declined` · `not_found` · `network` ⇒ رسالة ووضع؛ لا اسم شريك آخر في أي رسالة
- [ ] `decline-reasons.test.ts` ← `decline-reasons.ts`: `Record<DeclineReason, MessageKey>` يغطي الأسباب الخمسة **المستوردة من 0008**؛ المفاتيح موجودة في الثلاث لغات (لا قائمة محلية)
- [ ] `roster-schema.test.ts` ← `roster-schema.ts` (Zod 4): يستورد `toE164Saudi` (0010)؛ الاسم 2–60؛ اللغة؛ متجهات 0010 تمرّ على TS و`098` معاً
- [ ] `at-risk.test.ts` ← `at-risk.ts`: يقرأ `risk_stage`/`risk_predicted_finish` ويعيد `Map`؛ `none` ⇒ بلا علامة؛ لا علامة بعد `en_route`؛ `ops_alerted` ⇒ سطر إضافي؛ **لا حساب**
- [ ] `dispatch-rpc.test.ts` ← `dispatch-rpc.ts`: جدول أسماء الدوال؛ **الاختبار يقرأ `packages/db/sql/*.sql` ويفشل لاسم غير معرَّف** (حارس §10)
- [ ] `polling-schedule.test.ts` ← `polling-schedule.ts` + `lib/use-polling.ts` (`usePolling` **ملكي**): 20 ث، الإخفاقات الثلاثة ⇒ ×3 بحدّ 60 ث، الاستئناف عند الظهور والاتصال، `stale` ووقت آخر نجاح، فاصل مختلف يُمرَّر (30/60 لـ0014/0016)
- [ ] اختبار معماري `partner-architecture.test.ts`: لا `willMissWindow*`/`predictedMarginMinutes`/`travelMinutes` تحت مسارات الشريك؛ لا استيراد من `dev-data` في `(partner)/partner/page.tsx` و`workers/page.tsx`؛ الصفحة والمسار يستوردان `getBoardSnapshot` وحدها؛ لا `at time zone` في `board-queries.ts`؛ لا `Intl.` في ملفات الشريك (V-5)
- [ ] `board-queries.ts` (`getBoardSnapshot`) داخل `withRole("partner_admin", …)`؛ اختبار على قاعدة محلية (`npm run db:up && db:seed`) أو يُؤجَّل لتشغيل المنسّق ويُدوَّن

## 4 — الاعتماد على `@foumn/ui` (مكوّنات 0009 — لا بناء هنا)

- [ ] التحقق أن ملحق 0009 وصل: `Dialog variant="drawer"` · `Banner` · `RadioGroup` · `SegmentedControl` · `Field` · `KitBadge` · `TaskCard` (`alert`/`kit`) · `EmptyState` (`illustration`)، و`formatSar/formatDate/formatTime/formatDateTime` في `@foumn/i18n`. **لا `Sheet` ولا مكوّن مشابه ولا احتياط `Intl`** (V-3/V-5). غياب أي منها يوقف بند الشاشة المعني ويُسجَّل عند 0009
- [ ] `CountdownTimer.test.ts` يزداد: لا `aria-live` متكرر كل ثانية (تُعلن العتبات فقط) ← تعديل صغير على `CountdownTimer.tsx` إن لم يفعله 0009 (§6 من `design.md`)
- [ ] `tokens.test.ts` يمرّ دون تغيير (لا توكن جديد؛ أي توكن جديد يتوقف ويُسأل)

## 5 — الأفعال والمسارات (يحتاج A1–A5)

- [ ] اختبارات `dispatch-actions.test.ts` (محاكاة `withRole`): `acceptOffer` ← النتائج السبع (`accepted`/`already_mine`/`capacity`/`superseded`/`expired`/`withdrawn`/`declined`) + `not_found` + `network`؛
      معرّف غير UUID ⇒ `invalid`؛ بلا دور ⇒ إعادة توجيه؛ `declineOffer` بسبب خارج القائمة ⇒ `invalid`؛ `broadcastToBackup` مرتين ⇒ نجاح عاجز؛ **لا فعل يعيد `ok` قبل نجاح الـRPC**
- [ ] إعادة كتابة `lib/actions/dispatch-actions.ts` (`acceptOffer` `declineOffer` `assignWorker` `broadcastToBackup`) على `dispatch-rpc.ts`؛ إزالة `TODO(M1)` و`void active`؛ قراءة `error.detail` من postgres.js
- [ ] اختبارات `partner-worker-actions.test.ts`: `inviteWorker` (الأربع نتائج ← رسائل، لا تسريب شركة)، `setWorkerLang`، `setWorkerActive` (يعيد عدد المهام المفتوحة قبل التنفيذ ويؤكد بعده)
- [ ] `lib/actions/partner-worker-actions.ts` (ملف جديد — لا يُخلط بـ`worker-actions.ts` الخاص بتطبيق العامل)
- [ ] اختبار `route.test.ts` لـ`GET /api/partner/board`: بلا جلسة ⇒ 401؛ دور آخر ⇒ 403؛ `day` غير صالح ⇒ 400؛ `Cache-Control: no-store`؛ الشكل = `BoardSnapshot`
- [ ] `app/api/partner/board/route.ts` + تعديل `src/middleware.ts` إن لزم
- [ ] حذف `getPartnerOffers`/`getPartnerBoard`/`getPartnerWorkers` وأنواع `DevOffer`/`DevBoardTask`/`DevPartnerBoard`/`DevWorker` من `dev-data.ts` و**إبقاء** المخزون والتحويلات (ملك 0018)؛ `grep` يثبت عدم بقاء مستهلك

## 6 — الشاشات والمكوّنات و i18n (بعد §0 معتمداً و§4 مكتملاً)

التنفيذ بوكيل `foumn-stitch-implementer` لكل شاشة (HTML Stitch فيزيائي ⇒ يُحوَّل إلى منطقي)، والبيانات والخطّاف بـ`engineering-frontend-developer`.

- [ ] مفاتيح `partner.*` الجديدة بالثلاث لغات (`engineering-i18n-engineer`): العروض، الأسباب الخمسة، المجموعات، التبويبات، العلامات، الحالة الفارغة (بصيغ الجمع العربية)، رسائل النتائج، إدارة العمّال وأخطاء الرقم، التأكيدات، شريط البيانات القديمة. **اسم اللغة «الأردية» موحَّد** في كل الواجهة. `messages.test.ts` أخضر
- [ ] اختبارات `renderToStaticMarkup` لكل مكوّن في الحالات: `OfferCard` (عادي · منتهٍ · قيد الإرسال · فشل · مُغلق · لا طاقة)، `BoardGroup`، `TaskCard` المعلَّمة (`alert` نص «لن تلحق» + أيقونة، نغمة `needs-attention`، زر «بثّ» `primary`، «لا شريك آخر»)،
      `AssignDialog` (ترتيب، تداخل، لا عمّال)، `PartnerEmptyState` (حقائق · بلا عمّال بإجراء أساسي وحيد)، `Banner` البيانات القديمة، وجود `data-testid` (`offer-card` `offer-countdown` `offer-accept` `offer-decline` `decline-reason` `assign-worker-open` `assign-worker-option` `assign-worker-confirm` `task-rebroadcast`)
      — وتؤكد كلها: لا صنف فيزيائي، لا hex خام، الزر `size="lg"`، لا `danger` للبثّ ولا `status-failed` للتنبؤ
- [ ] تنفيذ المكوّنات والصفحتين: `OfferCard` · `OffersSection` (مرتّبة بالمهلة، عدّاد من `serverNow`) · `DeclineDialog` · اليوم/الغد بـ`SegmentedControl` (`?day=` في الرابط) · `BoardGroup` · `AssignDialog` ·
      `WorkerRow` · `AddWorkerDialog` (بـ`Field`) · لغة العامل بـ`SegmentedControl` · `PartnerEmptyState` · إعادة كتابة `OffersList`/`BoardSection` أو حذفهما
- [ ] `app/[locale]/(partner)/partner/page.tsx` و`workers/page.tsx` على `getBoardSnapshot` + `usePolling(PARTNER_POLL_MS)` + `loading.tsx` (هياكل بشكل البيانات) + `error.tsx` (إعادة محاولة)
- [ ] **لا تعديل لـ`FIELD_FILES`** في `field-radius.test.ts`: الحقول عبر `Field`/`Input` من 0009 فلا حقل أصلي في ملفاتي؛ والاختبار نفسه (`no native field lives outside the checked files`) يجب أن يبقى أخضر
- [ ] `RoleNav` / تخطيط `(partner)`: لا تغيير في البنية؛ التحقق من `pb-20` وعدم تغطية الأزرار عند 360px
- [ ] اختبار حارس الأيقونات: أسماء Lucide المستعملة موجودة في الحزمة (القاعدة 14)
- [ ] تغيير حالة كل `spec.md` إلى `implemented` بعد اجتياز `design-ui-finish-gate-reviewer` على الكود

## 7 — Playwright (`testing-test-automation-engineer`)

الاختبارات تُكتب أولاً وتفشل ثم تمرّ بعد §5–6. تعتمد على بذر القاعدة وجلسة `partner_admin` من 0010؛ إن لم تصل تُكتب بـ`test.fixme` يذكر السبب ولا تُحذف، ويُغلق ذلك في 0019.
المحدّدات: `getByRole`/`getByLabel` من كتالوج `ar` أولاً ثم `data-testid` المذكورة.

- [ ] `apps/web/e2e/partner-board.spec.ts` في مشروعي `mobile-chrome-worker` (Pixel 7) وسطح المكتب:
  - [ ] عرضان بمهلتين: الترتيب بالأقرب، `offer-countdown` يتناقص، قبول الأول ينقله إلى «مقبولة» ولا يمسّ الثاني
  - [ ] قبول جانبي (استدعاء `fn_accept_offer` بسياق آخر) ثم لمس «قبول» على اللوحة القديمة ⇒ «قُبل مسبقاً»
  - [ ] انتهاء المهلة والشاشة مفتوحة ⇒ «انتهى العرض» وتعطّل الأزرار؛ لمس متأخر ⇒ «انتهت مهلة العرض»؛ شريحة ممتلئة ⇒ «لا طاقة لديكم…»
  - [ ] رفض بسبب من الخمسة؛ الإغلاق دون اختيار لا يرفض
  - [ ] تعيين من القائمة المرتّبة (`assign-worker-open` ← `assign-worker-option` ← `assign-worker-confirm`)، ثم إعادة تعيين قبل `en_route` (صفّا إشعار)، وغياب الزر بعده
  - [ ] علامة «لن تلحق» (`needs-attention`) ثم «بثّ للاحتياطي» ⇒ تُسحب المهمة فور اللقطة التالية مع الرسالة، والنقر المزدوج لا يكرّر
  - [ ] إضافة عامل (صالح، غير صالح، مكرر، معطَّل ⇒ «إعادة التفعيل»، غير متاح)، تغيير لغة، تعطيل بعدد المهام، علامة «عامل معطَّل — أعد التعيين»، **ورفض دخول العامل المعطَّل**
  - [ ] شريك خاص (شركة): لا يرى مهام مضيف آخر ولا بالعنوان المباشر
  - [ ] `context.setOffline(true)`: «قد تكون البيانات قديمة»، قبول يفشل بـ«لم يُقبل بعد» ويبقى العرض، وعودة الشبكة تُحدّث
  - [ ] حالة فارغة بحقائق؛ وبلا عمّال ⇒ «أضف أول عامل»
- [ ] لقطات للمراجعة: فاتح/داكن × 1440/390/360 للشاشات الأربع

## 8 — مراجعة RTL والوصولية

- [ ] مراجعة `foumn-arabic-ui` على كل ملف جديد: لا `ml/mr/pl/pr/left/right/text-left/text-right`؛ `npm run lint` يفرضها ويُقرأ المخرج
- [ ] `testing-accessibility-auditor`: أسماء الأزرار تتضمن الوحدة، حبس تركيز `Dialog` وإعادته، `RadioGroup` بالأسهم، `aria-live` سطري، العدّاد لا يُغرق القارئ، AA فاتح وداكن، 48px عند 360px
- [ ] لقطات فاتح/داكن عند 1440 و390 تُراجَع بصرياً (RTL سليم، أرقام غربية، العدّاد LTR، أيقونات غير معكوسة، لا كهرماني خارج الحقيبة، «لن تلحق» لا تُشبه شارة الحقيبة)
- [ ] `design-ui-finish-gate-reviewer` يختم الأربع قبل `implemented`

## 9 — التحقق (الدليل قبل الادّعاء — تُنقل المخرجات حرفياً)

```bash
openspec validate 0012-partner-board --strict          # المتوقع: Change '0012-partner-board' is valid
openspec validate --all --strict                       # المتوقع: كل العناصر valid
npm run typecheck                                      # المتوقع: 7 حزم بلا أخطاء
npm run lint                                           # المتوقع: 7 حزم بلا أخطاء (الخصائص المنطقية مفروضة)
npm run test                                           # المتوقع: كل الحزم خضراء؛ اختبارات الحراس ضمنها
npm run test:rls --workspace=@foumn/db                 # المتوقع: كل الملفات خضراء، ومنها 098_partner_board.sql؛ يُدوَّن العدد الفعلي ملفات/تأكيدات قبل وبعد
npm run supabase:migrations --workspace=@foumn/db      # ثم: git diff --exit-code supabase/migrations  ⇒ لا فرق
npm run build                                          # المتوقع: next build للتطبيقين ينجح
npm run test:e2e --workspace=@foumn/web -- partner-board.spec.ts   # المتوقع: كل السيناريوهات تمرّ (أو fixme معلَّل)
```

- [ ] تشغيل كل ما سبق ونقل المخرج؛ فشل واحد ⇒ `systematic-debugging` لا تجاوز ولا `--no-verify`
- [ ] **المنسّق وحده** (القاعدة 23؛ بإذن لأن الأمر يكتب على الحيّة): تطبيق `086_partner_board.sql` وتعديل 020 على النسخة الحيّة، ثم `npm run provision:verify` (قراءة) و`test:rls` ضدها. لا وكيل فرعي يتصل بالحيّة
- [ ] إثبات «لا بيانات تطوير»: `grep -n "dev-data" "apps/web/app/[locale]/(partner)/partner/page.tsx" "apps/web/app/[locale]/(partner)/partner/workers/page.tsx"` ⇒ لا نتيجة

## 10 — الإغلاق

- [ ] `PROGRESS.md`: اللوحة السريعة وسجل التحديثات بسطر مؤرَّخ؛ **تأشير M2 البند «لوحة الشريك…» جزئياً** — «قبول من اللوحة وتعيين عامل وعدّاد» يُؤشَّر، و«أو رد واتساب» يبقى بانتظار 0013
- [ ] `LESSONS.md`: مُدخل لأي مفاجأة (مرشَّحات: «لا تفاؤل في واجهة تؤثر على موارد»؛ «صلاحية الدخول لا تتبع حالة النشاط»؛ «مهمة مبثوثة لا يراها الشريك الثاني عبر العرض الآمن»؛ «`partner_id` يُملأ عند القبول لا العرض») + سطر في «القواعد المستخلصة» فقط إن كانت القاعدة عامة
- [ ] مراجعة شاملة للفرع بـ`specialized-codebase-archaeologist` (القاعدة 22 — موجتان: قاعدة ثم واجهة): قائمة الملفات المتغيّرة صراحةً + تنبيه أن ما عداها قد يكون عمل وكيل شقيق (0008/0009/0010/0011/0013/0014)؛ محاور: نسخ ثانية للحقائق، `at time zone`، وحدة المال، ادّعاءات الوثائق مقابل الكود، تعارض 020/036 مع الأشقاء
- [ ] معالجة نتائج المراجعة بـ`receiving-code-review` (تحقق تقني لا قبول أعمى)
- [ ] أرشفة `/opsx:archive` فقط بعد النشر والتحقق على الحيّة وتأشير `PROGRESS.md`؛ ثم `openspec validate --specs --strict` وسطر في «سجل التحديثات»

## توجيه الوكلاء

| القسم | الوكيل | ملاحظات |
|---|---|---|
| 0 | `design-ui-designer` (كتابة `spec.md`) ← `design-persona-walkthrough` ← `design-ui-finish-gate-reviewer` | لا تنفيذ قبل `approved` |
| 1 | المنسّق | تأكيد العقود مع كتّاب 0008/0009/0010/0019 |
| 2 | `foumn-rls-guardian` | يرفض أي سياسة/دالة بلا pgTAP مرافق؛ شجرة معزولة؛ يملك `tests/pgtap/` ويدمج ترتيب 020/036 |
| 3 · 5 | `engineering-frontend-developer` | + `foumn-turnover-engineer` لمراجعة `riyadhDayBounds` |
| 4 | `engineering-frontend-developer` | استهلاك لا بناء |
| 6 | `foumn-stitch-implementer` (الشاشات) + `engineering-i18n-engineer` (المفاتيح) | `design-ui-finish-gate-reviewer` قبل `implemented` |
| 7 | `testing-test-automation-engineer` | يعتمد جلسة 0010 والبذر |
| 8 | `testing-accessibility-auditor` + `foumn-arabic-ui` | |
| 9 | المنسّق | الأوامر على الحيّة منه وحده |
| 10 | `specialized-codebase-archaeologist` (قراءة فقط) ثم `engineering-code-reviewer` اختيارياً | |

قواعد الإطلاق (`AGENTS.md`): النموذج Sonnet والجهد High لكل وكيل بناء؛ مالك واحد لكل مسار؛ وكلاء يكتبون ملفات مصدرية بالتوازي ⇒ `isolation: worktree`؛
**لا `npm install` من وكيل فرعي** — لا تبعية جديدة في هذا التغيير.
