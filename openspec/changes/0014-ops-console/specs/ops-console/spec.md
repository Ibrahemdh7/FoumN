## ADDED Requirements

### Requirement: Re-dispatch is refused when the task's state does not allow it and closes every open offer

على النظام (SHALL) أن يقبل إعادة التوزيع من `ops` لمهمة حالتها مجدولة أو معروضة أو مقبولة أو متعثرة فقط، وأن يُغلق كل عرض مفتوح لها في الإجراء نفسه، وألا يُمرّر المهمة المقبولة بحالة التعثر، وأن يطلب إقراراً صريحاً حين تكون نافذتها قد انقضت أو شريحة الشريك الهدف ممتلئة.

#### Scenario: Re-dispatch of a task that is already in progress

- **WHEN** حاول `ops` إعادة توزيع مهمة حالتها `in_progress`
- **THEN** يُرفض الإجراء وتعرض اللوحة الحالة الحالية للمهمة
- **AND** لا يُنشأ أي عرض ولا يُكتب أي سطر في سجل التدقيق

#### Scenario: Open offers are closed by a re-dispatch

- **WHEN** أعاد `ops` توزيع مهمة `offered` لها عرض معلّق لدى شريك
- **THEN** يُغلق ذلك العرض المعلّق في الإجراء نفسه
- **AND** إن حاول الشريك الأول قبوله بعد ذلك يُرفض القبول

#### Scenario: Re-dispatch of an accepted task before the worker is en route

- **WHEN** أعاد `ops` توزيع مهمة `accepted` لم يضغط عاملها «في الطريق»
- **THEN** تُسحب المهمة فوراً من الشريك والعامل وتُعرض على الشريك الآخر بالدلالة نفسها التي يعتمدها الشريك عند إعادة البثّ
- **AND** لا تمرّ المهمة بحالة `escalated` ولا تظهر في طابور التصعيدات بسبب هذا الإجراء

#### Scenario: Re-dispatch of a task whose window has already ended

- **WHEN** أعاد `ops` توزيع مهمة انتهت نافذتها 16:00 بتوقيت الرياض والساعة الآن 16:40
- **THEN** تطلب اللوحة إقراراً صريحاً بأن النافذة انقضت قبل قبول الإجراء
- **AND** يُمنح العرض الجديد مهلة ثابتة 15 دقيقة بدل مهلة مشتقة من هامش صفري

#### Scenario: Offering to a partner whose slice is full

- **WHEN** عرض `ops` مهمة على شريك استُنفدت سعته للشريحة الزمنية للمهمة
- **THEN** تُظهر اللوحة الشريحة ممتلئة وتطلب إقرار تجاوز السعة
- **AND** يسجّل سطر التدقيق أن السعة جرى تجاوزها

#### Scenario: Offering to a deactivated partner

- **WHEN** اختار `ops` شريكاً غير مفعَّل
- **THEN** يُرفض الإجراء برسالة أن الشريك موقوف

#### Scenario: Direct assignment needs an out-of-band confirmation

- **WHEN** أسند `ops` مهمة إلى شريك مباشرة دون انتظار قبوله
- **THEN** تطلب اللوحة من `ops` تأكيد أن الشريك وافق خارج النظام
- **AND** تصير المهمة `accepted` لدى ذلك الشريك ويسجّل سطر التدقيق التأكيد

### Requirement: An action on a task that changed since ops opened it is refused with the current state

على النظام (SHALL) أن يرفض أي إجراء من `ops` على مهمة أو اعتراض تغيّرت حالته منذ فتحه، وأن يعرض الحالة الحالية، دون أن ينفّذ نصف الإجراء.

#### Scenario: Two ops users re-dispatch the same escalated task

- **WHEN** فتح مستخدمان من `ops` المهمة المتعثرة نفسها وأعاد الأول توزيعها
- **THEN** يُرفض إجراء الثاني برسالة تعرض أن المهمة صارت `offered`
- **AND** يوجد عرض واحد فقط لتلك المهمة

#### Scenario: A dispute was already decided by someone else

- **WHEN** أرسل `ops` قراراً على اعتراض حسمه مستخدم آخر من `ops`
- **THEN** يُرفض القرار ويُعرض الناتج المحسوم
- **AND** لا يُنشأ إشعار دائن ثانٍ ولا مهمة `reclean` ثانية

### Requirement: Ops can override a task's price only before it reaches an issued invoice

على النظام (SHALL) أن يسمح لـ`ops` بتعديل السعر الإجمالي الشامل للضريبة لمهمة لم تُدرج في فاتورة مُصدَرة، بسبب مُسجَّل، وأن يُبقي الضريبة داخل السعر ويعيد حساب ما يُبنى عليه نصيب الشريك، وأن يرفض التعديل على فاتورة مُصدَرة موجّهاً إلى الإشعار الدائن.

#### Scenario: Ops lowers the price of a task not yet verified

