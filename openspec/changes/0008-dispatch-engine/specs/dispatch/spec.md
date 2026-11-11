## ADDED Requirements

### Requirement: A private primary partner is assigned the task without an offer

يجب (SHALL) أن يُسنِد النظام المهمة مباشرةً إلى الشريك الأساسي للوحدة، دون إنشاء عرض ودون
مهلة قبول، متى كان ذلك الشريك من النوع `private` ومملوكاً لمؤسسة مضيف الوحدة نفسها، وأن
يعيّن عاملَه الوحيد النشط على المهمة في الخطوة نفسها ويُبلغه بالتعيين. الشريك الخاص فرد
بدور `worker` فقط، فلا `partner_admin` له.

#### Scenario: Private partner of the same host

- **WHEN** أُنشئت مهمة لوحدة شريكها الأساسي `private` تابع لمؤسسة مضيفها وله عامل نشط واحد،
  الساعة 10:00 بتوقيت الرياض يوم 2026-11-04، ونافذتها 2026-11-05 من 12:00 إلى 16:00 وslack
  ‏180 دقيقة
- **THEN** تصير حالة المهمة `accepted` وشريكها هو الشريك الخاص وعاملها هو عامله الوحيد خلال
  دقيقتين من الإنشاء
- **AND** لا يُنشأ أي عرض لا للشريك الخاص ولا للاحتياطي
- **AND** يُبلَّغ ذلك العامل بالتعيين

#### Scenario: Private partner that belongs to a different host

- **WHEN** كان الشريك الأساسي `private` لكن مؤسسته تختلف عن مؤسسة مضيف الوحدة
- **THEN** لا يُسنَد إليه شيء، وتصير المهمة `escalated` بسبب «شريك لا يطابق المضيف»
- **AND** يُبلَّغ `ops` فوراً

#### Scenario: Private partner with no active worker

- **WHEN** كان الشريك الخاص بلا أي عامل نشط عند بدء التوزيع
- **THEN** لا يُسنَد إليه شيء، وتصير المهمة `escalated` بسبب «لا عامل نشط للشريك الخاص»
- **AND** يُبلَّغ `ops` فوراً

#### Scenario: A private partner as backup is an ordinary offer

- **WHEN** كان الأساسي شريكاً `network` والاحتياطي شريكاً `private` وجاء دور الاحتياطي
- **THEN** يتلقى الاحتياطي عرضاً عادياً بمهلة، ولا يُسنَد إليه تلقائياً

### Requirement: Simultaneous acceptance has exactly one winner

يجب (SHALL) أن يفوز قبولٌ واحد فقط حين يقبل شريكان العرض المبثوث لمهمة واحدة في اللحظة
نفسها، وأن تُسنَد المهمة لصاحبه، وأن يُغلق عرض الآخر في العملية نفسها بسبب «قُبلت من شريك
آخر»، ولا يظهر للخاسر أي إسناد.

#### Scenario: Two partner_admins press accept in the same instant

- **WHEN** يضغط `partner_admin` لكل من الشريكين «قبول» على عرض مبثوث في 11:00:00 بتوقيت
  الرياض، دون فارق قابل للقياس بين الطلبين
- **THEN** ينجح طلب واحد فقط وتكون للمهمة حالة `accepted` وشريك واحد
- **AND** يتلقى صاحب الطلب الآخر رفضاً يذكر أن المهمة قُبلت من شريك آخر
- **AND** تُحجز سعة الشريحة للفائز وحده

#### Scenario: The loser retries

- **WHEN** يعيد الشريك الخاسر ضغط «قبول» في 11:00:30
- **THEN** يُرفض الطلب بسبب السبب نفسه ولا تتغير حالة المهمة ولا عدد أحداثها

### Requirement: An expired, superseded or withdrawn offer cannot be accepted

يجب (SHALL) أن يرفض النظام قبول أي عرض انتهت مهلته أو أُغلق لأن شريكاً آخر قبل أو سُحب
لأن المهمة أُلغيت، حتى لو لم يمرّ الفحص الدوري بعد، وأن يذكر الرفض السبب الدقيق.

#### Scenario: Acceptance a few seconds after the deadline

- **WHEN** كانت مهلة العرض تنتهي 10:30:00 ويضغط `partner_admin` «قبول» في 10:30:05 قبل أن
  يعمل الفحص الدوري
- **THEN** يُرفض القبول بسبب «انتهت المهلة»
- **AND** لا يُسنَد للمهمة شريك ولا عامل

#### Scenario: Acceptance of a broadcast offer that another partner already won

