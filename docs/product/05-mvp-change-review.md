# 05 · مراجعة تغييرات الـ MVP وقراراتها (2026-10-30)

> **ما هذا:** حصيلة ثلاث مراجعات قراءة-فقط على التغييرات 0006–0019 بعد كتابتها بالتوازي:
> الاتساق بين التغييرات (`specialized-codebase-archaeologist`)، الهوية البصرية
> (`design-brand-guardian`)، وقاعدة البيانات/RLS (`foumn-rls-guardian`). الفحص الآلي سليم
> (`openspec validate --all --strict` = 27/27، لا تصادم أسماء متطلبات، 36 كتلة `MODIFIED`
> مطابقة للأساس). الخلل كله في **التماس بين التغييرات**: ملكية دوال، أرقام متباعدة، افتراضات
> متبادلة لا تتحقق. هذا الملف هو **المرجع الواحد** للقرارات وجدول الملكية؛ كل تغيير يُحدَّث
> ليطابقه (`/opsx:update`)، ولا يُكرَّر نصّه داخل التغييرات — يُحال إليه بالرقم.
>
> القرارات في §1 **افتراضات المنسّق** بقاعدة «اختر خياراً واحداً ووثّقه»؛ كل واحد قابل للنقض
> بقرار المؤسس، وعندها يُحدَّث التغيير المالك وحده.

## 1. القرارات (D-1 … D-16)

| # | السؤال | القرار | المالك الذي ينفّذه |
|---|---|---|---|
| D-1 | مصدر أسعار الدوران/الاستعجال/الحقيبة | **الصفوف الحيّة هي العقد** (استوديو 7000 · 1br 8000 · 2br 9000 · 3br 11000 هللة؛ استعجال 3000 عند `slack < 180` دقيقة؛ حقيبة أساسية 2500) لأن 0003 ثبّتها باختبارات، و`02-pricing.md` يصف نفسه «أرقام ما قبل الأسبوع صفر». `deep` من `02-pricing.md` (9900/9900/12900/16900) كما في 0007. الحقيبة الموسّعة 3500 (قيمة مؤقتة). يُراجَع الكل مرة واحدة بعد مقابلات W0 بتحديث صفوف `price_book` لا كود | 0007 (المصدر)، 0017/0018 يطابقان أمثلتهما |
| D-2 | أساس نصيب الشريك | `partner_basis = base + urgent + season` (التنظيف وما يرفع كلفته). الحقيبة **مستثناة** (منتج FoumN). الملاءات `partner_laundry` سطر مستقل بتقسيم ثابت 1200/1500. رسم الانتظار سطر مستقل 85%. النسبة 85% من الصافي بعد الضريبة، صيغة واحدة `floor((net×pct+50)/100)`، وتُعاد كتابة `partner_basis_halalas` من **كل** دالة تغيّر `price_base` (0007 `reprice`، 0014 `ops_set_task_price`) | 0018 (الصيغة)، 0007 (دالة تركيب مكوّنات السعر `fn_task_price_components` يستهلكها 0017/0018/0014) |
| D-3 | نصيب الشريك من رسم الإلغاء المتأخر | **85% موحَّدة** (لا 20/25). سلّم الإلغاء نسخة واحدة: 0017 يملك `fn_cancellation_fee` + `pricing/cancellation.ts`؛ 0014 يستهلك ويحذف `ops/cancellation-tier.ts` | 0017، 0014 |
| D-4 | قوالب واتساب | السجل **قابل للتوسّع** (لا «12 ثابتة»): حارس 0013 يفحص أن كل حدث يُدرَج ينتمي للسجل، لا العدد. 0013 يحوّل متطلبه إلى `MODIFIED` للأساس «Roughly twelve». القائمة الأولية: 12 لدورة المهمة + `task_at_risk` + `invitation` + `charge_failed` + `partner_payout_paid` (مستوى `launch`، 16؛ الاعتمادات عند Meta: 16 عربية + 4 للعامل en/ur)، وما يسجّله المالكون فوق ذلك في مستوى `extended` (قوالب 0017 المالية، `ops_override_notice`، `dispute_resolved`…) — السجل النهائي في `0013/design.md`. المبالغ مسموحة في القوالب المالية (هي بيانات المستلم نفسه)، أكواد الدخول وبيانات الضيف ممنوعة. ما عدا ذلك من أحداث → قناة `in_app` **للعمليات فقط** في الـMVP (لوحة تنبيهات 0014)؛ لا صندوق وارد للمضيف/الشريك في الـMVP (يُسجَّل خارج النطاق). مرور محتوى الرسائل ببنية Meta خارج المملكة **استثناء موثَّق** في `docs/architecture/04-security-and-compliance.md` (مهمة في 0013 بمراجعة `data-privacy-officer`) | 0013، وكل مُدرِج يسجّل حدثه بوسم `notif-emits` |
| D-5 | الباقات الشهرية | **خارج الـMVP** كما في `01-scope-mvp.md`. تبقى أعمدة/مسارات `plan_*` القائمة من 0003 (لا تُحذف)، لا واجهة بيع ولا تحصيل باقة في 0017. `price_basis` يحتفظ بقيم `plan_*` للتوافق | 0007 يوثّق، 0017 لا يبني |
| D-6 | بوابة البطاقة | البوابة في `fn_dispatch_begin` (0008) تعيد حالة **انتظار** `awaiting_payment_method` (ليست تصعيداً): المهمة تبقى `scheduled` مع سبب ظاهر للمضيف (شريط في «اليوم» 0016) وللعمليات. 0015 يضيف **خطوة بطاقة اختيارية** في نهاية الإعداد («أضف بطاقتك الآن أو لاحقاً — لن تُعرض مهامك قبلها»). العمليات تتجاوز بإقرار مسجَّل. FoumN يتحمّل خطر التحصيل (يُدفع للشريك عمله المعتمد) | 0017 (المنطق)، 0008 (نقطة الاختناق)، 0015/0016 (الواجهة) |
| D-7 | إعادة البث | دلالة 0008: المهمة تُسحب فوراً (`accepted → offered`) ويفوز أول قابل. 0012 و0014 يتبنّيانها (0014 لا يمرّ بـ`escalated`) | 0008 يملك؛ 0012/0014 يصحّحان |
| D-8 | الشريك الخاص «فرد» | دور `worker` **فقط** (صف `partners` خاص بلا `partner_admin`؛ `fn_resolve_active_role` لا يسأله). الإسناد **آلي بلا عرض** (0008 `scheduled → accepted` ثم تعيين العامل الوحيد). 0015 يحذف لغة «العرض». «بلا رسوم تنظيف» = فرع في `fn_price_base` (0007): `price_base = 0` و`price_basis = 'private_partner'` والحقيبة تُفوتر | 0010، 0008، 0007، 0015 |
| D-9 | الدعوات | مدخل واحد `fn_create_invitation(role, org, property?, individual?)` في 0010 مع الأعمدة اللازمة (الأساسي/الاحتياطي، `individual`)؛ يُدرج صف `invitation` في الصندوق الصادر بالرمز الخام لـ0013. 0012 و0015 يستدعيانه ويحذفان `fn_invite_worker`/`fn_invite_private_partner` كدوال كتابة مستقلة. لا SMS للدعوة (OTP فقط عبر SMS) | 0010 |
| D-10 | الحجب | `blocked` (0006) للحجب المؤكَّد؛ النص غير المعروف = `block_pending`؛ 0014 **يغلّف** `fn_booking_decide_block` ويضيف السبب والتدقيق فقط (لا `cancelled`). `DTEND` في جاذر إن أول ما تفحصه عيّنة D1 | 0006، 0014 |
| D-11 | الصور الناقصة نهائياً وحذف الصور | `fn_ops_waive_missing_photos(task, reason)` بتدقيق في 0014. حذف الصور بعد 12 شهراً + سياسات احتفاظ موحّدة (`auth_events`، `whatsapp_inbound`، `calendar_sync_runs`) = مهمة **احتفاظ** في 0019 (وظيفة `pg_cron` واحدة بسجل) | 0014، 0019 |
| D-12 | أرضية مهلة الاعتراض | قبول A1 في 0016 (حتى 24 ساعة بعد القدوم التالي، وعلى الأقل 24 ساعة بعد اكتمال المهمة ووصول آخر صورة) | 0016 |
| D-13 | سعر الطلب اليدوي | يُعرض قبل التأكيد عبر دالة اقتباس للقراءة `fn_quote_task_price(unit, kind, window)` يملكها 0007 ويستهلكها 0016 | 0007، 0016 |
| D-14 | «الضيف موجود» | يوقف النافذة: 0007 يملك إعادة الحساب قارئاً حدثي `guest_present`/`guest_left` (من 0011) ويسمّي الحدث الثاني `guest_left_after_wait` تمييزاً عن إعلان المضيف `guest_left` | 0007، 0011 |
| D-15 | التنبؤ بالتأخر | مصدر واحد في 0008: `predictedMarginMinutes` على `workingMinutesBetween` (تقويم SLA) و`willMissWindowWithCalendar = margin < 0`؛ `risk_stage` مخزَّن. 0014 يستهلك ولا يعيد الحساب. لونه في كل الواجهات `needs-attention`؛ `failed` للمتعثرة فعلاً فقط | 0008، 0014/0012/0016 |
| D-16 | إعفاء `ops` من حارس `turnover_tasks` (Q1 في 0014) وتعديل الفحص ④ في 060 | الإعفاء **مؤقت** ويُغلق داخل 0017 (إعادة كتابة `fn_bill_invoice`/`fn_issue_weekly_invoices` بمنح لكل صف). تعديل ④ إلى قائمة سماح **مرفوض**: دوال `fn_ops_*` تعمل بدور `ops` ولا تحتاج `fn_grant_row_write('partners')` | 0017، 0014 |