- **WHEN** غيّر `ops` إجمالي مهمة `completed` من 8,500 هللة إلى 7,000 هللة مع سبب
- **THEN** إجمالي المهمة 7,000 هللة شاملة الضريبة ومجموع مكوّناتها يساوي هذا الإجمالي
- **AND** يُظهر سجل التدقيق 8,500 قبل و7,000 بعد
- **AND** يُعاد حساب الأساس الذي يُصرف على نصيب الشريك بالصيغة الوحيدة المعتمدة للمكوّنات

#### Scenario: Ops changes the price of a task already on a draft invoice

- **WHEN** غيّر `ops` سعر مهمة `verified` يقع سطرها في فاتورة مسوّدة
- **THEN** يُعاد اشتقاق مجاميع المسوّدة من أسطرها
- **AND** تبقى ضريبة القيمة المضافة داخل الإجمالي والمجموع يساوي مجموع البنود

#### Scenario: Ops changes the price of a task on an issued invoice

- **WHEN** حاول `ops` تغيير سعر مهمة أُصدرت فاتورتها
- **THEN** يُرفض التغيير برسالة أن التصحيح يكون بإشعار دائن
- **AND** يبقى مبلغ الفاتورة المُصدَرة كما هو

#### Scenario: Price entered in riyals is converted exactly

- **WHEN** أدخل `ops` 70.50 ريالاً إجمالياً جديداً
- **THEN** الإجمالي المخزَّن 7,050 هللة
- **AND** يُرفض إدخال ينتج كسر هللة

#### Scenario: A price above the sanity ceiling

- **WHEN** أدخل `ops` إجمالياً جديداً يتجاوز 1,000 ريال (100,000 هللة)
- **THEN** يُرفض التغيير باعتباره خطأ وحدة محتملاً

#### Scenario: A price below the task's other components

- **WHEN** أدخل `ops` إجمالياً أقل من مجموع مكوّنات المهمة غير الأساس (الحقيبة والاستعجال والموسم والملاءات والانتظار)
- **THEN** يُرفض التغيير برسالة تسمّي الحد الأدنى المسموح

### Requirement: Ops cancels a task manually with a recorded cause and the published cancellation ladder applied to the host

على النظام (SHALL) أن يسمح لـ`ops` بإلغاء مهمة غير منتهية بسبب ونوع سبب (طلب المضيف، عدم حضور الشريك، خطأ تشغيلي)، وأن يطبّق سلّم الإلغاء المنشور نفسه الذي تقرّره قدرة `billing-and-vat` دون سلّم ثانٍ، وألا يُحمّل المضيف رسماً حين يكون السبب عدم حضور الشريك أو خطأً تشغيلياً.

#### Scenario: Host asks to cancel more than 24 hours before the window

- **WHEN** ألغى `ops` بطلب المضيف مهمة تبدأ نافذتها بعد أكثر من 24 ساعة
- **THEN** تصير المهمة `cancelled` دون رسم على المضيف
- **AND** تسجّل الشريحة «مجاني»

#### Scenario: Host asks to cancel inside 24 hours but more than 2 hours before

- **WHEN** ألغى `ops` بطلب المضيف مهمة تبدأ نافذتها بعد 10 ساعات
- **THEN** تسجّل الشريحة «جزئي» ويُحتسب الرسم الجزئي المنشور في السلّم (2,500 هللة في السلّم الحالي)
- **AND** عرضت اللوحة الرسم لـ`ops` قبل تأكيد الإجراء بالحساب نفسه الذي يطبّقه الخادم

#### Scenario: Cancellation within 2 hours or after the worker is en route

- **WHEN** ألغى `ops` بطلب المضيف مهمة حالتها `en_route`
- **THEN** تسجّل الشريحة «كامل» وتُحاسَب المهمة بسعرها الكامل
- **AND** تُحتسب حصة الشريك بالنسبة الموحَّدة لرسوم الإلغاء المتأخر

#### Scenario: Cancellation because the partner did not show up

- **WHEN** ألغى `ops` مهمة `escalated` بسبب «عدم حضور الشريك»
- **THEN** لا يُحمَّل المضيف أي رسم إلغاء
- **AND** يسجّل سطر التدقيق السبب وأن ضمان عدم الحضور مطبَّق

#### Scenario: Cancelling a task that already finished

- **WHEN** حاول `ops` إلغاء مهمة `completed` أو `verified` أو `billed` أو `cancelled` مسبقاً
- **THEN** يُرفض الإلغاء مع عرض حالة المهمة الحالية

### Requirement: Ops waives permanently missing photos with a recorded reason

على النظام (SHALL) أن يسمح لـ`ops` بإعفاء مهمة `completed` عالقة في `pending_upload` من الصور التي تعذّر رفعها نهائياً، بسبب مُسجَّل يبيّن الدليل البديل، وأن يُعيد المهمة إلى المسار العادي دون أن يعتمدها أو يفوترها بنفسه.

#### Scenario: Ops waives photos that can never arrive

