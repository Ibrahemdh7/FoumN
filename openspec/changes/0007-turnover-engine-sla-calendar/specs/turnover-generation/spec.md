## MODIFIED Requirements

### Requirement: Task kind is turnover by default, deep for long stays, and re-clean or manual on explicit request

على النظام (SHALL) أن يجعل نوع المهمة المولَّدة من حجز `turnover` افتراضياً، وأن يولّد النوع `deep` تلقائياً للإقامة من 7 ليالٍ فأكثر، وأن يدعم النوع `reclean` (بمبادرة المضيف أو العمليات، ويُحمَّل على الشريك المقصّر) والنوع `manual` (بمبادرة المضيف وغير مرتبط بحجز) كإنشاءين صريحين لا تلقائيين. ويجوز (MAY) للطلب اليدوي أن يطلب `deep`، ولا يجوز له (SHALL NOT) إنشاء `turnover` أو `reclean`.

#### Scenario: A short stay checks out

- **WHEN** كان طول إقامة الحجز أقل من 7 ليالٍ
- **THEN** يكون نوع مهمته المولَّدة `turnover`

#### Scenario: A long stay checks out

- **WHEN** كان طول إقامة الحجز 7 ليالٍ أو أكثر
- **THEN** يكون نوع مهمته المولَّدة `deep` تلقائياً دون أن يطلبه المضيف
- **AND** تُسعَّر المهمة بسعر التنظيف العميق المنشور لنوع وحدتها، لا بسعر الدوران العادي

#### Scenario: Ops orders a re-clean after a dispute

- **WHEN** تحسم العمليات (ops) اعتراضاً بطلب إعادة تنظيف
- **THEN** تُنشأ مهمة من النوع `reclean` ابنةً للمهمة المعترَض عليها (`parent_task_id` مضبوط)
- **AND** تُحمَّل على الشريك المقصّر لا على المضيف

#### Scenario: A host requests a deep clean by hand

- **WHEN** ينشئ المضيف (host_owner) طلباً يدوياً من النوع `deep` لوحدة `2br` بنافذة ليست قصيرة المهلة
- **THEN** تُنشأ مهمة من النوع `deep` غير مرتبطة بأي حجز
- **AND** سعرها الأساسي هو سعر التنظيف العميق المنشور لوحدة `2br`: 12,900 هللة (129.00 ر.س)

#### Scenario: A manual request cannot create a turnover or a re-clean

- **WHEN** ينشئ المضيف (host_owner) أو العمليات (ops) طلباً يدوياً نوعه `turnover` أو `reclean`
- **THEN** يُرفض الطلب بخطأ يسمّي الأنواع المسموحة للطلب اليدوي (`manual` و`deep`)
- **AND** لا تُنشأ أي مهمة

### Requirement: Slack is the window minus expected execution time, and drives urgency

على النظام (SHALL) أن يحسب `slack_minutes` بأنه دقائق العمل داخل نافذة المهمة (مدتها مطروحاً منها الوقت المستثنى بتقويم SLA) مطروحاً منها مدة التنفيذ المتوقعة لنوع الوحدة ونوع المهمة، وأن يُبقي الناتج السالب سالباً، وأن يعدّ الأصغر slack موجباً لمهل توزيع أقصر وبثٍّ أبكر (انظر قدرة `dispatch`)، بتوقيت Asia/Riyadh.

#### Scenario: Ample slack

- **WHEN** كانت نافذة دوران `3br` من 06:00 إلى 12:00 يوم أحد بلا وقت مستثنى داخلها، وكانت مدة التنفيذ المتوقعة لدوران `3br` ساعتين
- **THEN** تكون `slack_minutes` تساوي 240

#### Scenario: Tight slack

- **WHEN** كانت نافذة دوران `2br` من 14:00 إلى 15:30 ونافذة صلاة العصر 15:15–15:40 مستثناة، فتبقى 75 دقيقة عمل مقابل تنفيذ متوقع 100 دقيقة
- **THEN** تكون `slack_minutes` تساوي -25، مخزَّنة -25 لا مقرَّبة إلى 0
- **AND** تعدّ قدرة `dispatch` المهمة عاجلة

#### Scenario: A deep task is expected to take longer than a turnover