**لغة المواصفات (D-17):** `spec.md` في كل تغيير **نثر عربي** (قاعدة `config.yaml` ومهارة `foumn-openspec-flow`)؛ تبقى بالإنجليزية فقط: عناوين `### Requirement:` و`#### Scenario:` (مراسي grep ومطابقة `MODIFIED`)، وكلمات SHALL/MUST/WHEN/THEN/AND، وأسماء القيم المعيارية. ترجمة الأساس `openspec/specs/*` إلى العربية مهمة منفصلة صغيرة تسبق أول أرشفة (تُضاف إلى الموجة 0).

## 2. جدول الملكية الملزم (دوال وملفات وأرقام)

### 2.1 الدوال المتنازَعة — مالك واحد وترتيب

| الدالة / الكائن | المالك | الترتيب والقاعدة |
|---|---|---|
| `fn_accept_offer` (تُنقل من 020 إلى ملف التوزيع، `drop` ثم `create` لتغيير الإرجاع) | 0008 | 0008 ← 0012 (سطر حارس الخاص فقط) ← 0017 (لا بوابة هنا؛ البوابة في `fn_dispatch_begin`) |
| `fn_dispatch_begin` / `fn_dispatch_create_offer` / `fn_rebroadcast_task` / `fn_dispatch_escalate` | 0008 | 0014 و0017 يستدعيان فقط؛ معاملات تجاوز العمليات (تعيين مباشر بإقرار السعة) تُضاف إلى واجهة 0008 |
| `fn_assign_worker` | 0012 | 0008 يحذف بند الإشعار منها؛ 0012 يضيف فحص `active`، `worker_assigned`/`worker_unassigned` |
| `fn_resolve_active_role` (022) | 0010 | 0012 يُبقي اختبار pgTAP لشرط `active` فقط |
| `fn_create_invitation` | 0010 | D-9 |
| `fn_price_base` / `fn_task_price_components` / `fn_quote_task_price` / `fn_execution_minutes(unit_type, kind)` | 0007 | 0008 يستبدل `fn_expected_execution_minutes`؛ 0017 ← 0018 يضيفان أعمدة بـ`drop` عند تغيير الإرجاع |
| `fn_task_partner_share_halalas` | 0018 | 0008 يحذف فرعه ويصحّح سيناريوه (85% من الصافي) |
| `fn_task_kit_consumption` → تُستبدل بـ`fn_consume_task_kit` | 0011 يضيف عملية `confirm_kit` تستدعي RPC ويحذف المشغّل؛ 0018 يملك الدفتر والقيود؛ 0017 يستهلك `fn_task_kit_charged_halalas` | 0011 ← 0018 ← 0017 |
| `fn_task_status_notify` (040) | 0013 (القائمة النهائية) | 0008 ← 0014 ← 0013 |
| `fn_resolve_dispute` | Guardian يدمج | 0007 (`partner_fault`) ← 0014 (تدقيق/إشعار/`at_fault`) ← 0017 (الإشعار الدائن) |
| `fn_cancel_task` | Guardian | إصلاح `NULL` (`is distinct from`) أولاً مع 0008 ← 0007 ← 0017 |
| `fn_create_manual_task` | Guardian | 0007 ← 0016 ← 0017 |
| `fn_declare_guest_left` | 0007 | يقبل `en_route`، يسجّل الإعلان عند وجود انتظار، يتبنّى الحجز اللاحق للمهمة اليدوية (طلبات 0016 C1–C3) |
| `trg_bookings_turnover_engine` (030) | 0007 | 0006 يحذف بند التضييق ويُبقي اختبار «تحديث `sources` لا يولّد حدثاً» |
| قرار الحجب | 0006 | 0014 يغلّف |
| `fn_audit_system_event` (إدراج تدقيق ضيّق للنظام/التطبيق) | 0014 | 0011 يستهلكه لرفض الرفع ورفض كشف الكود |
| `partners.active` | 0014 (افتراضي `true` للقائم) | 0008 و0015 يفلتران به بعده؛ `fn_accept_offer` يفحصه |
| `partner_slots.booked_count` | 0008 | `revoke update` على الجدول ثم `grant update (…)` بنمط 011 §6 |
| حارس الأعمدة المحمية (010) + استثناءات 011 §6 | Guardian | دفعة واحدة مع اختبار كتالوجي: أي عمود `price_%`/`%basis%`/`partner_share%` في `turnover_tasks` لا يقرؤه `foumn_app` |
| `price_book.partner_share_pct` وأعمدة التسعير الحسّاسة | 0018 + Guardian | سحب `SELECT` عن الأدوار غير `ops` |
| آلة الحالة (`machine.ts` ↔ 020) | 0008 يبدأ `transition-vectors.json` | كل تغيير يضيف صفه؛ pgTAP وVitest يتولّدان منه |
| سجل الجدولة (060) + اختبار 050 | Guardian | جدول واحد `(name, schedule, kind http|sql, target)`؛ الاختبار يقرؤه لا يعدّ رقماً؛ كل وظيفة SQL مباشرة = جسم قرار قابل للاختبار + غلاف بهوية `system:cron:<name>` |
| اختبارا 031 و060 | Guardian (قبل الموجة 1) | يصيران كتالوجيين: كل `SECURITY DEFINER` فيه `pg_temp`؛ كل دالة تكتب `turnover_tasks` تمنح `fn_grant_row_write` أو مدرجة في استثناء مسبَّب |
| صفحة `/r/<token>` | 0016 (الصفحة) + 0010 (المحمّل والتوكن) | `fn_task_report_projection` تُغلَّف بـ`SECURITY DEFINER` بفحص ملكية للمضيف/العمليات |
| `signReadUrl(path)` وفكّ كود الدخول | 0011 | 0010/0016/0015 يستهلكون |
| `(host)/layout.tsx` غلاف سطح المكتب | 0015 | 0016 يستهلك |
| `usePolling(interval)` | 0012 | 0014 (30 ث) و0016 (60 ث) يستهلكونه بثابت لكل شاشة |

