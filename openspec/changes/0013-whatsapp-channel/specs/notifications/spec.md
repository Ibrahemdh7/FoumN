## ADDED Requirements

### Requirement: A template not yet approved by Meta in the recipient's language is held, not dropped

النظام SHALL حجز أي إشعار قالبه غير معتمد من Meta بلغة مستلمه بدل إسقاطه أو إرساله بلغة أخرى، وSHALL إظهار سبب الحجز للعمليات دون استهلاك أي محاولة إرسال، وSHALL إرساله تلقائياً حين يصير القالب معتمداً ما لم يتقادم.

#### Scenario: The Urdu variant is still under review

- **WHEN** يُعيَّن عامل لغته `ur` ويكون القالب بالأردية قيد المراجعة لدى Meta
- **THEN** يبقى الإشعار محجوزاً وسببه «قالب غير معتمد بعد» ظاهر لـ ops
- **AND** لا تُحتسب له أي محاولة إرسال
- **AND** لا يُرسَل بالعربية بدلاً منه

#### Scenario: The template is approved while the notification waits

- **WHEN** يصير القالب معتمداً بتلك اللغة وتُنشر النسخة التي تعتمده
- **THEN** يُرسَل الإشعار المحجوز في أول دورة تفريغ تالية
- **AND** يصير سبب الحجز فارغاً

#### Scenario: The wait outlives the usefulness of the message

- **WHEN** يبقى إشعار «إلغاء مهمة» محجوزاً أكثر من أربع ساعات
- **THEN** ينتقل إلى حالة فشل نهائية بسبب «تقادم قبل الاعتماد»
- **AND** يراه ops في قائمة الإخفاقات النهائية
- **AND** لا يُرسَل بعد ذلك تلقائياً

#### Scenario: Meta pauses or rejects a template at send time

- **WHEN** يردّ Meta عند الإرسال بأن القالب موقوف أو معطّل أو غير موجود بتلك اللغة
- **THEN** يُحجز الإشعار بسبب «القالب غير متاح لدى Meta» ويُنبَّه ops
- **AND** لا تُستهلك محاولة ولا يُعاد الإرسال كل دقيقة

### Requirement: Each message is sent in the recipient's own language and never carries access codes or guest data

النظام SHALL اختيار لغة كل رسالة من لغة مستلمها المضبوطة وقت الإرسال، وSHALL NOT تضمين كود دخول وحدة أو أي بيان لضيف في أي رسالة واتساب؛ وتجوز المبالغ في القوالب المالية لأنها بيانات المستلم نفسه.

#### Scenario: A worker changes language while a message waits

- **WHEN** يغيّر عامل لغته من `ar` إلى `ur` بعد إدراج إشعار له وقبل إرساله
- **THEN** يُرسَل الإشعار بالأردية

#### Scenario: A lockbox unit's assignment message

- **WHEN** يُعيَّن عامل على وحدة وضع دخولها `lockbox`
- **THEN** لا تتضمن رسالة التعيين للعامل ولا للمضيف كود الصندوق ولا أي سر دخول
- **AND** يظل الكود لا يُكشف إلا بعد «وصلت» وضمن النافذة عبر التطبيق

#### Scenario: A financial message carries the recipient's own amount

- **WHEN** يُرسَل قالب فشل خصم أو تحويل شريك
- **THEN** يذكر المبلغ بالريال شاملاً الضريبة لصاحب الحساب نفسه
- **AND** لا يذكر مبلغاً يخص مستلماً آخر ولا أي بيان ضيف

#### Scenario: A booking source carried guest hints

- **WHEN** كانت وصلة الحجز في iCal تحمل آخر أربعة أرقام من جوال ضيف
- **THEN** لا يظهر أي جزء منها في أي رسالة واتساب

### Requirement: Business-initiated messages reach only recipients with recorded consent who have not opted out

النظام SHALL NOT إرسال رسالة واتساب يبدؤها النظام إلى مستلم بلا موافقة مسجَّلة أو طلب إيقاف، وSHALL التوقف عن مراسلة أي رقم يردّ بطلب إيقاف، وSHALL استثناء رسالة الدعوة من شرط الموافقة بحدّ أقصى رسالة دعوة واحدة لكل رقم كل 24 ساعة.