- **WHEN** كانت نافذة وحدة `2br` من 11:00 إلى 16:00 يوم خميس مع استثناء نافذتي الظهر (12:00–12:25) والعصر (15:15–15:40)، فتبقى 250 دقيقة عمل
- **THEN** تكون `slack_minutes` لمهمة `turnover` تساوي 150 (تنفيذ متوقع 100 دقيقة)
- **AND** تكون `slack_minutes` لمهمة `deep` على النافذة نفسها تساوي 100 (تنفيذ متوقع 150 دقيقة)

### Requirement: Inserting, cancelling, or shifting the next booking recomputes the preceding task's window

على النظام (SHALL) أن يعيد حساب نافذة المهمة التي تعتمد نهاية نافذتها على الحجز *التالي* (موعد قدومه) كلما أُدرج ذلك الحجز أو أُلغي أو أُزيحت تواريخه، وأن يعيد حساب المهمتين على جانبي الحجز المُزاح: التي كانت تسبقه والتي صارت تسبقه.

#### Scenario: A new next-booking is inserted after a task already exists

- **WHEN** كانت نهاية نافذة مهمة مضبوطة على «+24 ساعة» (لا حجز تالياً معروفاً) ثم أُكِّد حجز جديد للوحدة نفسها بموعد قدوم أبكر
- **THEN** تُعاد نهاية نافذة المهمة إلى موعد قدوم ذلك الحجز
- **AND** تُعاد حسابات slack تبعاً لذلك

#### Scenario: The next booking is cancelled

- **WHEN** يُلغى الحجز الذي يلي مغادرة المهمة مباشرة
- **THEN** تُعاد نهاية نافذة المهمة إلى موعد قدوم الحجز التالي *الجديد*، أو إلى +24 ساعة إن لم يبقَ أي حجز

#### Scenario: A booking shifts to dates after another booking

- **WHEN** كان للحجز A مهمة، ويصل الحجز B بعد مغادرة A، ويصل الحجز C بعد B، ثم تُزاح تواريخ B إلى ما بعد مغادرة C
- **THEN** تُعاد نهاية نافذة مهمة A إلى موعد قدوم C لأنه صار الحجز التالي بعد A
- **AND** تُعاد نهاية نافذة مهمة C إلى موعد قدوم B الجديد لأن B صار يتبع C

### Requirement: A host declaring the guest has left moves the window start earlier

على النظام (SHALL) أن يتيح تقديم بداية نافذة المهمة قبل وقت المغادرة الافتراضي للوحدة حين يعلن المضيف أن الضيف غادر، وأن يعيد حساب slack ويُشعر الشريك المُسنَد إليه أو المعروض عليه بالبداية الأبكر. ويقبل الإعلان (SHALL) من يوم المغادرة وقبل بدء العمل، ولا يقدّم البداية إلا إلى الأبكر، وينجو من إعادة حساب النافذة لاحقاً، ويُسجَّل حين ينتظر العامل ولو لم تتحرك النافذة.

#### Scenario: Guest leaves before the default checkout time

- **WHEN** يضغط المضيف «الضيف غادر» لوحدة وقت مغادرتها الافتراضي 12:00، عند 10:30
- **THEN** تنتقل بداية نافذة المهمة المرتبطة إلى 10:30
- **AND** يزيد slack تبعاً لذلك، ويُشعَر الشريك المعروضة عليه المهمة أو المقبِل لها بالبداية الأبكر

#### Scenario: The declaration lands on an offered task

- **WHEN** يعلن المضيف (host_owner) عند 10:30 أن الضيف غادر في دوران `2br` حالته `offered` ونافذته 12:00–16:00 يوم خميس مع استثناء الظهر والعصر (190 دقيقة عمل، slack 90)
- **THEN** تصير النافذة 10:30–16:00 وتصير `slack_minutes` تساوي 180 (280 دقيقة عمل ناقص 100)
- **AND** يبقى العرض مفتوحاً مع مدير الشريك (partner_admin) الذي يُشعَر بالبداية الأبكر
- **AND** لا يتغير سعر المهمة

#### Scenario: The declaration survives a later recompute

- **WHEN** تُعاد حسابات مهمة قُدِّمت بدايتها إلى 10:30 لأن الحجز التالي تغيّر
- **THEN** تبقى بداية نافذتها 10:30 وتتحرك نهاية النافذة وslack فقط

#### Scenario: A declaration after the default start changes nothing