- **WHEN** أعفى `ops` مهمة `completed` فُقد جهاز عاملها وعدد صورها الناقصة 3، مع سبب يذكر الدليل البديل
- **THEN** تزول عنها علامة `pending_upload` وتخرج من لوحة SLA
- **AND** يسجّل سطر التدقيق السبب وعدد الصور الناقصة وتبقى المهمة `completed` دون اعتماد أو فوترة فورية

#### Scenario: Waiving a task that is not waiting for photos

- **WHEN** حاول `ops` إعفاء مهمة ليست `pending_upload`
- **THEN** يُرفض الإجراء مع عرض حالتها الحالية

#### Scenario: Waiving without a reason

- **WHEN** حاول `ops` الإعفاء دون سبب
- **THEN** يُرفض الإجراء وتبقى علامة الرفع كما هي

### Requirement: Ops manages partners and each partner's capacity per time slice

على النظام (SHALL) أن يسمح لـ`ops` بإنشاء شريك وتعديل بياناته وتفعيله وإيقافه، وبتحديد سعته لكل شريحة زمنية في كل تاريخ، بسبب مُسجَّل، وأن يبدأ الشريك الجديد غير مفعَّل، وأن يبقى كل شريك قائم قبل هذا التغيير مفعَّلاً.

#### Scenario: Ops creates a network partner

- **WHEN** أدخل `ops` اسم الشريك ورقم سجله التجاري وأحياءه وهاتفه وحفظ
- **THEN** يوجد الشريك غير مفعَّل ولا يتلقى عروضاً
- **AND** يسجّل سجل التدقيق الإنشاء وسببه

#### Scenario: Existing partners stay active

- **WHEN** يُطبَّق هذا التغيير على نسخة فيها شريكان يعملان
- **THEN** يبقى الشريكان مفعَّلين ويستمران في تلقي العروض دون تدخل

#### Scenario: Ops activates a partner

- **WHEN** فعّل `ops` شريك شبكة له رقم سجل تجاري
- **THEN** يبدأ الشريك بتلقي العروض بحسب التوزيع
- **AND** لا يستطيع الشريك تفعيل نفسه ولا إيقافها

#### Scenario: Ops activates a network partner without a commercial registration number

- **WHEN** حاول `ops` تفعيل شريك شبكة بلا رقم سجل تجاري
- **THEN** يُرفض التفعيل برسالة تسمّي الرقم الناقص

#### Scenario: Ops deactivates a partner with tasks in flight

- **WHEN** أوقف `ops` شريكاً لديه 3 مهام مقبولة
- **THEN** تعرض اللوحة تلك المهام الثلاث أولاً وتطلب تأكيداً
- **AND** بعد التأكيد تبقى المهام الثلاث مع الشريك ولا يُرسل إليه عرض جديد

#### Scenario: Ops sets a slice's capacity

- **WHEN** ضبط `ops` سعة شريك للشريحة 12:00–16:00 في تاريخ معيّن على 4
- **THEN** يعتمد التوزيع الرقم 4 لتلك الشريحة وذلك التاريخ من حينها
- **AND** لا تتغير الشرائح والتواريخ الأخرى

#### Scenario: Capacity lowered below what is already booked

- **WHEN** ضبط `ops` سعة شريحة على 2 بينما حُجزت فيها 3 مهام
- **THEN** يُرفض التغيير مع عرض العدد المحجوز

### Requirement: A partner's reliability score changes only through an ops action with a reason

على النظام (SHALL) ألا تتغير درجة موثوقية الشريك إلا بإجراء من `ops` بسبب مُسجَّل، ضمن النطاق 0 إلى 100، وألا يستطيع الشريك أو أي دور آخر تعديلها.

#### Scenario: Ops records a negative point after a no-show

- **WHEN** خفّض `ops` درجة شريك من 96.50 إلى 94.50 بسبب «عدم حضور»
- **THEN** تصير الدرجة 94.50
- **AND** يُظهر سطر التدقيق 96.50 قبل و94.50 بعد

#### Scenario: A score outside the range

- **WHEN** أدخل `ops` درجة 101 أو -1
- **THEN** يُرفض التغيير

#### Scenario: A partner tries to raise its own score

- **WHEN** حاول `partner_admin` تعديل درجة شريكه
- **THEN** يُرفض المحاولة وتبقى الدرجة كما هي

### Requirement: Affected parties are told that an override happened, without the internal reason

على النظام (SHALL) أن يُشعر الشريك المعني والمضيف المعني بأي تجاوز يدوي يمسّ مهمتهم، بالواقعة وحدها دون السبب الداخلي، إلا قرار الاعتراض فيُرسل سببه إلى الشريك، وألا يُسقط إشعاراً لم يُعتمد قالبه بل يُظهر تعذّر تسليمه للعمليات.

#### Scenario: Ops cancels a task

- **WHEN** ألغى `ops` مهمة لها شريك مُسنَد
- **THEN** يُشعَر الشريك ومؤسسة المضيف كلٌّ بأن المهمة أُلغيت
- **AND** لا يحتوي الإشعار السبب الذي كتبه `ops`

#### Scenario: Ops resolves a dispute