### 2.2 أرقام ملفات SQL (`packages/db/sql`)

| الملف | المالك |
|---|---|
| `022_function_resolve_active_role.sql` | 0010 |
| `023_partner_admins_and_invitations.sql` · `024_report_links.sql` · `025_auth_events.sql` | 0010 |
| `026_function_worker_execution.sql` | 0011 |
| `027_sla_calendar_data.sql` (قبل 030 — `fn_sla_working_minutes` تستدعيها 030) | 0007 |
| `030` | 0007 ← 0017 ← 0018 |
| `035_functions_calendar_sync.sql` | 0006 |
| `036_functions_dispatch.sql` | 0008 |
| `040` | 0007 ← 0011 ← 0017 ← 0018؛ `fn_task_status_notify`: 0008 ← 0014 ← 0013 |
| `045_payments_and_prepaid.sql` | 0017 |
| `051_whatsapp_channel.sql` | 0013 |
| `060` | Guardian (سجل الجدولة) |
| `037_host_portal.sql` (عروض المضيف ودوالّه — بعد 020/026/036) | 0016 |
| `080_functions_ops_overrides.sql` · `081_audit_log_append_only.sql` | 0014 |
| `082_partner_payouts_and_share.sql` · `083_kit_stock_ledger.sql` | 0018 |
| `084_function_health_snapshot.sql` · `085_function_retention.sql` | 0019 |
| `086_partner_board.sql` | 0012 |