- **WHEN** يضغط `partner_admin` «قبول» على عرض أغلقه فوز شريك آخر قبل ثوانٍ
- **THEN** يُرفض القبول بسبب «قُبلت من شريك آخر»

### Requirement: Offers for a task whose booking was cancelled are withdrawn

يجب (SHALL) أن يسحب النظام فوراً كل عرض معلّق على مهمة أُلغيت، وأن يُبلغ كل شريك كان يحمل
عرضاً معلّقاً بالإلغاء، وألا يعرض المهمة بعدها على شريك لم يصله عرض.

#### Scenario: Cancelled while offered sequentially

- **WHEN** عُرضت المهمة على الشريك الأساسي 10:00 وأُلغي حجزها 10:12 بعد الغياب الثالث عن
  التقويم
- **THEN** يُسحب عرضه فوراً ويصله إشعار الإلغاء
- **AND** لا تُعرض المهمة على الاحتياطي في أي وقت لاحق
- **AND** قبوله في 10:13 يُرفض بسبب «أُلغيت المهمة»

#### Scenario: Cancelled while broadcast

- **WHEN** أُلغيت مهمة مبثوثة لشريكين وعرضاهما معلّقان
- **THEN** يُسحب العرضان معاً ويصل كلاً منهما إشعار الإلغاء

### Requirement: A broadcast that closes unanswered ends in escalation and ops may re-offer

يجب (SHALL) أن تصير المهمة `escalated` خلال دقيقتين من انتهاء مهلة البثّ دون قبول، مع إبلاغ
`ops` بالسبب، وأن يتيح النظام لـ`ops` إعادة العرض على أي شريك بمهلة جديدة تُحسب من slack
المهمة لحظة الإعادة، دون إحياء العروض المنتهية.

#### Scenario: Nobody answers the broadcast

- **WHEN** بُثّت مهمة slack ‏90 دقيقة على الشريكين في 10:00 بمهلة 30 دقيقة ولم يجب أحد
- **THEN** تصير `escalated` بين 10:30 و10:32 بسبب «لا قبول»
- **AND** يُبلَّغ `ops` فوراً

#### Scenario: Ops re-offers to one partner

- **WHEN** يعيد `ops` عرض المهمة المتعثرة في 10:40 على الشريك الاحتياطي
- **THEN** تصير حالتها `offered` بعرض جديد مهلته 30 دقيقة (الأدنى بين 30 وثلث ‏90) وينتهي 11:10
- **AND** يُسجَّل الحدث باسم `ops` الفاعل
- **AND** تبقى العروض السابقة منتهية

### Requirement: A task with no usable slack skips the offer stage

يجب (SHALL) أن تصير المهمة `escalated` فوراً، دون إنشاء عرض، إن كانت مهلة العرض المحسوبة أقل
من دقيقة (أي slack أقل من 3 دقائق) أو كانت نهاية نافذتها قد مضت، وأن يُبلَّغ `ops` بسبب
«لا هامش».

#### Scenario: Slack of zero

- **WHEN** تُنشأ مهمة slack فيها 0 دقيقة
- **THEN** تصير `escalated` بسبب «لا هامش» خلال دقيقتين، ولا يُنشأ عرض
- **AND** يُبلَّغ `ops`

#### Scenario: Window already over when dispatch begins

- **WHEN** يبدأ توزيع مهمة slack فيها 200 دقيقة لكن نافذتها انتهت الساعة 16:00 والوقت الآن 16:20
- **THEN** تصير `escalated` بسبب «لا هامش» ولا يُنشأ عرض

#### Scenario: Slack just above the floor

- **WHEN** تُنشأ مهمة slack فيها 3 دقائق
- **THEN** تُعرض على الشريك الأساسي بمهلة دقيقة واحدة

### Requirement: A time window that spans several slices uses the first slice with free capacity

يجب (SHALL) أن يعدّ النظام الشريك مؤهَّلاً إن توفرت سعة في أي شريحة زمنية تقع فيها لحظة بدء
ممكنة للتنفيذ داخل نافذة المهمة، وأن يحجز عند القبول أبكر شريحة فيها سعة، وأن يعدّ الشريحة
التي لم تُضبط لها سعة غير محدودة.

#### Scenario: First slice full, second slice free

- **WHEN** كانت سعة الشريك في شريحة 12:00–16:00 يوم 2026-11-05 اثنتين وحجزه اثنتين، وفي شريحة
  16:00–20:00 ثلاثاً وحجزه واحدة، ونافذة المهمة 14:00–18:00 ومدة تنفيذها 60 دقيقة (آخر بدء
  ممكن 17:00)