- **WHEN** حسم `ops` اعتراضاً بقرار وسبب
- **THEN** يُشعَر الشريك بالقرار والسبب
- **AND** يُشعَر المضيف بالقرار وبأي مبلغ مخصوم دون السبب الداخلي

#### Scenario: The notification template is not yet approved

- **WHEN** استحق إشعار تجاوز ولم يُعتمد قالبه لدى مزوّد المراسلة
- **THEN** يبقى الإشعار معلّقاً في الصندوق الصادر ولا يُفقد
- **AND** يظهر لـ`ops` كإشعار خارجي غير مُسلَّم ليتصل بالطرف مباشرة كما يوجّه دليل التشغيل

### Requirement: Ops is alerted when a dispute approaches or passes its deadline and when an upload is stuck

على النظام (SHALL) أن يُنبّه `ops` مرة واحدة لكل عتبة عند فتح اعتراض، وعند بلوغه 20 ساعة، وعند تجاوزه 24 ساعة، وعند بقاء رفع صور أكثر من ساعتين، دون تكرار الإنذار نفسه.

#### Scenario: A host opens a dispute

- **WHEN** فتح مضيف اعتراضاً على مهمة مكتملة
- **THEN** يتلقى `ops` تنبيهاً داخل التطبيق يسمّي الوحدة وموعد الحسم
- **AND** يظهر الاعتراض في قائمة الاعتراضات فوراً

#### Scenario: A dispute reaches 20 hours without a decision

- **WHEN** مضت 20 ساعة على اعتراض لم يُحسم
- **THEN** يتلقى `ops` تنبيهاً واحداً أن 4 ساعات باقية
- **AND** لا يُرسل تنبيه ثانٍ لتلك العتبة لاحقاً

#### Scenario: A dispute passes 24 hours

- **WHEN** مضى على اعتراض أكثر من 24 ساعة ولم يُحسم
- **THEN** يتلقى `ops` تنبيه تجاوز واحداً
- **AND** لا يُحسم الاعتراض آلياً وتبقى فوترة المهمة محجوبة

#### Scenario: Photos remain unuploaded for more than 2 hours

- **WHEN** بقيت مهمة `completed` بعلامة `pending_upload` أكثر من ساعتين
- **THEN** يتلقى `ops` تنبيهاً واحداً وتُصنَّف المهمة عالقة في لوحة SLA

#### Scenario: The alert run finds nothing

- **WHEN** يعمل الفحص المجدول فلا يجد اعتراضاً ولا رفعاً عند أي عتبة
- **THEN** يُبلّغ بالنجاح بصفر عناصر
- **AND** لا يُبلّغ بالنجاح إن تعذّر تشغيله أصلاً

### Requirement: The SLA board shows the health of the dispatch engine that feeds it

على النظام (SHALL) أن يُظهر لـ`ops` على لوحة SLA صحة محرك التوزيع (عروض متأخرة، مهام مجدولة عالقة، آخر دورة)، وأن يعلن بوضوح إن توقفت دورته، حتى لا تُقرأ لوحة هادئة على أنها أمان.

#### Scenario: The dispatch engine has stopped

- **WHEN** تجاوز زمن آخر دورة توزيع حدّ التقادم أو سُجّلت أخطاء في الساعة الأخيرة
- **THEN** تعرض اللوحة تنبيهاً أن محرك التوزيع متوقف أو متعثر مع وقت آخر دورة
- **AND** لا تعرض عبارة «كل المهام آمنة»

#### Scenario: The dispatch engine is healthy

- **WHEN** تعمل الدورة بانتظام
- **THEN** تعرض اللوحة وقت آخر دورة دون تنبيه

### Requirement: Only ops can open the console or perform an override, and it shows live data only

على النظام (SHALL) أن يحصر الكونسول وكل تجاوز في دور `ops`، وأن يعرض بيانات حيّة من النظام لكل المضيفين والشركاء، وألا يعرض بيانات تجريبية، وألا يعرض كود دخول خاماً ولا أي بيان لضيف.

#### Scenario: A host tries to open the console

- **WHEN** فتح `host_owner` أو `partner_admin` أو `worker` عنواناً من عناوين الكونسول
- **THEN** يُحوَّل إلى صفحته الرئيسية
- **AND** لا تُعاد إليه أي بيانات عمليات

#### Scenario: A non-ops caller invokes an override directly

- **WHEN** استدعى مستخدم مسجَّل غير `ops` أي عملية تجاوز مباشرة على طبقة البيانات
- **THEN** يُرفض الاستدعاء ولا يتغير شيء

#### Scenario: Ops sees every host and partner

- **WHEN** فتح `ops` لوحة SLA وهناك مهام لمؤسستي مضيف وشريكين مختلفين
- **THEN** تظهر مهام المضيفين والشريكين كلهم

#### Scenario: Kits screen before its own change lands

- **WHEN** فتح `ops` شاشة الحقائب قبل تسليم التغيير الخاص بها
- **THEN** تذكر الشاشة بوضوح أنها غير متاحة بعد
- **AND** لا تعرض أرقاماً مختلقة