#### Scenario: Recipient has no recorded consent

- **WHEN** يُدرَج إشعار لمستلم لم تُسجَّل موافقته على واتساب
- **THEN** لا يُرسَل الإشعار
- **AND** يصير فاشلاً نهائياً بسبب «لا موافقة» ظاهر لـ ops

#### Scenario: Recipient asks to stop

- **WHEN** يردّ partner_admin بكلمة «إيقاف»
- **THEN** يُسجَّل طلب الإيقاف ويستلم تأكيداً حراً واحداً
- **AND** لا تُرسَل إليه أي رسالة قالب بعد ذلك

#### Scenario: Recipient consents again after stopping

- **WHEN** يسجّل المستخدم موافقة جديدة من التطبيق بعد وقت طلب الإيقاف
- **THEN** تُستأنف رسائله

#### Scenario: Invitation is sent to a number with no consent yet

- **WHEN** تُرسَل دعوة إلى رقم لا موافقة له
- **THEN** تُرسَل رسالة الدعوة وحدها
- **AND** لا تُرسَل دعوة ثانية لنفس الرقم قبل مرور 24 ساعة

### Requirement: Replies that cannot be matched to exactly one open offer change nothing and are answered

النظام SHALL NOT يغيّر حالة أي عرض أو مهمة عند ردّ لا يُطابق عرضاً مفتوحاً واحداً بيقين، وSHALL الردّ على المرسل برسالة حرة قصيرة تبيّن السبب وما يفعله، وSHALL قبول الكلمة المقصودة فقط حين تكون الرسالة كلها كلمة من قائمة مغلقة.

#### Scenario: Several offers are open and the reply quotes none

- **WHEN** عند partner_admin ثلاثة عروض مفتوحة فيرسل «قبول» دون ضغط زرّ ودون اقتباس رسالة عرض
- **THEN** لا يُقبل أي عرض
- **AND** يستلم رسالة تطلب الردّ على رسالة العرض المحدد أو فتح اللوحة، وتذكر عدد العروض المفتوحة

#### Scenario: Words that merely contain the accept word

- **WHEN** يرسل partner_admin «ما أقدر أقبل اليوم»
- **THEN** لا يُعامل ردّه قبولاً
- **AND** يستلم رسالة إرشاد بالكلمات المفهومة

#### Scenario: Unintelligible reply

- **WHEN** يرسل partner_admin صورة أو ملصقاً أو نصاً غير مفهوم
- **THEN** لا تتغير أي حالة
- **AND** يستلم رسالة إرشاد واحدة

### Requirement: A reply to an offer that is no longer open is told so and changes nothing

النظام SHALL إخبار المرسل بأن العرض لم يعد مفتوحاً وبسبب إغلاقه عند ردّ «قبول» أو «رفض» على عرض منتهٍ أو مقبول أو مسحوب، وSHALL NOT يغيّر حالة أي مهمة نتيجة ذلك الرد.

#### Scenario: Accepting after the deadline

- **WHEN** يردّ partner_admin بـ«قبول» الساعة 14:40 بتوقيت Asia/Riyadh على عرض انتهت مهلته 14:30
- **THEN** يبقى العرض منتهياً والمهمة على حالها
- **AND** يستلم رسالة تقول إن مهلة العرض انتهت

#### Scenario: The backup partner won the race

- **WHEN** يردّ partner_admin بـ«قبول» على عرض بُثّ لشريكين وسبقه الشريك الآخر
- **THEN** لا يُسنَد له شيء
- **AND** يستلم رسالة تقول إن العرض أُسنِد لغيره

#### Scenario: The same offer was already accepted from the board

- **WHEN** يقبل partner_admin العرض من اللوحة ثم يضغط زرّ «قبول» في الواتساب
- **THEN** لا يتكرر القبول ولا تُسجَّل حركة مهمة ثانية
- **AND** يستلم رسالة تقول إن العرض مقبول مسبقاً

### Requirement: Replies from numbers that are not registered are recorded minimally and never answered

النظام SHALL NOT يرد على رسالة واتساب واردة من رقم غير مسجَّل لأي دور، وSHALL تسجيلها بأدنى بيانات، وSHALL NOT يحفظ اسم الملف الشخصي الذي يرسله مزوّد واتساب مع الرسالة.