قواعد: كل ملف يمنح كائناته هو (نمط `070`)؛ `011` لا يذكر عرضاً أو دالة تُعرَّف بعده؛ أي تغيير توقيع = `drop function if exists <القديم>` + تعديل سطر المنح في مكانه + تأكيد pgTAP `to_regprocedure(<القديم>) is null`.

### 2.3 أرقام pgTAP (`packages/db/tests/pgtap`)

| التغيير | الأرقام |
|---|---|
| 0010 | 034–038 |
| 0007 | 043–049، 054–055 |
| 0013 | 052–053 |
| 0017 | 056–059 |
| 0006 | 061–062 |
| 0011 | 063–067 |
| 0015 | 070–076 |
| 0008 | 080–087 |
| 0014 | 090–093 |
| 0018 | 094–097 |
| 0012 | 098 |
| 0016 | 099 |
| 0019 | 100–101 |

### 2.4 القيم الموحَّدة

| القيمة | الرقم الواحد |
|---|---|
| أسباب رفض العرض | قائمة 0008: `busy` `too_far` `no_staff` `capacity` `other` (0012 يستوردها) |
| أسبوع الفوترة والتسوية | الاثنين–الأحد بتوقيت الرياض؛ إصدار الفاتورة الاثنين 05:00، إغلاق التحويلات الاثنين 08:00 (تقويم العرض في 0016 يبدأ الأحد — عرض فقط) |
| استقصاء اللوحات | شريك 20 ث · عمليات 30 ث · مضيف 60 ث (خطّاف واحد) |
| رابط التقرير 72 ساعة · الدعوة 7 أيام · جلسة `ops` 24 ساعة | كما في 0010 |
| `partner_id` على `turnover_tasks` | **فارغ حتى القبول** (0008)؛ 030 و`fn_create_manual_task` يكتبانه فارغاً؛ مستلم إشعارات `offered` يُحلّ من `task_offers` |
| الاستعجال | `slack < 180` دقيقة، 3000 هللة، مرة واحدة |
| قوالب الصندوق الصادر التي يدرجها كل تغيير | تُسجَّل في سجل 0013 بوسم `notif-emits` في الدالة المُدرِجة |

## 3. قرارات التصميم (من مراجعة الهوية البصرية)

| # | القرار | المالك |
|---|---|---|
| V-1 | `kit` و`needs-attention` متطابقان فعلياً في التوكنز (`#F6EBD2`/`#8A5F0E`، وفي الداكن `#D9A13F` للثلاثة). **الآن:** قاعدة في `DESIGN.md` تفرض أيقونة ونصاً مختلفين دائماً (`PackageCheck` + «حقيبة» للحقيبة؛ `AlertTriangle` + كلمة التحذير للنقص)، وتأكيد في `colors.test.ts` يوثّق أن التساوي مقصود. **لاحقاً (قرار مؤسس):** إزاحة `needs-attention` نحو البرتقالي | 0009 |
| V-2 | التنبؤ بالتأخر = `needs-attention` في كل الواجهات؛ `failed` للمتعثرة/المتأخرة فعلاً؛ إجراء التعافي («بثّ للاحتياطي»، «إعادة التوزيع») زر `primary` تركوازي؛ `danger` للهدّام فقط | 0012، 0014، 0016 |
| V-3 | **ملحق 0009** (يُوقَّع قبل الموجة 2): `Dialog` بـ`variant="drawer"` هو الورقة السفلية الوحيدة (تُحذف `Sheet`/`TaskDrawer`/`ImpactSheet` كمكوّنات مستقلة) · `Banner({tone, icon, title, action})` · `StatusPill({tone,label,icon})` بخمس نغمات (`StatusBadge` غلاف للمهمة) · `Checkbox` `RadioGroup` `SegmentedControl` + خانة `adornment` في `Field` · `DataTable` بـ`cardsBelow`، `density`، `stickyHeader`، `rowAction`، «تحميل المزيد» · `numeric-lg` (20/28/600) و`numeric-xl` (30/40/600) وخاصية `size` في `Money`/`Numeric` · `BottomBar` للعامل ومسارات الإعداد بلا `RoleNav` · خانة `illustration` في `EmptyState` مع رسوم SVG من التوكنز · واجهة `TaskCard` الأساسية (`alert {tone,label}`، `kind`، `kit {label,state}` عبر `KitBadge`) · `PhotoGrid` بوضع `pairs` | 0009 |
| V-4 | الطباعة: قيم 0009 مقبولة مع تعديل ارتفاع سطر العناوين: `display-lg` 36/52/700 · `display-md` 30/44/700 · `headline-lg` 24/36/600 · `headline-md` 20/28/600؛ الأردية: `label-sm` 14px/600 في `:lang(ur)` والاحتياط Naskh → Plex Sans Arabic → serif؛ الأرقام غربية، ميلادي مثبّت `ca-gregory`، `85.00 ر.س` عربي و`SAR` en/ur، AM/PM لـen/ur | 0009 |
| V-5 | التنسيق من `@foumn/i18n` فقط (`formatSar` `formatDate` `formatTime` `formatDateTime`): 0012 يحذف احتياط `Intl` (A7)، 0014 يسمّي هذه الدوال، 0015/0016 يحذفان وسوم `Intl` | 0012، 0014، 0015، 0016 |
| V-6 | `StatusBadge` و`ProgressBar` وكل ما يرسمه العامل يأخذ `label` مترجماً (العربي المضمَّن في `StatusBadge`/`WorkerCard`/`CountdownTimer` يُنقل إلى i18n) — بند غير مشروط في 0011، و`LangSwitch` 48px غير مشروط | 0011 |
| V-7 | بوابة Stitch بلا تصدير: يُقبل `spec.md` عكسي مع لقطات معاينة حيّة دليلاً عند غياب تصدير Stitch — يُسجَّل في `design/README.md` وCHECKLIST §7 | 0009 |
| V-8 | يُثبَّت في `DESIGN.md` دفعة واحدة (مهمة في 0009): جدول الطباعة النهائي، سياسة الأرقام، `--fn-scrim`، حدود الحقول `muted`، جدول نغمات موحَّد (مهمة/فاتورة/كشف/شدّة SLA)، مقياس `z`، نقاط الكسر (`md=768` بطاقات↔جدول، `lg=1024` غلاف سطح المكتب، `xl=1280`) وعرض الغلاف لكل دور، شخصية العمليات، تصحيح خريطة الشاشات (`/w/uploads` شاشة مستقلة، `/onboarding`، `/w/offline`، `/r/<token>`، «طريقة الدفع»، قسم «تحويلات متعثرة» في `ops/partners`)، تفسير «إجراء أساسي واحد» (لكل بطاقة/صف)، نمط التأكيد (خطأ سطري، نجاح Toast)، سياسة البيانات القديمة (محتفظ بها للشريك/العمليات، ممنوعة في «اليوم») | 0009 |