#### Scenario: Door codes and guest data are never rendered

- **WHEN** فتح `ops` أي شاشة في الكونسول أو لوحة تفاصيل مهمة
- **THEN** لا يظهر كود دخول خام ولا اسم ضيف ولا هاتفه ولا بريده
- **AND** تُظهر لوحة التفاصيل أن كشفاً للكود وقع ومن أجراه ومتى دون الكود

### Requirement: The console is dense on a desktop and fully usable on a phone with the same actions

على النظام (SHALL) أن يعرض الكونسول جداول كثيفة بشريط تنقل جانبي على الشاشات الواسعة، وأن يعرض الصفوف نفسها بطاقات مكدّسة بالإجراءات نفسها على الجوال بأهداف لمس لا تقل عن 48 بكسل، باتجاه من اليمين لليسار وفي الوضعين الفاتح والداكن، وبلا تمرير أفقي للصفحة.

#### Scenario: Desktop width

- **WHEN** فتح `ops` لوحة SLA على شاشة بعرض 1280 بكسل
- **THEN** تظهر المهام صفوف جدول كثيفة وإجراء الصف عند نهاية الصف
- **AND** التنقل شريط جانبي على اليمين في العربية

#### Scenario: Phone width

- **WHEN** فتح `ops` شاشة التصعيدات على شاشة بعرض 360 بكسل
- **THEN** تظهر كل مهمة بطاقة مكدّسة بإجراءات إعادة التوزيع نفسها وأهداف لمس لا تقل عن 48 بكسل
- **AND** لا تتمرر الصفحة أفقياً

#### Scenario: Keyboard use

- **WHEN** تنقّل `ops` في الجدول بلوحة المفاتيح
- **THEN** يكون التركيز ظاهراً دائماً ويتحرك بترتيب القراءة
- **AND** تُعلَن نتيجة كل إجراء لتقنيات المساعدة

#### Scenario: Dark mode

- **WHEN** يفضّل الجهاز المظهر الداكن
- **THEN** تحتفظ كل شارة حالة أو خطر بنصها وتحقق التباين المطلوب

#### Scenario: Risk and recovery colours

- **WHEN** تظهر مهمة متنبَّأ تأخرها وإجراء إعادة توزيعها
- **THEN** شارة التنبؤ بنغمة «تحتاج انتباهاً» والمتعثر فعلاً بنغمة الفشل
- **AND** إجراء التعافي زر أساسي واللون المخصص للحقيبة لا يظهر في أي شاشة من الكونسول عدا شاشة الحقائب

## MODIFIED Requirements

### Requirement: The SLA board surfaces predicted misses before they happen, across all four "not yet safe" states

على النظام (SHALL) أن يعرض لـ`ops` لوحة حيّة لمهام غير آمنة بعد في أربع حالات — بلا قبول، مقبولة بلا «في الطريق»، لم تبدأ داخل نافذتها، أو `pending_upload` — مرتّبة بالهامش المتنبَّأ نفسه الذي تحسبه قدرة `dispatch` (دون حساب ثانٍ)، بحيث تظهر المهمة المتوقَّع فواتها قبل أن تفوت فعلاً، وتتجدد دورياً دون إعادة تحميل.

#### Scenario: A task is unaccepted with the window approaching

- **WHEN** لا يوجد قبول لمهمة وهامشها المتنبَّأ أقل من 3 ساعات
- **THEN** تظهر على لوحة SLA بمهلة كافية ليتدخل `ops` قبل بدء النافذة
- **AND** تسمّي اللوحة الشريك صاحب العرض المعلّق وموعد انتهاء عرضه

#### Scenario: A task is predicted to miss its window

- **WHEN** يصير الحساب التنبؤي (`now + travel + duration > window_end`، «في الطريق» لم يُضغط) سالباً لمهمة
- **THEN** تظهر على لوحة SLA مرتّبة قبل المهام التي لم تصل إلى الخطر بعد
- **AND** الأكثر سلبية في هامشه أولاً بين المتوقع تأخرها

#### Scenario: A task is accepted but the worker has not pressed "en route"

- **WHEN** لم يضغط عامل مهمة مقبولة «في الطريق» وهامشها أقل من 3 ساعات
- **THEN** تظهر تحت حالة «بلا في الطريق» باسمي العامل والشريك
- **AND** يستطيع `ops` فتح بيانات تواصل الشريك من لوحة المهمة

#### Scenario: A task has not started inside its window

- **WHEN** بدأت نافذة مهمة ولم يُسجَّل بدؤها
- **THEN** تظهر تحت حالة «لم تبدأ» مع عدد الدقائق التي مضت على النافذة

#### Scenario: Photos are still waiting to upload

- **WHEN** كانت مهمة `completed` بعلامة `pending_upload` منذ 45 دقيقة
- **THEN** تظهر على اللوحة بعد المهام المهددة
- **AND** إذا تجاوزت ساعتين صُنّفت عالقة وتقدّمت على المهام قيد المراقبة فقط