#### Scenario: Stranger writes to the business number

- **WHEN** يرسل رقم مجهول رسالة إلى رقم FoumN
- **THEN** لا تُرسَل إليه أي رسالة
- **AND** لا تتغير حالة أي عرض أو مهمة

#### Scenario: A worker sends free text

- **WHEN** يرسل worker مسجَّل نصاً حراً يصف مشكلة
- **THEN** لا يتحول النص إلى بلاغ ولا إلى أي حركة مهمة
- **AND** يستلم رسالة تحيله إلى التطبيق لتنفيذ المهمة وإبلاغ المشاكل

### Requirement: Free-form messages are sent only inside an open 24-hour window

النظام SHALL إرسال الرسائل الحرة خارج القوالب، وهي ردود الاستلام والتوضيح فقط، داخل نافذة 24 ساعة المفتوحة من آخر رسالة واردة من ذلك الرقم، وSHALL NOT يرسلها خارجها، وSHALL إرسال رسائل دورة المهمة بالقوالب دائماً حتى داخل النافذة.

#### Scenario: Confirmation inside the window

- **WHEN** يردّ partner_admin بـ«قبول» الساعة 22:10 بتوقيت Asia/Riyadh فيُقبل العرض
- **THEN** تُرسَل له رسالة حرة تؤكد القبول
- **AND** تبقى نافذته مفتوحة حتى 22:10 من اليوم التالي

#### Scenario: A later reply restarts the window

- **WHEN** يرسل المستخدم نفسه رسالة ثانية بعد ست ساعات
- **THEN** تُحسب النافذة من الرسالة الأحدث

#### Scenario: The window has closed

- **WHEN** يتأخر إرسال رسالة حرة حتى تنقضي 24 ساعة على آخر رسالة واردة
- **THEN** لا تُرسَل
- **AND** تُسجَّل فاشلة نهائياً بسبب «النافذة مغلقة»

#### Scenario: A lifecycle message while the window is open

- **WHEN** يُدرَج إشعار «عرض جديد» لمستلم نافذته مفتوحة
- **THEN** يُرسَل بقالبه المعتمد لا كنص حر

### Requirement: The completion message carries a report link and is never sent without one

النظام SHALL إصدار رابط التقرير لحظة إرسال رسالة الاكتمال، وSHALL تضمينه فيها، وSHALL حجز الرسالة بدل إرسالها بلا رابط حين يتعذّر إصداره، وSHALL NOT يكتب الرابط في أي سجل.

#### Scenario: Link issued at send time

- **WHEN** تُرسَل رسالة اكتمال لـ host_owner
- **THEN** يفتح الرابط في الرسالة تقرير تلك المهمة وحدها للقراءة فقط
- **AND** لا يظهر الرابط الكامل في سجلات التشغيل

#### Scenario: A retry of the same message

- **WHEN** يُعاد إرسال رسالة الاكتمال بعد إخفاق
- **THEN** يظل الرابط الذي يستلمه المضيف صالحاً لتلك المهمة نفسها

#### Scenario: The link cannot be issued

- **WHEN** يتعذّر إصدار رابط التقرير وقت الإرسال
- **THEN** تُحجز الرسالة بسبب «رابط التقرير غير متاح» ويراه ops
- **AND** لا تصل رسالة اكتمال بلا رابط

### Requirement: A provider outage or missing provider credentials is visible and consumes no delivery attempts

النظام SHALL إفشال دورة التفريغ بصوت وبسبب مسمّى حين تغيب بيانات اعتماد واتساب أو يتعذّر الوصول إلى المزوّد أو يرفض اعتمادها، وSHALL ترك الإشعارات المنتظرة بلا مساس وبلا استهلاك محاولات، وSHALL استئناف تفريغها بالأقدم أولاً فور عودة المزوّد.

#### Scenario: Credentials are not configured

- **WHEN** تبدأ دورة التفريغ على نسخة لم يُضبط فيها رمز الوصول أو معرّف رقم الهاتف
- **THEN** تُسجَّل الدورة فاشلة بسبب «غير مهيّأ» يسمّي العنصر الناقص
- **AND** لا يُلتقط أي إشعار ولا تتغير أي حالة