- **THEN** يتلقى الشريك العرض
- **AND** عند قبوله يصير محجوزه في شريحة 16:00–20:00 اثنتين ويبقى محجوزه في 12:00–16:00 اثنتين

#### Scenario: Every reachable slice is full

- **WHEN** كانت كل الشرائح التي تلمسها النافذة ممتلئة عند الشريك الأساسي
- **THEN** يُعامل كأنه رفض، ويُعرض على الاحتياطي، وتُسجَّل «تجاوز بسبب السعة» في سجل المهمة
- **AND** إن امتلأ الاثنان تصير المهمة `escalated` بسبب «السعة ممتلئة»

#### Scenario: Slice filled between the offer and the acceptance

- **WHEN** ملأ الشريك شريحة المهمة بمهمة أخرى بعد وصول العرض وقبل ضغطه «قبول»
- **THEN** يُرفض القبول بسبب «امتلأت الشريحة»
- **AND** يُغلق عرضه ويتقدّم التوزيع كأنه رفض

#### Scenario: Partner with no capacity configured

- **WHEN** لم يضبط الشريك أي سعة لشريحة المهمة
- **THEN** لا يحجبه ذلك عن العرض ولا عن القبول

### Requirement: A task keeps the partners it was dispatched with

يجب (SHALL) أن يثبّت النظام الشريكين الأساسي والاحتياطي للمهمة لحظة بدء توزيعها، فلا يغيّر
تعديل المضيف اللاحق مَن يُعرض عليه الاحتياطي أو مَن تُصعَّد له تلك المهمة، وأن تأخذ المهام
التي تُنشأ بعد التعديل الإعداد الجديد.

#### Scenario: Backup changed while the primary's offer is open

- **WHEN** عُرضت المهمة على الأساسي P1 الساعة 10:00 واحتياطيه P2، ثم بدّل `host_owner` الاحتياطي
  إلى P3 الساعة 10:10، وانتهت مهلة P1 عند 10:30
- **THEN** تُعرض على P2 وليس P3
- **AND** المهمة التالية للوحدة نفسها تُعرض على الأساسي ثم P3

### Requirement: A decline moves the task to the next partner at once

يجب (SHALL) أن ينتقل التوزيع إلى الخطوة التالية في اللحظة نفسها التي يرفض فيها الشريك، دون
انتظار الفحص الدوري التالي.

#### Scenario: Primary declines a sequential offer

- **WHEN** يرفض `partner_admin` للأساسي العرض في 10:07
- **THEN** يُنشأ عرض الاحتياطي في 10:07 نفسها بمهلة `min(30 دقيقة، slack/3)` تُحسب من تلك اللحظة

#### Scenario: One side of a broadcast declines

- **WHEN** يرفض أحد الشريكين عرضاً مبثوثاً والآخر لم يجب
- **THEN** يبقى عرض الآخر مفتوحاً حتى مهلته ولا تُصعَّد المهمة

#### Scenario: Both sides decline

- **WHEN** يرفض الثاني بعد رفض الأول
- **THEN** تصير المهمة `escalated` فوراً بسبب «رفض الاثنين» ويُبلَّغ `ops`

### Requirement: Predicted lateness uses a fixed per-district travel estimate and the SLA calendar

يجب (SHALL) أن يتنبأ النظام بتأخر كل مهمة `accepted` لم يُضغط لها «في الطريق» باستعمال تقدير
تنقّل ثابت لحيّ الوحدة، وأن تُحسب المدة المتاحة قبل نهاية النافذة بعد استثناء فترات تقويم
SLA، وأن يُستعمل تقدير افتراضي لحيّ لا تقدير له.

#### Scenario: Exactly at the boundary, then one minute later

- **WHEN** كانت مهمة `accepted` نافذتها تنتهي 2026-11-05 الساعة 16:00، ومدة تنفيذها 100 دقيقة،
  وتقدير التنقّل لحيّها 20 دقيقة، ولم يُضغط «في الطريق»
- **THEN** لا تنبيه في فحص الساعة 14:00 (الوصول المتوقع 16:00 لا يتجاوز النهاية)
- **AND** تُنبَّه الشركة في أول فحص بعد 14:00 (الوصول المتوقع 16:01)

#### Scenario: A Friday where prayer time removes most of the room

- **WHEN** كانت مهمة `accepted` نافذتها تنتهي الجمعة 2026-11-06 الساعة 14:00، ومدة تنفيذها 60
  دقيقة، وتقدير التنقّل 20 دقيقة، والوقت 11:10