#### Scenario: An escalated task is pinned

- **WHEN** تكون مهمة `escalated`
- **THEN** تظهر في أعلى اللوحة مع سبب تصعيدها
- **AND** يعرض صفها إجراء إعادة التوزيع نفسه الموجود في طابور التصعيدات

#### Scenario: A task becomes safe

- **WHEN** ضغط عامل «في الطريق» قبل النافذة بـ30 دقيقة وبقي التنبؤ إيجابياً بأكثر من 3 ساعات
- **THEN** لا تظهر المهمة بعد ذلك بين المهام المهددة
- **AND** لا يُرفع أي تصعيد

#### Scenario: The board refreshes itself

- **WHEN** تتغير حالة مهمة بينما لوحة `ops` مفتوحة
- **THEN** تعكس اللوحة التغيير خلال 30 ثانية دون إعادة تحميل يدوية
- **AND** إن فشل تحديثان متتاليان أعلنت اللوحة أنها غير محدّثة وعرضت وقت آخر تحديث ناجح

#### Scenario: Nothing is at risk

- **WHEN** تكون كل المهام آمنة ومحرك التوزيع سليم
- **THEN** تذكر اللوحة أن مغادرات اليوم مغطاة وتعرض عدد المهام المتتبَّعة

### Requirement: A task that exhausts primary and backup dispatch lands in an escalation queue that supports one-action re-dispatch

على النظام (SHALL) أن ينقل مهمة استنفد أساسيّها واحتياطيّها إلى طابور تصعيد مرتّب بالأطول انتظاراً، وأن يتيح لـ`ops` إعادة عرضها بإجراء واحد — بثّ للأساسي والاحتياطي، أو عرض على شريك محدد، أو تعيين مباشر — مع سبب مُسجَّل.

#### Scenario: A task escalates from dispatch

- **WHEN** تصير حالة مهمة `escalated` (بحسب قدرة `dispatch`)
- **THEN** تظهر في طابور تصعيدات `ops` فوراً
- **AND** يستطيع `ops` إعادة عرضها على شريك محدد أو إعادة بثّها بإجراء واحد من الطابور دون الانتقال إلى شاشة أخرى

#### Scenario: Ops rebroadcasts with one action

- **WHEN** اختار `ops` «إعادة بثّ» وسبباً قياسياً مثل «لم يستجب الشريكان»
- **THEN** تُعرض المهمة على الشريك الأساسي والاحتياطي للوحدة في الوقت نفسه
- **AND** يفوز أول شريك يقبل ويُغلق العرض الآخر

#### Scenario: Ops offers to a specific eligible partner

- **WHEN** اختار `ops` شريكاً مفعَّلاً يغطي حي الوحدة
- **THEN** عرض الطابور قبل الاختيار درجة موثوقية كل مرشح وسعته الحرة لشريحة المهمة
- **AND** تُعرض المهمة على ذلك الشريك وحده

#### Scenario: The queue entry explains how it got there

- **WHEN** فتح `ops` مهمة متعثرة
- **THEN** تعرض اللوحة سبب التصعيد ومدة انتظارها والشركاء الذين رفضوا أو انتهت مهلة عروضهم

#### Scenario: Ops resolves the last open escalation

- **WHEN** لا توجد أي مهمة متعثرة
- **THEN** يذكر الطابور أنه لا تصعيدات مفتوحة ويعرض عدد ما حُلّ اليوم

### Requirement: A dispute is resolved within the stated 24-hour window, with one of three outcomes, and billing resumes automatically

على النظام (SHALL) أن يتيح لـ`ops` حسم اعتراض خلال 24 ساعة من فتحه بقرار من ثلاثة — اعتماد كما فُوتر، أو خصم جزئي بإشعار دائن، أو مهمة `reclean` على حساب الشريك المخطئ — بسبب مُسجَّل، وأن تستأنف الفوترة تلقائياً دون خطوة «فك حجب»، وأن يعلّم المتأخر دون أن يحسمه آلياً.

#### Scenario: Ops approves the task as billed

- **WHEN** راجع `ops` صور الاعتراض ورأى العمل مقبولاً
- **THEN** يُحسم الاعتراض بالاعتماد وتمضي الفوترة (المحجوزة منذ فتحه) بشكل طبيعي
- **AND** تُفوتر المهمة في الفاتورة التالية دون أي خطوة يدوية منفصلة

#### Scenario: Ops approves a partial deduction

- **WHEN** حسم `ops` مهمة مفوترة بـ8,500 هللة بخصم جزئي 2,000 هللة
- **THEN** يصدر إشعار دائن بـ2,000 هللة يشير إلى الفاتورة الأصلية بحسب `billing-and-vat` وتزول علامة الاعتراض عن المهمة
- **AND** يبقى مبلغ الفاتورة الأصلية المخزَّن كما هو وصافي المضيف لهذه المهمة 6,500 هللة
- **AND** مجموع الفاتورة يساوي مجموع بنودها وتسوياتها