#### Scenario: Meta is unreachable

- **WHEN** يتعذّر الوصول إلى Meta أو يردّ بخطأ خادم طوال ساعة
- **THEN** تُسجَّل كل دورة فاشلة بسبب «المزوّد غير متاح»
- **AND** يرى ops على الإشعارات المنتظرة هذا السبب وعددها وعمر أقدمها
- **AND** لا يبلغ أي إشعار سقف المحاولات الخمس بسبب هذا الانقطاع

#### Scenario: Meta rejects the access token

- **WHEN** يرفض Meta رمز الوصول لانتهائه أو إبطاله
- **THEN** يُميَّز السبب عن «المزوّد غير متاح» برسالة «بيانات اعتماد المزوّد مرفوضة»
- **AND** يُنبَّه ops خلال دورة واحدة

#### Scenario: Meta recovers

- **WHEN** يعود Meta للعمل وفي الانتظار 40 إشعاراً
- **THEN** تُرسَل الإشعارات الأقدم أولاً خلال الدورات التالية
- **AND** لا يُحجب إشعار حديث خلف إشعار أقدم عالق

### Requirement: A confirmed delivery is never repeated and a later failure report is never ignored

النظام SHALL اعتماد تقارير المزوّد الواردة بعد الإرسال لتصحيح حالة الإشعار، وSHALL NOT يعيد إرسال إشعار أكّد المزوّد قبوله، وSHALL قلب إشعار عُدّ مُرسَلاً إلى فاشل نهائي إن أبلغ المزوّد لاحقاً بتعذّر تسليمه، وSHALL NOT يتراجع عن حالة أحدث بتقرير أقدم.

#### Scenario: The run crashed after Meta accepted the message

- **WHEN** يقبل Meta رسالة «عرض جديد» وتنتهي الدورة قبل تسجيل الإرسال ثم يصل تقرير قبولها
- **THEN** يُعلَّم الإشعار مُرسَلاً من التقرير
- **AND** لا تُعاد الرسالة على partner_admin في الدورات التالية

#### Scenario: Meta reports the number cannot receive WhatsApp messages

- **WHEN** يُبلغ Meta بعد قبول الرسالة بأن المستلم لا يستطيع استقبالها
- **THEN** يصير الإشعار فاشلاً نهائياً بسبب «غير متاح على واتساب» مع رمز المزوّد
- **AND** لا يعاد إرساله تلقائياً

#### Scenario: Delivery reports arrive out of order

- **WHEN** يصل تقرير «قُرئت» قبل تقرير «سُلّمت» لنفس الرسالة
- **THEN** تبقى الحالة «قُرئت»
- **AND** لا يرجع تقرير «سُلّمت» المتأخر بها خطوة للوراء

### Requirement: A recipient who cannot receive WhatsApp is reported to ops and is not sent an SMS in this release

النظام SHALL تسجيل الإشعار فاشلاً نهائياً بسبب «غير متاح على واتساب» عند تعذّر وصوله لأن المستلم بلا واتساب، وSHALL إظهاره لـ ops، وSHALL NOT يرسل بديلاً عبر الرسائل النصية في هذا الإصدار.

#### Scenario: Partner manager's number is not on WhatsApp

- **WHEN** يتعذّر وصول عرض جديد إلى partner_admin لأن رقمه غير مسجَّل في واتساب
- **THEN** يظهر الإخفاق لـ ops بسببه الصريح
- **AND** لا تُرسَل رسالة نصية
- **AND** يتصرف التوزيع عند انتهاء مهلة العرض كأي عرض بلا ردّ

### Requirement: Each delivery run is bounded in size and time

النظام SHALL تحديد كل دورة تفريغ بما لا يزيد على 200 إشعار وبما لا يتجاوز 20 ثانية، وSHALL إبقاء ما لم يُعالَج للدورة التالية بترتيب الأقدم أولاً دون استهلاك محاولات، وSHALL NOT يتجاوز زمن الدورة مهلة الاستدعاء المجدول.

#### Scenario: A burst larger than one run