## 4. بنود الإصلاح لكل تغيير

كل بند يُطبَّق بـ`/opsx:update` (تحديث `proposal`/`design`/`tasks`/`specs` معاً) ثم `openspec validate <id> --strict`. الترميز: **R** سلوك/ملكية، **H** قاعدة بيانات، **V** تصميم.

### 0006 calendar-sync-live
- R: احذف بند تضييق `trg_bookings_turnover_engine` (المالك 0007)؛ أبقِ اختبار «تحديث `sources` لا يولّد حدثاً».
- R: صيغة `notifications.to` لقناة `in_app` = `org:<id>`/`ops` كالقائم (040 يبذر `in_app` فعلاً).
- H: `fn_sync_watchdog` = جسم قرار قابل للاختبار بدور التطبيق + غلاف جدولة (نمط 060)؛ وظيفتها تُسجَّل في سجل 060 لا كـ«الرابعة».
- H: اختبار القفل بجلستين يحتاج اختبار تكامل (pgTAP جلسة واحدة).
- R: أزل الادّعاء أن الدالة «الكاتب الوحيد» لـ`missing_syncs`/`cancel_held_at` أو أضف حارساً.
- R (0019): اسمح بمضيفات iCal محلية عبر متغيّر بيئة اختبار (`FOUMN_ICAL_ALLOW_HOSTS`) مع رفضها افتراضياً.
- D-17: تعريب `spec.md`.

### 0007 turnover-engine-sla-calendar
- R: ملف SLA يصبح `027_sla_calendar_data.sql` (قبل 030).
- R: `fn_declare_guest_left`: يقبل `en_route`، يسجّل الإعلان عند وجود انتظار، ويتبنّى الحجز اللاحق للمهمة اليدوية (C1–C3 من 0016) — بنود صريحة في tasks وسيناريوهات.
- R (D-14): إعادة الحساب تقرأ `guest_present`/`guest_left_after_wait` من 0011.
- R (D-13): `fn_quote_task_price` للقراءة.
- R (D-8): فرع الشريك الخاص في `fn_price_base` (`price_base=0`، `price_basis='private_partner'`).
- R (D-2): `fn_task_price_components` و`fn_execution_minutes(unit_type, kind)` (0008 يستبدل القديمة)؛ إشعار «شريك المهمة» عند `offered` يُحلّ من `task_offers`.
- H: `price_basis` يُضبط صراحة في الحوامل (اختبارات 041 تُدرج مهاماً مباشرة)؛ `partner_basis_halalas` يُعاد حسابه من `fn_reprice_unpriced_task`.
- R: بوابة 0003 ليست دائرية: البنود المنقولة تُوسم في `0003/tasks.md` ويُؤرشَف 0003 في الموجة 0 (المنسّق).
- D-5: توثيق أن `plan_*` يبقى بلا واجهة.
- D-17: تعريب `spec.md` (الملفان).

### 0008 dispatch-engine
- H (C1): `is distinct from` في `fn_cancel_task`/`fn_assign_worker` + pgTAP «شريك آخر يلغي مهمة `offered` يُرفض» — قبل تفريغ `partner_id`؛ وتعديل 030 و`fn_create_manual_task` ليكتبا `partner_id` فارغاً (C9).
- H (C2): `fn_accept_offer` تُنقل إلى `036_functions_dispatch.sql` بـ`drop` ثم `create` ومنحها هناك وحذفها من 020؛ ملف 035 → 036.
- R: احذف بند الإشعار من `fn_assign_worker` (المالك 0012)؛ احذف فرعك في `fn_task_partner_share_halalas` وصحّح سيناريو النصيب (85% من الصافي بلا ضريبة وحقيبة).
- R: استبدل `fn_expected_execution_minutes` بـ`fn_execution_minutes(unit_type, kind)` (0007).
- R (D-6): `fn_dispatch_begin` يعيد `awaiting_payment_method` عند غياب وسيلة دفع (المنطق في 0017)؛ معاملات تجاوز العمليات في الواجهة (0014).
- R (D-15): صدّر `predictedMarginMinutes`/`willMissWindowWithCalendar`.
- H: `task_dispatch_state` لـ`ops` قراءة فقط؛ `partner_slots`: `revoke update` ثم `grant update (…)`؛ سياسة توسيع `turnover_tasks_partner_select` §7.1–7.3 **تُحذف** (0012 يملك `fn_partner_offer_cards`).
- H: ابدأ `transition-vectors.json` (آلة الحالة) وأضف `scheduled → escalated`.
- R: فحص `partners.active` عند اختيار الشريك والقبول (بعد 0014).
- D-4: سجّل `task_at_risk`/`task_assigned_private` في سجل القوالب.