- **THEN** تُعدّ معرّضة للتأخر، لأن المدة المتاحة 50 دقيقة عمل (170 دقيقة مطروحاً منها 120
  دقيقة من 11:30 إلى 13:30) وهي أقل من 80 دقيقة مطلوبة
- **AND** كان الحساب الخام بلا تقويم سيقول إنها بخير

#### Scenario: A district without an estimate

- **WHEN** لا يوجد تقدير تنقّل لحيّ الوحدة
- **THEN** يُستعمل التقدير الافتراضي 30 دقيقة

### Requirement: Predicted-lateness alerts go to the partner first and to ops only if unresolved

يجب (SHALL) أن تُبلَّغ الشركة عند أول تنبؤ بالتأخر، وألا تُبلَّغ العمليات إلا إن بقي التنبؤ
سلبياً بعد 10 دقائق، وأن تُعلَّم المهمة معرّضة للتأخر على لوحة SLA منذ التنبيه الأول، وأن
يُمحى التعليم ويتوقف التصعيد متى زال التنبؤ، وألا يتكرر أي تنبيه لنوبة التأخر نفسها.

#### Scenario: Unresolved for ten minutes

- **WHEN** يُنبَّه `partner_admin` الساعة 14:01 ولا يُضغط «في الطريق» وتبقى المهمة معرّضة للتأخر
  عند 14:11
- **THEN** يُبلَّغ `ops` عند 14:11
- **AND** تبقى المهمة معلّمة معرّضة للتأخر منذ 14:01

#### Scenario: The worker goes en route in time

- **WHEN** يُنبَّه `partner_admin` الساعة 14:01 ويضغط العامل «في الطريق» الساعة 14:06 فتصير
  المهمة 14:06 + 100 دقيقة = 15:46 قبل نهاية النافذة
- **THEN** يُمحى تعليم التأخر ولا يُبلَّغ `ops`

#### Scenario: En route is pressed between the check and the alert

- **WHEN** يضغط العامل «في الطريق» بعد أن قرّر الفحص أن المهمة معرّضة وقبل أن يُسجَّل التنبيه
- **THEN** لا يُرسل أي تنبيه ولا يُعلَّم أي تأخر

#### Scenario: The same episode is not alerted twice

- **WHEN** يبقى التنبؤ سلبياً عبر عدة فحوص متتالية
- **THEN** تتلقى الشركة تنبيهاً واحداً و`ops` تنبيهاً واحداً لهذه النوبة

### Requirement: An accepted task can be re-broadcast to the backup before the worker goes en route

يجب (SHALL) أن يتيح النظام لـ`partner_admin` صاحب المهمة وللـ`ops` إعادة بثّ مهمة `accepted`
لم يُضغط لها «في الطريق» إلى الشريك الاحتياطي وحده، وأن تفقد المهمة شريكها وعاملها الحاليين
لحظة الإعادة، وألا تُقبل الإعادة بعد «في الطريق».

#### Scenario: Partner taps re-broadcast

- **WHEN** يضغط `partner_admin` للشريك P1 «بثّ للاحتياطي» الساعة 14:05 على مهمة معرّضة للتأخر
- **THEN** تُسحب المهمة من P1 وعامله، وتصير `offered` للاحتياطي P2 وحده بمهلة `min(30 دقيقة، slack/3)`
- **AND** إن لم يقبل P2 صارت `escalated` وأُبلغ `ops`

#### Scenario: Re-broadcast after en route

- **WHEN** يحاول `partner_admin` الإعادة بعد أن ضغط العامل «في الطريق»
- **THEN** يُرفض الطلب ويُوجَّه إلى `ops`

### Requirement: A partner sees what it needs to decide on an open offer and nothing else

يجب (SHALL) أن يرى `partner_admin` صاحب عرض معلّق حيّ الوحدة ونافذة المهمة ونوعها ونصيبه
المالي وحده، دون سعر المضيف الكامل ودون هوية الشريك الآخر، وأن يفقد هذه الرؤية حين يُغلق
عرضه.

#### Scenario: The backup in a broadcast views its offer

- **WHEN** يفتح `partner_admin` للشريك P2 عرضاً مبثوثاً لمهمة أساس تنظيفها 11500 هللة شاملة
  الضريبة (صافيها 10000) مع حقيبة 2500 هللة، فيكون سعر المضيف الكلي 14000 هللة