#### Scenario: A deduction larger than the billed amount

- **WHEN** أدخل `ops` خصماً أكبر من المبلغ المفوتر للمهمة
- **THEN** يُرفض القرار مع عرض المبلغ المفوتر
- **AND** يبقى الاعتراض مفتوحاً

#### Scenario: A deduction on a task not yet on any invoice

- **WHEN** لا يوجد سطر فاتورة لمهمة الاعتراض بعد
- **THEN** تعطّل اللوحة خيار الخصم الجزئي وتشرح السبب
- **AND** يبقى الاعتماد وإعادة التنظيف متاحين

#### Scenario: Ops orders a re-clean

- **WHEN** حسم `ops` اعتراضاً بطلب إعادة تنظيف
- **THEN** تُنشأ مهمة `reclean` ابنة للمهمة المعترَض عليها، على حساب الشريك المخطئ لا المضيف، وتزول علامة الاعتراض عن الأصل
- **AND** تُفرج المهمة الأصلية إلى الفوترة دون أن يدفع المضيف مقابل إعادة التنظيف

#### Scenario: Ops needs another partner to perform the re-clean

- **WHEN** لا يستطيع الشريك المخطئ تنفيذ إعادة التنظيف فيعيد `ops` توزيعها على شريك آخر
- **THEN** تبقى الكلفة منسوبة إلى الشريك المخطئ
- **AND** يُظهر سجل التدقيق إعادة التوزيع والنسبة غير المتغيرة

#### Scenario: The deadline approaches

- **WHEN** مضى على اعتراض أكثر من 20 ساعة
- **THEN** يُعلَّم في قائمة الاعتراضات «يقترب الموعد» ويتقدم على الاعتراضات الأوسع وقتاً

#### Scenario: A decision after the deadline

- **WHEN** حسم `ops` اعتراضاً بعد 27 ساعة من فتحه
- **THEN** يُقبل القرار ويُسجَّل متأخراً بـ3 ساعات
- **AND** تستأنف الفوترة كما بعد أي قرار آخر

#### Scenario: Evidence is shown before opinion

- **WHEN** فتح `ops` اعتراضاً
- **THEN** تظهر صور قبل وبعد أولاً، ثم نتائج قائمة التحقق، ثم الملاءات والحقيبة، ثم الملاحظات، ثم سبب المضيف
- **AND** تظهر صورة المضيف، إن وُجدت، بجانب سببه

#### Scenario: A dispute is decided twice

- **WHEN** يُرسل قرار لاعتراض لم يعد معترَضاً عليه
- **THEN** يُرفض ويُعرض الناتج القائم

### Requirement: A pending block requiring host confirmation is visible and actionable from the ops console

على النظام (SHALL) أن يعرض لـ`ops` كل حجب تقويم ما زال بانتظار تأكيد المضيف أكثر من 24 ساعة، وأن يتيح لـ`ops` تأكيده كإقامة أو إبقاءه حجباً فقط، بسبب مُسجَّل، وأن يُبلغ المضيف بالنتيجة.

#### Scenario: A block has been pending confirmation for an extended period

- **WHEN** لا يؤكد مضيف حدث `block_pending` أكثر من 24 ساعة
- **THEN** يظهر في عرض الحجوبات المعلّقة في كونسول `ops` للمتابعة
- **AND** يعرض العرض مدة الانتظار والتواريخ بتوقيت الرياض

#### Scenario: A fresh block is not listed

- **WHEN** مضت 3 ساعات على حجب معلّق
- **THEN** لا يظهر في عرض الحجوبات المعلّقة

#### Scenario: Ops confirms a block as a real stay after calling the host

- **WHEN** أكّد `ops` حجباً معلّقاً كإقامة بسبب «المضيف أكّد هاتفياً»
- **THEN** يُؤكَّد الحجز وتُولَّد له مهمة دوران كأي حجز مؤكَّد
- **AND** يُشعَر المضيف بتأكيد الحجب

#### Scenario: Ops keeps a block as a block only

- **WHEN** قرّر `ops` بسبب مُسجَّل إبقاء حجب معلّق حجباً فقط
- **THEN** لا تُولَّد مهمة ويخرج الحجب من القائمة بحالة «حجب مؤكَّد» لا «ملغى»
- **AND** يسجّل سجل التدقيق من قرّر ولماذا

#### Scenario: A decision without a reason

- **WHEN** أكّد `ops` الحجب أو أبقاه حجباً دون سبب
- **THEN** يُرفض الإجراء

### Requirement: Every manual override requires a reason and is written to the audit log

على النظام (SHALL) أن يشترط سبباً لا يقل عن ثلاثة أحرف لأي تجاوز يدوي من `ops` على أي سجل (حالة مهمة أو سعر أو إسناد أو شريك أو سعة أو حجب أو إعفاء صور أو قرار اعتراض)، وأن يكتب سطر تدقيق بالفاعل والجدول والصف والقيم قبل وبعد في الإجراء نفسه، بحيث لا يوجد تجاوز بلا أثر ولا أثر بلا تجاوز.