- **WHEN** يعلن المضيف (host_owner) عند 12:40 أن الضيف غادر لمهمة تبدأ نافذتها عند 12:00 ولا عامل ينتظر
- **THEN** تبقى بداية النافذة 12:00
- **AND** لا يُرسَل أي إشعار للشريك ولا يُسجَّل أي حدث

#### Scenario: A declaration before the checkout day is rejected

- **WHEN** يعلن المضيف (host_owner) أن الضيف غادر في يوم يسبق تاريخ مغادرة الحجز
- **THEN** يُرفض الإعلان وتبقى المهمة كما هي

#### Scenario: The worker is already on the way

- **WHEN** يعلن المضيف (host_owner) أن الضيف غادر عند 10:30 لمهمة حالتها `en_route` ونافذتها تبدأ 12:00
- **THEN** تنتقل بداية النافذة إلى 10:30 ويُعاد حساب slack
- **AND** يُشعَر الشريك والعامل المُسنَد بالبداية الأبكر

#### Scenario: The worker is waiting outside for the guest

- **WHEN** يعلن المضيف (host_owner) أن الضيف غادر بينما العامل مسجِّل «الضيف موجود» ولم ينتهِ انتظاره، والنافذة بدأت أصلاً
- **THEN** يُسجَّل الإعلان على المهمة وينتهي الانتظار، ويُشعَر العامل المُسنَد
- **AND** لا تتغير بداية النافذة

#### Scenario: A declaration after work has started is rejected

- **WHEN** يعلن المضيف (host_owner) أن الضيف غادر لمهمة حالتها `in_progress` أو أي حالة بعدها
- **THEN** يُرفض الإعلان وتبقى بداية النافذة كما هي

#### Scenario: A task without a booking cannot take the declaration

- **WHEN** يعلن المضيف (host_owner) أن الضيف غادر لمهمة يدوية غير مرتبطة بحجز
- **THEN** يُرفض الإعلان لأن المضيف حدّد نافذتها بنفسه

## ADDED Requirements

### Requirement: The SLA calendar excludes the Friday break and prayer times from working time

على النظام (SHALL) أن يستثني استراحة الجمعة 11:30–13:30 ونوافذ الصلاة المنشورة لكل تاريخ من وقت العمل في كل نافذة مهمة، وألا تغيّر هذه الاستثناءات بدايةَ النافذة ونهايتَها نفسيهما، وأن يقيسها بتوقيت Asia/Riyadh.

#### Scenario: A turnover window on a Friday

- **WHEN** كان لدوران `2br` مغادرة عند 11:00 وقدوم تالٍ عند 16:00 في الجمعة نفسها، ونافذة العصر 15:15–15:40 منشورة لذلك التاريخ
- **THEN** تبقى النافذة 11:00–16:00 (300 دقيقة خام)
- **AND** يُستثنى 145 دقيقة (استراحة الجمعة 120 دقيقة التي تبتلع نافذة الظهر، و25 دقيقة للعصر) فتبقى 155 دقيقة عمل
- **AND** تكون `slack_minutes` تساوي 55 (تنفيذ متوقع 100 دقيقة)

#### Scenario: The same hours on a Thursday

- **WHEN** كان الدوران نفسه لوحدة `2br` يوم خميس مع نشر الظهر 12:00–12:25 والعصر 15:15–15:40
- **THEN** يُستثنى 50 دقيقة فتبقى 250 دقيقة عمل
- **AND** تكون `slack_minutes` تساوي 150

#### Scenario: A window that starts inside an excluded period

- **WHEN** كان لدوران `2br` يوم جمعة مغادرة عند 12:00 وهي داخل استراحة الجمعة، والقدوم التالي عند 16:00 مع نشر العصر 15:15–15:40
- **THEN** تبقى بداية النافذة 12:00 ولا تُدفَع إلى 13:30
- **AND** يُستثنى 115 دقيقة (90 من استراحة الجمعة بعد 12:00 و25 من العصر) فتبقى 125 دقيقة عمل وتكون `slack_minutes` تساوي 25

### Requirement: Ramadan days use the Ramadan variant of the SLA calendar

على النظام (SHALL) أن يطبّق على كل تاريخ داخل رمضان صيغة رمضان من تقويم SLA، التي تُمدَّد فيها نافذة صلاة المساء لتغطي وقت الإفطار، وأن يحسب slack النافذة من الوقت المتبقي بعد هذه الاستثناءات، لا من الفارق الخام بالساعات أبداً.