- **THEN** يرى النافذة والحيّ والنوع ونصيبه 8500 هللة (85% من الصافي بعد الضريبة، دون الحقيبة)
- **AND** لا يرى 14000 هللة ولا 11500 هللة ولا اسم P1

#### Scenario: The offer is lost

- **WHEN** يفوز P1 بالمهمة
- **THEN** لا يعود P2 يرى المهمة

### Requirement: Overdue offers are never left silently open

يجب (SHALL) أن يغلق النظام كل عرض تجاوز مهلته وأن يتقدم إلى الخطوة التالية خلال دقيقتين من
المهلة، وأن يُظهر لـ`ops` عدد العروض المتأخرة وعمر أقدمها متى تعذّر ذلك.

#### Scenario: Normal operation

- **WHEN** تنتهي مهلة عرض عند 10:30:00
- **THEN** يكون العرض مغلقاً والخطوة التالية (احتياطي أو تصعيد) منفَّذة قبل 10:32:00

#### Scenario: The periodic check did not run for six minutes

- **WHEN** توقف الفحص الدوري من 10:29 إلى 10:35 وانتهت مهلة 3 عروض عند 10:30
- **THEN** يرى `ops` أن 3 عروض متأخرة وأن أقدمها عمره 5 دقائق
- **AND** يرفض النظام أي قبول لتلك العروض منذ 10:30:00

### Requirement: A task of a host with no payment method waits instead of being offered

يجب (SHALL) ألا يعرض النظام مهمة مضيف لا وسيلة دفع له على أي شريك، وأن تبقى `scheduled`
بسبب «بانتظار وسيلة دفع» ظاهر للمضيف وللـ`ops`، دون تصعيد، وأن يبدأ توزيعها خلال دقيقتين
من إضافة وسيلة الدفع أو من إعفاء مسجَّل من `ops`.

#### Scenario: Host with no card

- **WHEN** أُنشئت مهمة نافذتها 2026-11-05 من 12:00 إلى 16:00 لمضيف لم يضف وسيلة دفع، الساعة
  10:00 يوم 2026-11-04
- **THEN** تبقى `scheduled` ولا يُنشأ عرض ولا إشعار للشركاء
- **AND** يظهر للمضيف وللـ`ops` سبب الانتظار «بانتظار وسيلة دفع»
- **AND** لا تصير `escalated`

#### Scenario: Card added later

- **WHEN** يضيف `host_owner` وسيلة دفع الساعة 10:40
- **THEN** يبدأ توزيع المهمة (عرض على الأساسي) قبل 10:42

#### Scenario: Ops waives the hold

- **WHEN** يعفي `ops` المهمة من شرط وسيلة الدفع بإقرار مسجَّل
- **THEN** يبدأ توزيعها خلال دقيقتين ويُسجَّل الإعفاء باسم `ops` الفاعل

### Requirement: A deactivated partner receives no offers and cannot accept

يجب (SHALL) ألا يُعرض على شريك معطَّل أي عمل جديد، وأن يُرفض قبوله لعرض كان معلّقاً قبل
تعطيله، وأن يُعامل الشريك المعطَّل كمن لا سعة له عند اختيار المرشَّحين.

#### Scenario: Backup deactivated before its turn

- **WHEN** عُطّل الشريك الاحتياطي الساعة 10:10 وانتهت مهلة الأساسي عند 10:30
- **THEN** لا يُعرض عليه شيء وتصير المهمة `escalated` بسبب «السعة ممتلئة»

#### Scenario: Pending offer accepted after deactivation

- **WHEN** يضغط `partner_admin` لشريك عُطّل الساعة 10:10 «قبول» على عرض معلّق الساعة 10:15
- **THEN** يُرفض القبول بسبب «الشريك معطَّل» ولا يُسنَد شيء

### Requirement: A partner cannot cancel a task or assign a worker on a task it does not hold

يجب (SHALL) أن يرفض النظام محاولة `partner_admin` إلغاء مهمة أو تعيين عامل عليها ما لم تكن
المهمة مسنَدة لشريكه، بما فيها مهمة `offered` لم يُسنَد لها شريك بعد.

#### Scenario: Another partner tries to cancel an offered task

- **WHEN** يحاول `partner_admin` للشريك P2 إلغاء مهمة `offered` لا شريك لها بعد
- **THEN** يُرفض الطلب وتبقى المهمة `offered` وعروضها كما هي

#### Scenario: The offered partner tries to cancel instead of declining

- **WHEN** يحاول `partner_admin` الذي لديه عرض معلّق إلغاء المهمة نفسها
- **THEN** يُرفض الطلب، ويُوجَّه إلى «رفض العرض»