### 0009 ui-foundation-typography-numerals
- V-3 الملحق كاملاً، V-4 القيم المعدَّلة، V-1 القاعدة والتأكيد، V-7 بوابة Stitch، V-8 تثبيت `DESIGN.md`.
- V: `Avatar` 44px استثناء مقاس موثَّق؛ `WorkerCard` اسم الشركة و«موثّق» → `body-sm`؛ `headline-md` لعناوين الأقسام، أسماء القوائم `body-md/600`.
- V: الخطأ سطري بجوار الحقل/البطاقة؛ النجاح Toast إن لم يغيّر القائمة.
- خريطة التغييرات: المكوّنات القائمة 13 لا 14 (المنسّق يصحّح §1).

### 0010 phone-otp-auth-and-roles
- R (D-9): `fn_create_invitation` المدخل الوحيد بالأعمدة اللازمة (الأساسي/الاحتياطي، `individual`، الوحدة) + إدراج صف `invitation` بالرمز الخام في الصندوق الصادر.
- R (D-8): الفرد الخاص = عضوية `worker` فقط.
- H: `fn_resolve_active_role` وحدك (يتضمن `workers.active = 1`؛ 0012 يُبقي اختباراً).
- H: ملفات SQL `023/024/025` بالأسماء في §2.2 وpgTAP 034–038؛ توحيد الانجراف الداخلي (tasks تذكر 034–038 وdesign تذكر 023).
- H: `fn_task_report_projection` تُغلَّف بـ`SECURITY DEFINER` بفحص ملكية (مضيف المؤسسة أو `ops`)؛ الصفحة `/r/<token>` ملك 0016.
- H: مشغّل `auth.users` بالشروط: بسيط، `search_path` ثابت، لا يرمي استثناءً لـGoTrue، وفحص وجوده في `provision:verify`.
- D-17: تعريب السيناريوهات.

### 0011 worker-pwa-execution
- R (R5): عملية `confirm_kit` تستدعي `fn_consume_task_kit` (0018 يملك الدفتر) وحذف المشغّل القديم؛ `signReadUrl` وفكّ كود الدخول في `arrive` ملكك.
- H (C2): `drop function if exists fn_complete_task(uuid, boolean)` + تعديل المنح في 020 + تأكيد pgTAP.
- H: ملفك `026_function_worker_execution.sql`؛ pgTAP 063–067؛ دوال التغطية (`fn_task_photo_coverage`…) `invoker` أو بفحص ملكية.
- H (C6): رفض الرفع ورفض كشف الكود يُسجَّلان عبر `fn_audit_system_event` (0014) لا بإدراج مباشر.
- R (D-14): سمِّ حدث إنهاء الانتظار `guest_left_after_wait`.
- D-4: سجّل أسماءك الخمسة في سجل 0013 (`upload_stuck` `access_unresolved` `task_issue_reported` `kit_not_placed` `linen_low`).
- V-6: ترجمة `StatusBadge`/`ProgressBar`/`WorkerCard`/`CountdownTimer` بند غير مشروط؛ `LangSwitch` 48px غير مشروط؛ استعمل `BottomBar` و`Dialog` من 0009؛ `/w/uploads` شاشة مستقلة (DESIGN.md يُصحَّح في 0009).
- R (0019): `data-testid` للخطوات التسع وحالة الرفع بالأسماء التي يطلبها 0019 §2.7.
- D-17: تعريب `spec.md` (الملفان).

### 0012 partner-board
- R (D-7): تبنِّ دلالة إعادة البث من 0008 (المهمة تُسحب فوراً)؛ استورد أسباب الرفض من 0008.
- R (D-9): `fn_invite_worker` تستدعي `fn_create_invitation`؛ احذف إدراج `worker_invite` المستقل؛ تعطيل العامل بدالة واحدة `fn_set_worker_active` (ذرّية مع إبطال الجلسات).
- H: `fn_assign_worker` ملكك (فحص `active`، `worker_assigned`/`worker_unassigned`)؛ `fn_resolve_active_role` ليس ملكك (اختبار فقط)؛ `fn_partner_offer_cards` تبقى (0008 يحذف توسيع السياسة)؛ pgTAP رقم 098.
- V-5: احذف احتياط `Intl` (A7) واستعمل أدوات 0009؛ V-2: «لن يلحق» `needs-attention` وزر البث `primary`؛ V-3: `Dialog` من 0009 بدل `Sheet`؛ احذف `AddWorkerSheet` من `FIELD_FILES` واعتمد `Field`؛ `RadioGroup` للعمّال/الأسباب؛ `usePolling` ملكك (20 ث)؛ توحيد «الأردية».
- R (0019): `data-testid` لقبول العرض والتعيين.

### 0013 whatsapp-channel
- R (D-4): حوّل «Twelve fixed» إلى `MODIFIED` للأساس «Roughly twelve…»؛ الحارس يفحص الانتماء للسجل لا العدد؛ أضف `task_at_risk` `invitation` `charge_failed` `payout_sent` + أحداث 0011 الخمسة + `worker_assigned`/`worker_unassigned`؛ المبالغ مسموحة في المالية؛ `in_app` للعمليات فقط.
- R: استثناء إقامة البيانات (Meta) مهمة توثيق في `04-security-and-compliance.md` بمراجعة `data-privacy-officer`.
- R: أسرار المزوّد في متغيّرات بيئة التطبيق (مقبول — لا دالة `vault` جديدة لدور التطبيق).
- R (0019): عنوان أساسي للمزوّد قابل للتبديل بمتغيّر بيئة اختبار.
- تُدمج آخر الموجة 2.