- **WHEN** يتراكم 350 إشعاراً دفعة واحدة
- **THEN** تعالج الدورة الأولى 200 على الأكثر
- **AND** تُعالَج البقية في الدورات التالية بالأقدم أولاً
- **AND** لا يفقد أي إشعار ولا تُستهلك له محاولة بسبب الانتظار

#### Scenario: Meta responds slowly

- **WHEN** تتباطأ استجابة Meta فيقترب زمن الدورة من 20 ثانية
- **THEN** تتوقف الدورة عن بدء إرسال جديد
- **AND** يعود ما التُقط ولم يُرسَل إلى الانتظار دون استهلاك محاولة

### Requirement: Template approval status is verified against Meta before launch and on demand

النظام SHALL توفير فحص يقارن حالة اعتماد كل قالب ولغة في المستودع بحالتها الفعلية لدى Meta، وSHALL الإبلاغ بفشل صريح عن أي اختلاف، وSHALL NOT يعتبر قالباً معتمداً لمجرد تسجيله كذلك في المستودع.

#### Scenario: The repository says approved but Meta says paused

- **WHEN** يُشغَّل الفحص والقالب `foumn_task_en_route_host` معتمد في المستودع وموقوف لدى Meta
- **THEN** ينتهي الفحص بفشل يسمّي القالب واللغة وحالتيه

#### Scenario: Launch gate

- **WHEN** يُشغَّل الفحص قبل إطلاق التجربة
- **THEN** ينجح فقط إذا اعتُمدت لدى Meta كل قوالب مجموعة الإطلاق بلغات مستلميها (العربية للجميع، والإنجليزية والأردية لقوالب العامل)
- **AND** لا يعطّل قالب خارج مجموعة الإطلاق هذه البوابة

## MODIFIED Requirements

### Requirement: Registered WhatsApp templates cover the task lifecycle, billing and payout events in the languages of their recipients

النظام SHALL إرسال رسائل دورة المهمة والفوترة والتحويلات عبر قوالب واتساب معتمدة من Meta ومسجَّلة في سجل واحد في المستودع يتّسع بالتسجيل لا بعدد ثابت، وSHALL توفير كل قالب بلغات مستلميه (العربية للمضيف والشريك؛ العربية والإنجليزية والأردية للعامل)، وSHALL اختيار لغة القالب من لغة المستلم المضبوطة لا لغة المُرسِل، وSHALL NOT إرسال حدثٍ غير مسجَّل عبر واتساب.

#### Scenario: A worker who reads Urdu is assigned a task

- **WHEN** تُسنَد مهمة إلى عامل لغته المضبوطة `ur`
- **THEN** يُرسَل إشعار «تعيين العامل» بالقالب الأردي، بخط نسخي

#### Scenario: A host receives a completion notification

- **WHEN** تبلغ المهمة `completed`
- **THEN** يستلم host_owner قالب «الاكتمال» بالعربية ومعه رابط تقرير يفتح بلا تسجيل دخول إضافي
- **AND** القالب هو `foumn_task_completed_host`

#### Scenario: Host is told a cleaning was scheduled

- **WHEN** تُنشأ مهمة دوران مجدولة لوحدة يملكها host_owner
- **THEN** يستلم host_owner رسالة القالب `foumn_task_scheduled_host` تذكر الوحدة وبداية نافذة التنظيف بتوقيت Asia/Riyadh
- **AND** لا يستلم أي دور آخر رسالة عن هذا الحدث

#### Scenario: Partner manager receives a new offer with accept and decline answers

- **WHEN** يُعرض على partner_admin عرض مهمة جديد
- **THEN** يستلم رسالة القالب `foumn_task_offered_partner` تذكر الحيّ وبداية النافذة والموعد النهائي للرد بتوقيت Asia/Riyadh
- **AND** تحمل الرسالة زرّي ردّ سريع «قبول» و«رفض» يعملان بلمسة واحدة

#### Scenario: Worker is told a task was assigned to them

- **WHEN** يُعيَّن عامل على مهمة
- **THEN** يستلم worker رسالة القالب `foumn_worker_assigned_worker` بلغته المضبوطة تذكر الحيّ والنافذة
- **AND** لا تتضمن الرسالة كود الدخول

#### Scenario: Worker is told an assignment was withdrawn