#### Scenario: A turnover window across the iftar period in Ramadan

- **WHEN** كان لدوران `2br` مغادرة عند 11:00 وقدوم تالٍ عند 20:00 في يوم داخل رمضان، مع نشر الظهر 12:00–12:25 والعصر 15:15–15:40 والمغرب والإفطار 17:45–18:45 والعشاء 19:15–19:40 لذلك التاريخ
- **THEN** تكون النافذة 11:00–20:00 (540 دقيقة خام)
- **AND** يُستثنى 135 دقيقة فتبقى 405 دقائق عمل
- **AND** تكون `slack_minutes` تساوي 305 (تنفيذ متوقع 100 دقيقة)

#### Scenario: The same hours outside Ramadan

- **WHEN** كان الدوران نفسه لوحدة `2br` في يوم خارج رمضان، حيث نافذة المغرب 17:45–18:10
- **THEN** يُستثنى 100 دقيقة فتبقى 440 دقيقة عمل
- **AND** تكون `slack_minutes` تساوي 340، أي أكثر من يوم رمضان بـ35 دقيقة

#### Scenario: A window that crosses the end of Ramadan

- **WHEN** تبدأ نافذة مهمة في آخر يوم من رمضان وتنتهي في أول يوم بعده
- **THEN** يستعمل جزء النافذة في آخر يوم من رمضان صيغة رمضان ويستعمل جزؤها في اليوم التالي التقويم المعتاد

### Requirement: The SLA calendar covers the planning horizon or says it does not

على النظام (SHALL) أن يُنبّه العمليات حين تنفد التواريخ التي يغطيها تقويم SLA خلال 60 يوماً، وأن يواصل (SHALL) حساب النوافذ في التواريخ غير المغطاة من قالب اليوم المعتاد (استراحة الجمعة ونوافذ الصلاة المعتادة) بدل أن يفشل.

#### Scenario: Coverage is about to run out

- **WHEN** يبعد آخر تاريخ يغطيه تقويم SLA 45 يوماً
- **THEN** تتلقى العمليات (ops) تنبيهاً يسمّي آخر تاريخ مغطّى

#### Scenario: A window falls on an uncovered date

- **WHEN** تقع نافذة مهمة على تاريخ لا يغطيه تقويم SLA
- **THEN** يُحسب slack منها من قالب اليوم المعتاد
- **AND** تستمر مزامنة الحجوزات وإنشاء المهام دون خطأ

### Requirement: An accepted task keeps its window when the calendar changes, and its partner is told

على النظام (SHALL) أن يبقي نافذة المهمة التي حالتها `accepted` كما هي حين يكون تغيّر حجز أو تغيّر وقت مغادرة الوحدة أو قدومها سيحرّكها، وأن يُخبر مدير الشريك (partner_admin) بالنافذة التي كانت ستسري، وألا يغيّر شيئاً في المهام `en_route` وما بعدها.

#### Scenario: A next booking is added after the partner accepted

- **WHEN** كانت مهمة `accepted` وأُكِّد حجز جديد للوحدة بموعد قدوم أبكر
- **THEN** تحتفظ المهمة بنهاية نافذتها الحالية
- **AND** يُخبَر مدير الشريك (partner_admin) والعمليات (ops) بالنافذة التي كانت ستسري

#### Scenario: The host changes the checkout time while a task is accepted

- **WHEN** يغيّر المضيف (host_owner) وقت مغادرة وحدة وإحدى مهامها `accepted`
- **THEN** تحتفظ تلك المهمة بنافذتها
- **AND** يُخبَر مدير الشريك (partner_admin) بالنافذة التي كانت ستسري

#### Scenario: The worker is already on the way

- **WHEN** يتغيّر الحجز أو أوقات الوحدة لمهمة حالتها `en_route` أو `in_progress`
- **THEN** لا تتغير نافذة المهمة ولا slack ولا سعرها

### Requirement: A booking cancellation settles its task according to how far the task had progressed

على النظام (SHALL) أن يلغي المهمة التي أُلغي حجزها إلغاءً عادياً قبل أن يكون العامل في الطريق، وإلغاءً متأخراً بعد أن يصير في الطريق أو يعمل، وأن يتركها كما هي بعد أن يكتمل العمل `completed` أو ما بعده، مسجِّلاً كل نتيجة مع الوقت المتبقي قبل النافذة.