#### Scenario: Ops manually reassigns a stuck task

- **WHEN** أعاد `ops` إسناد مهمة إلى شريك مختلف خارج مسار التوزيع المعتاد
- **THEN** يتطلب الإجراء سبباً قبل قبوله
- **AND** يُكتب سطر تدقيق بالفاعل والجدول والصف والحالة قبل وبعد

#### Scenario: Override attempted without a reason

- **WHEN** حاول `ops` تجاوزاً يدوياً دون سبب
- **THEN** يُرفض الإجراء
- **AND** يبقى السجل كما هو ولا يُكتب سطر تدقيق

#### Scenario: A reason made only of spaces or too short

- **WHEN** قدّم `ops` سبباً فارغاً بعد إزالة المسافات أو أقصر من ثلاثة أحرف
- **THEN** يُرفض الإجراء باعتباره بلا سبب

#### Scenario: The audit entry cannot be written

- **WHEN** يفشل كتابة سطر التدقيق لتجاوز ما
- **THEN** لا يسري التجاوز نفسه
- **AND** يرى `ops` خطأً لا رسالة نجاح

#### Scenario: An entry shows only what changed

- **WHEN** غيّر `ops` درجة شريك واحد
- **THEN** يحمل قبل وبعد في سطر التدقيق الدرجة والمعرّفات لا السجل كله
- **AND** لا يحملان كود دخول ولا بيان ضيف

#### Scenario: Ops uses the console for every kind of override

- **WHEN** ينفّذ `ops` أياً من: إعادة توزيع، تغيير سعر، إلغاء، قرار اعتراض، قرار حجب، إعفاء صور، تغيير شريك، تغيير سعة، تغيير درجة
- **THEN** ينتج كل واحد منها سطر تدقيق واحداً بالضبط يحمل اسم إجرائه

#### Scenario: A narrow system event is recorded without a reason from ops

- **WHEN** يرفض النظام رفع صورة أو كشف كود دخول ويسجّل التطبيق الحدث
- **THEN** يُكتب سطر تدقيق بنوع الحدث المسموح فقط وبفاعل مأخوذ من الجلسة لا من المدخلات
- **AND** يُرفض أي نوع حدث خارج القائمة المسموحة أو أي جدول خارجها

### Requirement: The audit log is append-only and queryable by table, row, and actor

على النظام (SHALL) أن يُبقي سجل التدقيق إلحاقياً لا يُعدَّل ولا يُحذف ولا يُفرَّغ من أي دور، وألا يسمح بإدراج مباشر من الكونسول، وأن يتيح لـ`ops` وحده الاستعلام عنه بالجدول أو الصف أو الفاعل أو الإجراء أو المدى الزمني، مع بقاء مسارات الكتابة المشروعة القائمة تعمل.

#### Scenario: Ops investigates a task's history

- **WHEN** يصفّي `ops` سجل التدقيق على صف مهمة بعينها
- **THEN** يُسرد كل تغيير يدوي أُجري على ذلك الصف بالترتيب، مع فاعله وسببه
- **AND** الأحدث أولاً

#### Scenario: Ops filters by actor and date

- **WHEN** يصفّي `ops` السجل بمستخدم واحد من `ops` وبمدى زمني ينتهي في يوم بتوقيت الرياض
- **THEN** تُسرد مدخلات ذلك المستخدم داخل المدى فقط
- **AND** تُدرج مدخلة كُتبت 23:30 بتوقيت الرياض في اليوم الأخير

#### Scenario: Ops filters by table

- **WHEN** يصفّي `ops` السجل على سجلات الشركاء
- **THEN** تُسرد المدخلات المتعلقة بسجلات الشركاء فقط

#### Scenario: Ops tries to edit or delete an entry

- **WHEN** يحاول مستخدم من `ops` تعديل مدخلة تدقيق قائمة أو حذفها أو إفراغ السجل
- **THEN** يُرفض المحاولة وتبقى المدخلة كما هي

#### Scenario: Ops tries to write an entry by hand

- **WHEN** يحاول مستخدم من `ops` إدراج مدخلة تدقيق مباشرة
- **THEN** تُرفض المحاولة لأن المدخلات لا تُكتب إلا من عمليات التجاوز نفسها

#### Scenario: Legitimate writers still work after the restriction

- **WHEN** يكشف عامل مُسنَد كود الدخول ضمن شروطه أو يُنفّذ تجاوز من `ops`
- **THEN** تُكتب مدخلة التدقيق المقابلة كما كانت تُكتب
- **AND** يظل `ops` يقرأ المدخلات الأقدم

#### Scenario: Other roles cannot read the log

- **WHEN** يحاول مضيف أو شريك أو عامل قراءة سجل التدقيق
- **THEN** لا تُعاد أي مدخلات

#### Scenario: A long log is paged stably

- **WHEN** يتصفح `ops` آلاف المدخلات بينما تصل مدخلات جديدة
- **THEN** لا تظهر مدخلة مرتين ولا تُتخطى بين الصفحات