- **WHEN** يسحب partner_admin الإسناد من عامل قبل «في الطريق» أو يعيّن غيره
- **THEN** يستلم worker رسالة القالب `foumn_worker_unassigned_worker` بلغته تقول إن المهمة لم تعد له

#### Scenario: Host is told which worker was assigned

- **WHEN** يُعيَّن عامل على مهمة وحدة يملكها host_owner
- **THEN** يستلم host_owner رسالة القالب `foumn_worker_assigned_host` تذكر اسم العامل والشركة

#### Scenario: Host is told the worker is on the way

- **WHEN** يضغط العامل «في الطريق» فتنتقل المهمة إلى `en_route`
- **THEN** يستلم host_owner رسالة القالب `foumn_task_en_route_host`

#### Scenario: Partner manager is told a task was disputed

- **WHEN** يعترض host_owner على مهمة نفّذها شريك
- **THEN** يستلم partner_admin لذلك الشريك رسالة القالب `foumn_task_disputed_partner`

#### Scenario: Host is told a task was escalated

- **WHEN** تنتقل مهمة إلى `escalated`
- **THEN** يستلم host_owner رسالة القالب `foumn_task_escalated_host` تطمئنه بأن العمليات تؤمّن بديلاً
- **AND** تُنبَّه ops بقناة التطبيق لا بهذا القالب

#### Scenario: Assigned partner and worker are told a task was cancelled

- **WHEN** تُلغى مهمة كانت مسندة إلى شريك وعامل
- **THEN** يستلم كلٌّ من partner_admin وworker رسالة القالب `foumn_task_cancelled_assignee` بلغته
- **AND** تقول الرسالة صراحةً إنه لا حاجة للحضور

#### Scenario: Partner manager is warned a task will miss its window

- **WHEN** يتنبّأ التوزيع بأن مهمة مسندة لشريك لن تلحق نافذتها قبل «في الطريق»
- **THEN** يستلم partner_admin رسالة القالب `foumn_task_at_risk_partner` تذكر الوحدة والهامش المتبقي بالدقائق
- **AND** تُنبَّه ops بقناة التطبيق

#### Scenario: Partner manager is told a kit is running low

- **WHEN** يعبر رصيد حقيبة لشريك تحت حدّه
- **THEN** يستلم partner_admin رسالة القالب `foumn_kit_low_stock_partner` مرة واحدة لعبور الحد وفق قاعدة الكبح القائمة

#### Scenario: Host is told a cleaning was verified

- **WHEN** تبلغ المهمة `verified`
- **THEN** يستلم host_owner رسالة القالب `foumn_task_verified_host` تفيد باعتماد التنظيف وإدراجه في فاتورة الأسبوع

#### Scenario: An invited person receives the join invitation

- **WHEN** يدعو host_owner أو partner_admin شخصاً برقم جواله
- **THEN** يستلم صاحب الرقم رسالة القالب `foumn_invitation_invitee` تسمّي الداعي والدور وتحمل رابط انضمام صالحاً لمرة واحدة

#### Scenario: Host is told a card charge failed

- **WHEN** يفشل خصم 8500 هللة (85.00 ر.س شاملة الضريبة) من بطاقة مؤسسة host_owner
- **THEN** يستلم host_owner رسالة القالب `foumn_charge_failed_host` تذكر المبلغ 85.00 ر.س وموعد المحاولة التالية بتوقيت Asia/Riyadh

#### Scenario: Partner manager is told a payout was sent

- **WHEN** يُحوَّل لشريك مستحق أسبوعي قدره 12750 هللة (127.50 ر.س)
- **THEN** يستلم partner_admin رسالة القالب `foumn_partner_payout_paid_partner` تذكر المبلغ 127.50 ر.س وأسبوع الكشف

#### Scenario: A worker's pending photo upload is stuck

- **WHEN** تمرّ ساعتان على اكتمال مهمة وما زالت صورها `pending_upload`
- **THEN** يستلم partner_admin رسالة القالب `foumn_upload_stuck_partner` تذكر المهمة والعامل وعدد الصور الناقصة

#### Scenario: A worker cannot enter the unit

- **WHEN** يبقى بلاغ «لا أستطيع الدخول» دون حلّ ثلاثين دقيقة
- **THEN** يستلم host_owner رسالة القالب `foumn_access_unresolved_host` بلا أي كود دخول
- **AND** تُنبَّه ops بقناة التطبيق