#### Scenario: The booking is cancelled before the worker is en route

- **WHEN** يُلغى حجز بينما مهمته `scheduled` أو `offered` أو `accepted`
- **THEN** تصير المهمة `cancelled` دون وسمها متأخرة
- **AND** يسجّل الإلغاء كم ساعة بقيت قبل بداية النافذة ليسعّره سلّم الإلغاء في `billing-and-vat`

#### Scenario: The booking is cancelled after the worker is en route

- **WHEN** يُلغى حجز بينما مهمته `en_route` أو `in_progress`
- **THEN** تصير المهمة `cancelled` موسومة إلغاءً متأخراً
- **AND** تحتفظ المهمة بسعرها المثبّت كاملاً، ويحتفظ مدير الشريك (partner_admin) بنصيبه كاملاً، ويُحمَّل المضيف وفق سلّم الإلغاء في `billing-and-vat`

#### Scenario: A booking disappears from the feed after the work is done

- **WHEN** يُوسم حجز بأنه ملغى بعد أن صارت مهمته `completed` أو `verified` أو `billed` أو `disputed`
- **THEN** لا تتغير حالة المهمة ولا سعرها ولا فوترتها
- **AND** تستطيع العمليات (ops) أن ترى أن الحجز أُلغي بعد الاكتمال

#### Scenario: A cancelled booking is confirmed again

- **WHEN** يعود حجز أُلغيت مهمته إلى حالة مؤكَّد قبل نافذته
- **THEN** توجد مهمة حيّة جديدة واحدة بالضبط لذلك الحجز

### Requirement: A stay change before the task starts re-decides its kind and base price

على النظام (SHALL) أن يعيد قرار نوع المهمة `scheduled` أو `offered` حين تنقل تواريخُ حجزها الإقامةَ عبر عتبة 7 ليالٍ، وأن يعيد تسعير المبلغ الأساسي وحده بالسعر المنشور للنوع الجديد، تاركاً مبلغي الحقيبة والاستعجال كما ثُبّتا.

#### Scenario: A stay is extended to seven nights

- **WHEN** تُمدَّد إقامة حجز `2br` من 6 إلى 7 ليالٍ وله مهمة `turnover` حالتها `scheduled` أساسها 9,000 هللة (90.00 ر.س)
- **THEN** يصير نوع المهمة `deep` بأساس 12,900 هللة (129.00 ر.س)
- **AND** يزيد مجموع المهمة بـ3,900 هللة (39.00 ر.س) ولا يتغير مبلغا الحقيبة والاستعجال

#### Scenario: A stay is shortened below seven nights

- **WHEN** تُقصَّر إقامة الحجز نفسه من 7 إلى 6 ليالٍ وما زالت مهمته `scheduled`
- **THEN** يصير نوع المهمة `turnover` بأساس 9,000 هللة

#### Scenario: The task is already accepted

- **WHEN** تعبر مدة الإقامة العتبة بينما المهمة `accepted`
- **THEN** تحتفظ المهمة بنوعها وسعرها
- **AND** تُخبَر العمليات (ops) بالنوع الذي كان سيسري

### Requirement: A re-synced booking that changes nothing leaves its task and history untouched

على النظام (SHALL NOT) ألا يعيد كتابة مهمة ولا يضيف مدخلاً إلى سجلها حين يُعاد مزامنة حجز أو يُحدَّث دون أي تغيير في حالته أو تواريخه أو وحدته.

#### Scenario: The feed is read again with the same dates

- **WHEN** تعيد دورة مزامنة قراءة حجز مؤكَّد بالتواريخ نفسها
- **THEN** لا تتغير نافذة المهمة ولا slack ولا نوعها ولا سعرها
- **AND** لا يُضاف إلى سجل المهمة أي مدخل

#### Scenario: Only the sync bookkeeping of a booking changes

- **WHEN** يُحدَّث حجز لمجرد تسجيل أنه شوهد من جديد
- **THEN** لا يُضاف إلى سجل المهمة أي مدخل

### Requirement: A booking is recorded even when its task cannot be priced