### 0014 ops-console
- R (D-7): `fn_ops_redispatch_task` يستدعي `fn_rebroadcast_task`/واجهة 0008 ولا يمرّ بـ`escalated` ولا يكتب `task_offers` مباشرة.
- R (D-10): `fn_ops_decide_block` يغلّف `fn_booking_decide_block` (نتيجة `blocked` لا `cancelled`).
- R (D-11): `fn_ops_waive_missing_photos(task, reason)`.
- R (D-15): استهلك `predictedMarginMinutes` من 0008؛ لا تعريف ثانٍ في `prediction.ts`.
- R (D-3): استهلك سلّم 0017 واحذف `ops/cancellation-tier.ts`؛ اختبار `partial_credit` يتبع 0017 (المجموع = مجموع البنود).
- H (D-16): لا تعديل للفحص ④؛ احذف `fn_grant_row_write('partners')` من دوال `fn_ops_*`؛ Q1 يُغلق في 0017.
- H (C6): `fn_audit_system_event` ضيّقة بقائمة سماح لأنواع الأحداث.
- H: `partners.active` افتراضي `true` للقائم ونوع متسق؛ ملفاتك `080/081`؛ pgTAP 090–093؛ سياسة `audit_log` بنود H5 (سبب + إثبات بقاء الحالات).
- V-5: سمِّ دوال 0009 (`formatSar`…)؛ V-2: `needs-attention` للتنبؤ وزر `primary`؛ V-3: `Dialog variant="drawer"` بدل `TaskDrawer`، `DataTable` بخصائص الملحق؛ هدف اللمس 48px تحت `lg`؛ «لا `kit`» خارج شاشة الحقائب؛ شخصية العمليات تُضاف لـ`DESIGN.md` (0009).

### 0015 host-onboarding-units
- R (D-8): احذف لغة «العرض» للشريك الخاص (الإسناد آلي من 0008)؛ «بلا رسوم تنظيف» يملكه 0007 (أحِل).
- R (D-9): `fn_invite_private_partner` تستدعي `fn_create_invitation`؛ لا `partners` من عندك ولا SMS.
- R (D-6): خطوة بطاقة اختيارية في نهاية الإعداد (المنطق في 0017).
- R: `partner_id` فارغ عند العرض (افتراض A13 خاطئ)؛ `fn_list_network_partners` يفلتر `partners.active`؛ محوّل لنتائج مزامنة 0006 التجريبية.
- H: pgTAP 070–076 كما هي؛ `fn_partner_serves_org` مساعد مشترك مقترح (يبدأه 0008).
- V-5: احذف وسوم `Intl`؛ V-3: `Dialog` بدل `ImpactSheet`، `Field`/`SegmentedControl`؛ غلاف `(host)/layout.tsx` ملكك؛ ترقيم الخطوات عنصر DOM لا داخل SVG؛ خطوات جاذر إن لا «TBD» قبل الاعتماد؛ `lib/host/sample.ts` واحد مع 0016.
- D-17: تعريب `spec.md` (الثلاثة).

### 0016 host-today-report-dispute
- R (C4): ترتيب `fn_create_manual_task` 0007 ← 0016؛ C1–C3 صارت بنوداً في 0007 (أحِل).
- R (D-13): اعرض السعر قبل التأكيد عبر `fn_quote_task_price`.
- R (D-6): شريط «بانتظار وسيلة دفع» في «اليوم».
- R: صفحة `/r/<token>` ملكك (0010 المحمّل)؛ `signReadUrl` من 0011؛ `host_task_feed`/`host_task_progress` تُعرَّف في ملف بعد 020/026 لا في 011، ويُمنح هناك.
- H (C2): `fn_verify_task` بمعامل جديد = `drop` للتوقيع القديم؛ pgTAP 099؛ الاعتماد التلقائي يتولى `pending_upload` بعد إعفاء 0014.
- V-2/V-3/V-5: `attention` → `alert {tone,label}` في `TaskCard` من 0009؛ `PhotoGrid pairs` بدل `BeforeAfterPairs`؛ احذف وسوم `Intl`؛ `usePolling` من 0012 بـ60 ث؛ `lib/host/sample.ts` مع 0015.
- D-17: تعريب كتل `MODIFIED`.

### 0017 billing-cards-invoices
- R (D-6): البوابة في `fn_dispatch_begin` تعيد انتظاراً؛ اسم الدالة الفعلية `fn_recompute_task_for_booking` (لا `fn_upsert_turnover_task`)؛ خطوة البطاقة في 0015 (أحِل).
- R (R13): إنشاء `payments` داخل `fn_ensure_task_invoice_line`؛ تجاوز السعر مع خصم ناجح = رفض أو تسوية.
- R (D-2): استهلك `fn_task_price_components` من 0007؛ `price_total = base+kit+urgent+season+linen+waiting`؛ `fn_task_kit_charged_halalas` من 0018.
- R (D-3): سلّم الإلغاء ملكك (TS + SQL)؛ حدّث اختبارات 0014.
- H (C4/D-16): `fn_issue_weekly_invoices`/`fn_sweep_no_shows` بهوية `system:cron:<name>` وجسم قابل للاختبار؛ إغلاق إعفاء `ops` بإعادة كتابة `fn_bill_invoice` بمنح لكل صف.
- H: `fn_price_turnover_task` بتغيير أعمدة الإرجاع = `drop`؛ `fn_resolve_dispute` بعد 0014؛ pgTAP 056–059؛ سياسات الفواتير بنود H5؛ `price_book` أعمدة حسّاسة تُسحب عن غير `ops`.
- D-5: لا تحصيل باقات.
- D-4: سجّل `charge_failed`/قوالبك المالية في 0013.
- V: `DataTable` و`Money` في شاشة الفواتير؛ مواصفة طباعة PDF (فاتح فقط، الخطوط والأحجام)؛ شعارات البطاقات نص + `CreditCard`.
- D-17: تعريب كتل `MODIFIED`.