#### Scenario: A billing event outside the launch set

- **WHEN** تصدر فاتورة أسبوعية لمؤسسة host_owner
- **THEN** يستلم host_owner رسالة القالب `foumn_invoice_issued_host` تحمل رابط الفاتورة
- **AND** إن لم يكن القالب معتمداً بعد يُحجز الإشعار ولا يعطّل إطلاق التجربة

#### Scenario: An event that is not in the registry

- **WHEN** يُدرِج مكوّن في النظام حدثاً لا قالب له في السجل
- **THEN** لا يُرسَل أي شيء عبر واتساب
- **AND** يفشل فحص الإدراج في البناء ويسمّي الحدث، فلا يبلغ الإنتاج
- **AND** لا يصل إلى العمليات إلا ما قناته التطبيق وموجَّه إلى ops

#### Scenario: A new event is registered

- **WHEN** يُضاف حدث جديد إلى السجل بقالبه ولغات مستلميه
- **THEN** يقبله فحص الإدراج دون اشتراط عدد معيّن من القوالب
- **AND** لا يُرسَل قبل اعتماده لدى Meta

### Requirement: Inbound WhatsApp replies are received via webhook, verified, and matched to the action they represent

النظام SHALL استقبال رسائل واتساب الواردة (ردود الشركاء ورسائل العمال) عبر webhook موقَّع، وSHALL التحقق من التوقيع قبل أي معالجة، وSHALL إزالة التكرار بمعرّف رسالة المزوّد، وSHALL مطابقة ردّ مثل «قبول» مع العرض المفتوح المحدد الذي يردّ عليه — العرض الذي يسمّيه زرّ الردّ السريع، وإلا عرض الرسالة التي يقتبسها الردّ، وإلا العرض المفتوح الوحيد للمرسل.

#### Scenario: A valid, correctly signed reply arrives

- **WHEN** يصل تسليم webhook لردّ «قبول» بتوقيع صحيح
- **THEN** يُطابَق مع العرض المفتوح المحدد الذي يردّ عليه — الذي سمّاه زرّ الردّ السريع، أو الذي اقتبسته الرسالة، أو العرض المفتوح الوحيد للمرسل — ويُعامَل كقبول مطابق تماماً للضغط على «قبول» في اللوحة

#### Scenario: A reply arrives with an invalid signature

- **WHEN** لا يتحقق توقيع تسليم webhook
- **THEN** يُرفَض ولا يُعالَج كأي إجراء

#### Scenario: The same webhook delivery is retried by the provider

- **WHEN** يعيد مزوّد واتساب تسليماً بمعرّف الرسالة نفسه (سلوكه الخاص في عدم التكرار)
- **THEN** يتعرّف النظام على التكرار بمعرّف الرسالة ويعالجه مرة واحدة فقط

#### Scenario: One-tap accept on an offer message

- **WHEN** يضغط partner_admin زرّ «قبول» على رسالة عرض محددة
- **THEN** يُقبل ذلك العرض تماماً كأن partner_admin ضغط «قبول» في اللوحة
- **AND** إن كانت المهمة قد بُثّت لشريك احتياطي أيضاً يُغلق عرض الاحتياطي فوراً

#### Scenario: Reply quotes an older offer while a newer one is open

- **WHEN** يردّ partner_admin بـ«قبول» مقتبساً رسالة عرض أقدم مفتوح بينما عرض أحدث مفتوح أيضاً
- **THEN** يُقبل العرض الأقدم المقتبَس
- **AND** يبقى العرض الأحدث مفتوحاً دون تغيير

#### Scenario: One-tap decline

- **WHEN** يضغط partner_admin زرّ «رفض» على عرض مفتوح
- **THEN** يُرفَض العرض تماماً كالرفض من اللوحة، ويتابع التوزيع وفق قدرة `dispatch`

## RENAMED Requirements

- FROM: `### Requirement: Roughly twelve WhatsApp templates cover the task lifecycle, each in three languages`
- TO: `### Requirement: Registered WhatsApp templates cover the task lifecycle, billing and payout events in the languages of their recipients`