على النظام (SHALL) أن يسجّل الحجز المؤكَّد حتى حين لا يغطي أي سعر منشور المهمة التي كانت ستُولَّد له، وأن ينبّه العمليات مسمّياً نوع الوحدة ونوع المهمة اللذين لا سعر لهما، وأن يتيح للعمليات إنشاء المهام الناقصة بعد نشر السعر، مرة واحدة لكل حجز.

#### Scenario: A long stay for a unit type with no deep rate

- **WHEN** يُؤكَّد حجز من 8 ليالٍ لوحدة `studio` ولا يغطي `studio` أي سعر `deep` منشور
- **THEN** يُسجَّل الحجز
- **AND** لا تُنشأ أي مهمة ولا سعر بقيمة 0 هللة
- **AND** تُنبَّه العمليات (ops) بأن `studio` بلا سعر `deep` منشور

#### Scenario: Ops creates the missing tasks after publishing the rate

- **WHEN** يُنشر السعر وتطلب العمليات (ops) إنشاء المهام الناقصة
- **THEN** توجد مهمة `deep` واحدة بالضبط لذلك الحجز بنافذتها والسعر المنشور
- **AND** لا ينشئ الطلب الثاني شيئاً إضافياً

### Requirement: Minutes the worker waits for a guest are not working time

على النظام (SHALL) أن يستثني من وقت عمل المهمة الدقائق التي ينتظرها العامل خارج الوحدة بين تسجيله «الضيف موجود» وانتهاء الانتظار بخروج الضيف، وأن يعيد حساب slack فور انتهاء الانتظار، دون المساس ببداية النافذة ونهايتها، ودون استثناء دقائق استُثنيت أصلاً بتقويم SLA مرتين.

#### Scenario: The guest leaves after a wait

- **WHEN** كانت `slack_minutes` لدوران `2br` تساوي 90، وسجّل العامل «الضيف موجود» عند 13:00، وانتهى الانتظار عند 13:45 بخروج الضيف دون نوافذ مستثناة بينهما
- **THEN** تُستثنى 45 دقيقة انتظار من وقت العمل فتصير `slack_minutes` تساوي 45
- **AND** تبقى بداية النافذة ونهايتها كما هما

#### Scenario: The wait overlaps an excluded prayer window

- **WHEN** ينتظر العامل من 12:05 إلى 12:50 ونافذة الظهر 12:00–12:25 مستثناة أصلاً
- **THEN** تُستثنى 25 دقيقة انتظار فقط (12:25–12:50) لأن الباقي مستثنى بالتقويم
- **AND** لا تُستثنى أي دقيقة مرتين

#### Scenario: The host ends the wait by declaring the guest left

- **WHEN** يعلن المضيف (host_owner) أن الضيف غادر بينما انتظار العامل مفتوح
- **THEN** ينتهي الانتظار عند لحظة الإعلان وتُحسب دقائقه كما لو غادر الضيف

### Requirement: A manual task is adopted by the booking that arrives later

على النظام (SHALL) أن يربط بالحجز الواصل لاحقاً المهمةَ اليدوية الحيّة لوحدته التي تتقاطع نافذتها مع يوم مغادرة ذلك الحجز بتوقيت الرياض، بدل إنشاء مهمة ثانية، وأن يُبقي نافذتها وسعرها كما حدّدهما صاحبها.

#### Scenario: The booking arrives after the host requested a manual clean

- **WHEN** طلب المضيف (host_owner) تنظيفاً يدوياً لوحدته يوم الخميس 12:00–16:00، ثم يصل عبر المزامنة حجز مغادرته يوم الخميس نفسه
- **THEN** تُربط المهمة اليدوية بالحجز ولا تُنشأ مهمة ثانية لمغادرته
- **AND** تبقى نافذتها وسعرها ونوعها `manual` كما كانت

#### Scenario: A manual task on another day is not adopted

- **WHEN** يصل حجز مغادرته يوم الجمعة ولوحدته مهمة يدوية يوم الخميس
- **THEN** لا تُربط المهمة اليدوية بالحجز
- **AND** تُنشأ للحجز مهمته الخاصة

#### Scenario: Only one task serves the booking

- **WHEN** يصل حجز ولوحدته مهمتان يدويتان تتقاطعان مع يوم مغادرته
- **THEN** تُربط به مهمة واحدة فقط ويبقى للحجز مهمة حيّة جذرية واحدة