### 0018 partner-payouts-kits-ledger
- R (D-1/D-2): أعد أمثلتك على الأرقام الحيّة؛ الأساس `base+urgent+season`؛ الملاءات والانتظار سطور مستقلة؛ الحقيبة الموسّعة 3500 مؤقتاً.
- R (R5): الخصم عبر `fn_consume_task_kit` يستدعيها 0011؛ احذف مشغّل الخصم القديم؛ 0017 يستهلك `fn_task_kit_charged_halalas`.
- H: أهلية التسوية تستثني `price_basis='unpriced'` وتشترط سطر فاتورة؛ `partner_basis_halalas` يُستثنى من قراءة الشريك (اختبار كتالوجي) ويُعاد حسابه من 0007/0014؛ `price_book.partner_share_pct` يُسحب عن غير `ops`؛ ملفاتك `082/083`؛ pgTAP 094–097؛ سياسات `ops_all` بنود H5؛ إقفال الأسبوع بهوية `system:cron:*` كما خططت.
- R: المهمة المُلغاة برسم تدخل الكشف بنصيب 85% (D-3)؛ `provider_account_ref` يُدخله ops في `fn_ops_update_partner` (0014).
- V: `KitBadge` من 0009 (احذف «الاستخراج»)؛ شريط التسليمات = `Banner`؛ `StatusPill` لحالات الكشف؛ «تحويلات متعثرة» قسم في `ops/partners`.
- D-4: سجّل `payout_sent` وقوالبك.
- D-17: تعريب `spec.md` (الأربعة).

### 0019 golden-path-pilot-readiness
- R: مقابس الاختبار = متغيّرات بيئة اختبار يملكها كل تغيير (0006 `FOUMN_ICAL_ALLOW_HOSTS`؛ 0010/0013/0017/0018 عنوان أساسي للمزوّد)؛ `data-testid` تطلبها من 0011/0012 بالأسماء.
- R (D-11): وظيفة الاحتفاظ الموحّدة (صور 12 شهراً، `auth_events`، `whatsapp_inbound`، `calendar_sync_runs`).
- R: تصريف الـ36 إشعاراً العالقة من 0003 (بند منقول إليك).
- D-17: `design.md` عربي (37% فقط).

## 5. ما يبقى خارج كل التغييرات (يُسجَّل في `PROGRESS.md` كبنود مفتوحة)
- صندوق وارد `in_app` للمضيف/الشريك (بعد الـMVP).
- موافقة واتساب بعد «إيقاف» (شاشة إعدادات صغيرة — تُضاف إلى 0015 إن اتسع الوقت).
- توجيه `reclean` إلى الشريك المقصّر (المالك 0014، يُبنى على واجهة 0008 بتجاوز `primary_partner`).
- قرارات خارجية قائمة: Q2 (بائع/وكيل)، Q3 (مزوّد الدفع)، ضريبة شحن الرصيد المسبق (المحاسب)، قابلية ضبط Send SMS Hook على كرانل (القرار الحاسم لـ0010)، تثبيت `pino` و`fake-indexeddb` و`adhan` كتبعيات (اسأل أولاً).

## 5ب. تسليمات صغيرة بين التغييرات رفعها الكتّاب بعد جولة الإصلاح (تُطبَّق عند `/opsx:apply` للمالك)

| من | إلى | المطلوب |
|---|---|---|
| 0012 | 0008 | `fn_rebroadcast_task` تُدرج `worker_unassigned` للعامل الذي فُرِّغ |
| 0012 | 0010 | أداة إبطال جلسات مستخدم (`fn_set_worker_active` تعتمد عليها) |
| 0007 | 0013 | تسجيل `task_window_changed` و`guest_left_declared` في السجل (وإلا `in_app` للعمليات) |
| 0014 | 0017 | إعفاء رسم الإلغاء لسبب `ops_error` |
| 0014 | 0008 | معاملات تجاوز العمليات: شريك محدد، تجاوز السعة، تعيين مباشر |
| 0018 | 0014 | معامل `p_provider_account_ref` في `fn_ops_update_partner` |
| 0011 | 0014 | نوعا حدث `photo_sign_denied` و`access_code_denied` في قائمة سماح `fn_audit_system_event` |
| 0016/0015 | — | اسم ملف العيّنة الواحد `lib/host/sample.ts` (0015 يصحّح `sample-unit.ts`) |
| 0019 | 0003 | وسم بند «تصريف الـ36 إشعاراً» في `0003/tasks.md` بـ«منقول إلى 0019»؛ وإضافة `foumn_retention`/`foumn_retention_photos` إلى سجل 060 (Guardian) |
| 0006/0010/0013 | 0019 | حذف تنظيفاتها الفرعية أو إحالتها إلى وظيفة الاحتفاظ الموحّدة |
| 0010 ↔ 0015 | — | صف `partners` الخاص يُنشأ عند الدعوة لا القبول (A8 في 0015) — يؤكده 0010 |

**تفسير «بنود H5» (طلبه ثلاثة كتّاب):** لكل سياسة RLS قائمة تُعاد كتابتها: (1) سطر سبب موثَّق على السياسة نفسها، و(2) اختبار pgTAP يثبت بقاء كل مسار كتابة/قراءة مشروع كان يعمل قبلها. هذا هو المقصود، وما فسّره الكتّاب مطابق له.

## 6. ترتيب الدمج المعدَّل
```
الموجة 0   أرشفة 0003 (وسم البنود المنقولة + ADDED→MODIFIED) · ترجمة الأساس إلى العربية ·
           اختبارا 031/060 كتالوجيان · سجل 060 · إصلاح NULL في fn_cancel_task
الموجة 1   0006 ──► 0007 ──► 0008    ∥   0009 (ملحقه موقَّع)   ∥   0010
الموجة 2   0011 ∥ 0012 ∥ 0014  ──► 0013 آخراً (حارس السجل)
الموجة 3   0015 ──► 0016
الموجة 4   0017 ──► 0018
الموجة 5   0019
```
