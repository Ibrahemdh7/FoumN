## ADDED Requirements

### Requirement: No task is dispatched to a partner before the host has a way to pay

يجب أن لا يبدأ النظام (SHALL NOT) توزيع مهمة مضيف على أي شريك قبل أن يكون لدى المضيف بطاقة فعّالة تحقّق منها المزوّد بـ3DS، أو رصيد مسبق يغطي سعر المهمة، أو إقرار مسجَّل من ops بالتجاوز. تبقى المهمة `scheduled` بحالة انتظار ظاهرة للمضيف وops بسبب «بانتظار وسيلة دفع»، وتبدأ تلقائياً فور تحقق الشرط. وتتحمل FoumN خطر التحصيل في حالة التجاوز.

#### Scenario: Host has neither a card nor a balance

- **WHEN** يتصل مضيف جديد بتقويمه فتُنشأ مهام لوحداته ولم يحفظ بطاقة ولم يشحن رصيداً
- **THEN** تظهر المهام للمضيف (host_owner) بأسعارها شاملة الضريبة وبحالة «بانتظار وسيلة دفع» مع رسالة «أضف طريقة دفع لنبدأ التنفيذ»
- **AND** لا تُعرض أي مهمة على شريك، ولا تُعدّ هذه الحالة تصعيداً
- **AND** يرى ops المهام بسبب الانتظار نفسه

#### Scenario: Host adds a card that passes 3DS

- **WHEN** يحفظ المضيف بطاقة ويؤكد المزوّد تحقق 3DS
- **THEN** تبدأ مهامه المنتظرة التوزيع على شريكه الأساسي في دورة التوزيع التالية
- **AND** لا يتغيّر سعر أي منها

#### Scenario: Host with a covering balance and no card

- **WHEN** لدى المضيف رصيد مسبق 20,000 هللة (200.00 ر.س) ولا بطاقة، وسعر مهمته 7,000 هللة (70.00 ر.س)
- **THEN** يبدأ توزيع المهمة

#### Scenario: Ops releases a task with a recorded acknowledgment

- **WHEN** يقرّ ops بتجاوز شرط وسيلة الدفع لمهمة بعينها ويكتب السبب
- **THEN** يبدأ توزيع المهمة وتبقى أسعارها كما هي
- **AND** يُسجَّل الإقرار باسم ops وسببه ووقته
- **AND** يُرفض الطلب نفسه من host_owner أو partner_admin أو worker

### Requirement: A card is saved only through the provider's secure entry and counts only after 3DS is confirmed

يجب أن يحفظ النظام (SHALL) بطاقة المضيف عبر حقول الإدخال الآمنة للمزوّد وحدها، ولا يعدّها قابلة للاستعمال إلا بعد تأكيد المزوّد لتحقق 3DS، ولا يحتفظ إلا بنوعها وآخر أربعة أرقام وتاريخ انتهائها للعرض — لا رقمها الكامل ولا رمز التحقق إطلاقاً.

#### Scenario: 3DS is confirmed

- **WHEN** يدخل المضيف بطاقته ويُكمل تحقق 3DS ويؤكد المزوّد ذلك
- **THEN** تظهر البطاقة «فعّالة» بنوعها وآخر أربعة أرقام وتاريخ الانتهاء
- **AND** لا يستطيع أي دور (host_owner أو ops) رؤية رقم البطاقة الكامل في أي شاشة

#### Scenario: Host abandons the 3DS step

- **WHEN** يغلق المضيف صفحة التحقق قبل إكمالها
- **THEN** لا تصير البطاقة فعّالة، ويُعرض له أن حفظ البطاقة لم يكتمل مع زر إعادة المحاولة
- **AND** لا تُخصم أي رسوم من البطاقة

#### Scenario: Provider declines the verification

- **WHEN** يرفض المزوّد التحقق من البطاقة
- **THEN** لا تصير فعّالة ويرى المضيف سبباً مفهوماً بالعربية دون رمز رفض خام

### Requirement: Replacing a card keeps exactly one active card and recovers what is owed

يجب أن يبقي النظام (SHALL) بطاقة واحدة فعّالة لكل مضيف: تبقى القديمة فعّالة حتى تؤكد الجديدة بـ3DS، ثم تُعطَّل القديمة، وتُعاد محاولة تحصيل أي مبلغ مستحق فشل خصمه بالبطاقة الجديدة فوراً.

#### Scenario: New card confirmed while an old one exists

- **WHEN** يؤكد المزوّد بطاقة جديدة لمضيف عنده بطاقة فعّالة
- **THEN** تصير الجديدة هي الفعّالة الوحيدة وتُعطَّل القديمة

#### Scenario: New card fails verification

- **WHEN** تفشل البطاقة الجديدة في التحقق
- **THEN** تبقى القديمة فعّالة دون انقطاع، وتُخبَر المضيف بفشل الجديدة

### Requirement: A host may hold a prepaid balance that pays whole charges before the card is used

يجب أن يتيح النظام (SHALL) للمضيف شحن رصيد مسبق ببطاقته، وأن يحصّل مبلغ كل مهمة `verified` من الرصيد حين يغطيه كاملاً وإلا من البطاقة؛ لا يقسَّم الخصم بين الرصيد والبطاقة، ولا يهبط الرصيد دون الصفر.

#### Scenario: Balance covers the task

- **WHEN** رصيد المضيف 20,000 هللة وتصير مهمة بـ7,000 هللة `verified`
- **THEN** يصير الرصيد 13,000 هللة ولا تُخصم البطاقة

#### Scenario: Balance does not cover the task

- **WHEN** رصيد المضيف 5,000 هللة وتصير مهمة بـ7,000 هللة `verified` ولديه بطاقة فعّالة
- **THEN** تُخصم 7,000 هللة كاملة من البطاقة ويبقى الرصيد 5,000 هللة

#### Scenario: Top-up fails

- **WHEN** يفشل خصم شحن الرصيد
- **THEN** لا يتغيّر الرصيد ويُخبَر المضيف بالفشل

### Requirement: A task's amount is collected exactly once however many times anything repeats

يجب أن يحصّل النظام (SHALL) مبلغ كل مهمة مرة واحدة فقط، حتى لو تكرّر حدث الاعتماد، أو أُعيدت محاولة الخصم بعد انتهاء مهلة، أو سلّم المزوّد الرسالة نفسها مرتين، أو جرت محاولتان في اللحظة ذاتها.

#### Scenario: Timeout then retry

- **WHEN** ينتهي طلب الخصم بمهلة دون ردّ ثم يُعاد
- **THEN** يظهر عند المزوّد خصم واحد فقط بمبلغ المهمة
- **AND** يرى المضيف مبلغاً واحداً مخصوماً

#### Scenario: Provider repeats a success message

- **WHEN** يصل إشعار نجاح الخصم نفسه ثلاث مرات
- **THEN** يبقى سجلّ دفع واحد ناجح ولا يتغيّر رصيد ولا فاتورة بعد الأولى

#### Scenario: Two attempts at the same moment

- **WHEN** يلتقط عاملان خلفيّان الخصم المستحق نفسه في اللحظة ذاتها
- **THEN** ينفّذ أحدهما الخصم والآخر لا يفعل شيئاً

### Requirement: Payment provider messages are authenticated and applied once

يجب أن يقبل النظام (SHALL) رسائل المزوّد الموقّعة فقط، وأن يطبّق كل رسالة مرة واحدة بمعرّفها، وأن يحتفظ بالنتيجة النهائية للخصم حين تصل رسائل متناقضة بترتيب مختلف.

#### Scenario: Unsigned or wrongly signed message

- **WHEN** تصل رسالة بلا توقيع أو بتوقيع خاطئ
- **THEN** تُرفض ولا يتغيّر أي مبلغ أو حالة

#### Scenario: Valid message about an unknown charge

- **WHEN** تصل رسالة موقّعة عن عملية لا يعرفها النظام
- **THEN** تُسجَّل ويُنبَّه ops إليها ولا يتغيّر أي سجلّ مالي

#### Scenario: Failure arrives after success

- **WHEN** يصل إشعار فشل لخصم سبق أن سُجِّل ناجحاً
- **THEN** يبقى الخصم ناجحاً بعد التحقق من حالته الحالية لدى المزوّد

### Requirement: The host is told about every failed charge and when the next attempt will happen

يجب أن يُخبر النظام (SHALL) المضيف (host_owner) عند كل فشل خصم بالمبلغ وبموعد المحاولة التالية بتوقيت الرياض، وعند الفشل الثالث بأن المهام الجديدة موقوفة وكيف يرفع الإيقاف.

#### Scenario: First attempt fails

- **WHEN** يفشل أول خصم بمبلغ 7,000 هللة الثلاثاء 10:00 صباحاً
- **THEN** يصل المضيف إشعار يذكر المبلغ وأن المحاولة التالية الأربعاء 10:00 صباحاً

#### Scenario: Third attempt fails

- **WHEN** يفشل الخصم الثالث الجمعة 10:00 صباحاً
- **THEN** يصل المضيف إشعار بأن إنشاء مهام جديدة موقوف، مع خيارين: تحديث البطاقة أو شحن الرصيد
- **AND** يُنبَّه ops بأن المضيف موقوف

### Requirement: A new-task block lifts when the owed amount is collected, and never cancels work already scheduled

يجب أن يرفع النظام (SHALL) إيقاف المهام الجديدة حين يُحصَّل كامل المبلغ المستحق: ببطاقة جديدة تؤكدها 3DS ويُنجح خصمها الفوري، أو بشحن رصيد يغطي المستحق، أو بتسوية يدوية من ops. ولا يلغي الإيقاف مهمة مجدولة أو جارية. وتُنشأ لاحقاً مهام الحجوزات التي وصلت أثناء الإيقاف.

#### Scenario: Booking arrives during the block

- **WHEN** يصل حجز جديد لمضيف موقوف
- **THEN** لا تُنشأ له مهمة، ويرى المضيف أن حجزاً بلا تغطية بسبب إيقاف الدفع
- **AND** يرى ops الحجز ضمن قائمة المحجوز بسبب الإيقاف

#### Scenario: Existing tasks keep running

- **WHEN** يُفرض الإيقاف وللمضيف مهمة مقبولة وأخرى `in_progress`
- **THEN** تُستكمل المهمتان ولا تُلغى أي منهما

#### Scenario: New card collects what is owed

- **WHEN** يؤكد المزوّد بطاقة جديدة وينجح خصم المستحق عليها فوراً
- **THEN** يُرفع الإيقاف وتُنشأ مهام الحجوزات التي تخطّاها الإيقاف

#### Scenario: New card fails its immediate charge

- **WHEN** تفشل البطاقة الجديدة في خصم المستحق
- **THEN** يبقى الإيقاف قائماً

#### Scenario: Top-up covers the owed amount

- **WHEN** يشحن المضيف الموقوف رصيداً يساوي أو يفوق المستحق
- **THEN** يُسدَّد المستحق من الرصيد ويُرفع الإيقاف
- **AND** إن كان الشحن أقل من المستحق يبقى الإيقاف

### Requirement: Ops can record an out-of-band settlement with a recorded reason

يجب أن يتيح النظام (SHALL) لدور ops وحده تسجيل تسوية مبلغ مستحق خارج المزوّد (كتحويل بنكي) بسبب إلزامي، وأن يوثّق هوية المسجِّل ووقته، وأن يرفع الإيقاف إن لم يبقَ مستحق.

#### Scenario: Ops settles a blocked host's debt

- **WHEN** يسجّل ops تسوية يدوية لكامل المستحق بسبب «تحويل بنكي بتاريخ ...»
- **THEN** يُعدّ المستحق مسدَّداً ويُرفع الإيقاف
- **AND** يظهر السبب وهوية ops في السجلّ

#### Scenario: A host or partner attempts the same action

- **WHEN** يحاول host_owner أو partner_admin تسجيل تسوية يدوية
- **THEN** يُرفض الطلب

### Requirement: The season surcharge is added once, to the cleaning charge only, and locked at creation

يجب أن يضيف النظام (SHALL) رسم الموسم — النسبة المنشورة من رسم التنظيف — مرة واحدة فقط على المهام التي تبدأ نافذتها داخل فترة موسم منشورة، ويثبّته عند إنشاء المهمة، ولا يحسبه على الحقيبة أو غسيل الملاءات أو رسم الاستعجال.

#### Scenario: Studio task inside a season

- **WHEN** تُنشأ مهمة `turnover` لاستوديو بلا باقة (7,000 هللة) ونافذتها داخل موسم نسبته 20%
- **THEN** يُضاف رسم موسم 1,400 هللة (14.00 ر.س) ويصير السعر 8,400 هللة (84.00 ر.س)

#### Scenario: Task outside every season

- **WHEN** تُنشأ مهمة لاستوديو بلا باقة (7,000 هللة) ونافذتها خارج أي موسم منشور
- **THEN** رسم الموسم 0 هللة ويبقى السعر 7,000 هللة

#### Scenario: Season published after the task was created

- **WHEN** تنشر العمليات موسماً يغطي نافذة مهمة أُنشئت قبله
- **THEN** لا يتغيّر سعر تلك المهمة

### Requirement: Linen laundry is priced as its own charge only for units that use partner laundry

يجب أن يضيف النظام (SHALL) رسم غسيل الملاءات المنشور (1,500 هللة) مرة واحدة لكل مهمة تخص وحدة وضع ملاءاتها `partner_laundry`، ولا يضيفه لوضع `host_stock` أو `none`.

#### Scenario: Partner laundry unit

- **WHEN** تُنشأ مهمة لاستوديو بلا باقة وضع ملاءاته `partner_laundry`
- **THEN** يصير السعر 7,000 + 1,500 = 8,500 هللة (85.00 ر.س)

#### Scenario: Host supplies the linen

- **WHEN** تُنشأ المهمة نفسها لوحدة وضع ملاءاتها `host_stock`
- **THEN** لا يُضاف رسم ملاءات ويبقى السعر 7,000 هللة

### Requirement: A wait longer than 30 minutes for a guest adds the waiting fee exactly once

يجب أن يضيف النظام (SHALL) رسم الانتظار المنشور مرة واحدة على مهمة انتظر عاملها أكثر من 30 دقيقة لمغادرة ضيف بقي في الوحدة، ولا يضيفه لانتظار أقصر ولا مرتين لمهمة واحدة.

#### Scenario: Wait of 45 minutes

- **WHEN** يبلّغ العامل (worker) أن الضيف موجود وتمرّ 45 دقيقة قبل مغادرته، وسعر المهمة 7,000 هللة والرسم المنشور 1,500 هللة
- **THEN** يُحصَّل من المضيف 8,500 هللة (85.00 ر.س) في خصم واحد على المهمة
- **AND** يظهر الرسم سطراً مستقلاً في الفاتورة

#### Scenario: Wait of exactly 30 minutes

- **WHEN** ينتظر العامل 30 دقيقة بالضبط
- **THEN** لا يُضاف رسم انتظار

#### Scenario: Task re-verified after dispute

- **WHEN** تعود مهمة عليها رسم انتظار من `disputed` إلى `verified`
- **THEN** يبقى رسم الانتظار مرة واحدة

### Requirement: A task's price cannot change after its amount has been collected

يجب أن يرفض النظام (SHALL) أي تغيير لسعر مهمة نجح تحصيل مبلغها، سواء بالرفع أو بالخفض، وأن يوجّه أي تخفيض إلى إشعار دائن. أما قبل نجاح التحصيل فيُحصَّل السعر المعدَّل.

#### Scenario: Ops raises the price after a successful charge

- **WHEN** يحاول ops رفع سعر مهمة سبق أن خُصم مبلغها بنجاح من 7,000 إلى 9,000 هللة
- **THEN** يُرفض الطلب برسالة تذكر أن المبلغ حُصِّل وأن التصحيح بإشعار دائن، ولا يُحصَّل فرق
- **AND** يبقى السعر 7,000 هللة

#### Scenario: Ops lowers the price after a successful charge

- **WHEN** يحاول ops خفض سعر مهمة محصَّلة إلى 6,000 هللة
- **THEN** يُرفض الطلب ويُوجَّه إلى قرار خصم جزئي ينتج إشعاراً دائناً

#### Scenario: Price corrected before collection

- **WHEN** يعدّل ops سعر مهمة لم يُحصَّل مبلغها بعد
- **THEN** يُحصَّل السعر المعدَّل عند اعتمادها

### Requirement: Ops publishes a rate with an effective time and tasks keep the price they were created with

يجب أن يتيح النظام (SHALL) لدور ops وحده نشر سعر جديد بموعد سريان وسبب، فتحتفظ المهام المنشأة قبله بسعرها وتُسعَّر اللاحقة به، ويُسجَّل كل تغيير بمن أجراه.

#### Scenario: Ops raises the studio rate

- **WHEN** ينشر ops سعر الاستوديو 7,500 هللة ساريّاً من الغد 00:00 بتوقيت الرياض
- **THEN** تبقى المهام المنشأة قبله على 7,000 هللة
- **AND** تُسعَّر المهمة المنشأة بعد السريان بـ7,500 هللة

#### Scenario: Non-ops attempts to publish

- **WHEN** يحاول host_owner أو partner_admin أو worker نشر سعر
- **THEN** يُرفض الطلب ولا يتغيّر أي سعر

### Requirement: A no-show is made right within two hours or credited in full

يجب أن يلغي النظام (SHALL) المهمة بلا رسم حين لا يصل أي عامل خلال ساعتين من بداية نافذتها، وأن يضيف لرصيد المضيف المسبق سعر المهمة كاملاً، وأن يُخبر المضيف وops. ومن يصل خلال ساعتين (بما فيها الحد) يمنع الضمان.

#### Scenario: Backup worker arrives inside two hours

- **WHEN** تبدأ النافذة 10:00 ويصل عامل الاحتياطي 11:30
- **THEN** تُنفَّذ المهمة وتُحاسَب عادياً ولا يُضاف رصيد

#### Scenario: Nobody arrives in two hours

- **WHEN** تبدأ النافذة 10:00 ولا يصل أحد حتى 12:00 وسعر المهمة 7,000 هللة
- **THEN** تُلغى المهمة بلا أي رسم على المضيف
- **AND** يُضاف لرصيد المضيف 7,000 هللة (70.00 ر.س)
- **AND** يُخبَر المضيف وops

#### Scenario: Arrival exactly at two hours

- **WHEN** يصل العامل 12:00 بالضبط
- **THEN** لا يُفعَّل الضمان

### Requirement: Weekly invoicing closes on Sunday and runs on Monday morning, Riyadh time

يجب أن يغلق النظام (SHALL) أسبوع الفوترة (اثنين إلى أحد بتوقيت الرياض) ويصدر فواتيره الاثنين 05:00 صباحاً؛ وما صار قابلاً للفوترة بعد التشغيل يذهب لفاتورة الأسبوع التالي، وإعادة تشغيل المهمة لا تكرّر فاتورة.

#### Scenario: Verified before the week ends

- **WHEN** تصير مهمة `verified` الأحد 23:50
- **THEN** تظهر في فاتورة ذلك الأسبوع الصادرة الاثنين 05:00

#### Scenario: Verified after the week closes

- **WHEN** تصير مهمة `verified` الاثنين 06:00
- **THEN** تظهر في فاتورة الأسبوع التالي

#### Scenario: Run repeated

- **WHEN** يُعاد تشغيل مهمة الإصدار بعد نجاحها
- **THEN** لا تتكرر فاتورة ولا يُستهلك رقم

### Requirement: Every invoice and credit note carries a QR code with the five required tax fields

يجب أن يضمّن النظام (SHALL) في كل فاتورة وإشعار دائن رمز QR يحمل بالضبط: اسم البائع، رقمه الضريبي، وقت الإصدار، الإجمالي شاملاً الضريبة، ومبلغ الضريبة.

#### Scenario: Invoice QR

- **WHEN** تُصدر فاتورة بإجمالي 24,000 هللة الاثنين 2026-11-02 05:00 بتوقيت الرياض
- **THEN** يفك قارئ الـQR: اسم البائع، رقمه الضريبي، 2026-11-02T02:00:00Z، «240.00»، «31.30»

#### Scenario: Credit note QR

- **WHEN** يصدر إشعار دائن بـ2,500 هللة
- **THEN** يحمل QR الإجمالي «25.00» والضريبة «3.26»

### Requirement: No tax document is issued without the seller's tax identity

يجب أن يرفض النظام (SHALL NOT) إصدار أي فاتورة أو إشعار دائن إن غاب اسم البائع القانوني أو رقمه الضريبي، وأن ينبّه ops بذلك، وتبقى الرسوم منتظرة دون فقدان.

#### Scenario: Seller number missing at the weekly run

- **WHEN** يعمل الإصدار الأسبوعي والرقم الضريبي للبائع غير مُهيَّأ
- **THEN** لا تصدر أي فاتورة ولا يُستهلك رقم
- **AND** يُنبَّه ops، وتبقى الرسوم لتُصدَر في أول تشغيل بعد التهيئة

### Requirement: Every issued invoice and credit note has a stable Arabic PDF

يجب أن يوفّر النظام (SHALL) لكل فاتورة وإشعار دائن مُصدَر ملف PDF عربياً من اليمين لليسار يعرض الرقم وتاريخ الإصدار وبيانات البائع والمشتري والبنود والصافي والضريبة والإجمالي ورمز QR، ويبقى الملف نفسه عند كل تنزيل.

#### Scenario: Host downloads twice

- **WHEN** ينزّل المضيف PDF فاتورته مرتين في يومين
- **THEN** يتطابق الملفان بايتاً ببايت

#### Scenario: PDF is not ready yet

- **WHEN** يفتح المضيف فاتورة صدرت قبل لحظات ولم يكتمل ملفها
- **THEN** يرى «جارٍ تجهيز الملف» لا خطأ

#### Scenario: Another host's document

- **WHEN** يطلب host_owner ملف فاتورة تخص مؤسسة أخرى
- **THEN** يُرفض الطلب ولا يُكشف وجودها

### Requirement: No role can delete or alter an issued invoice or credit note

يجب أن لا يسمح النظام (SHALL NOT) لأي دور، ومنه ops، بحذف فاتورة أو إشعار دائن مُرقَّم أو تغيير رقمه أو مبالغه أو بنوده أو تاريخه أو QR؛ التصحيح يكون بإشعار دائن فقط.

#### Scenario: Ops tries to delete an issued invoice

- **WHEN** يحاول ops حذف فاتورة صادرة
- **THEN** يُرفض الطلب وتبقى الفاتورة وتسلسلها

#### Scenario: Ops tries to change an issued amount

- **WHEN** يحاول ops تعديل إجمالي فاتورة صادرة أو سطر فيها
- **THEN** يُرفض الطلب ويبقى المبلغ كما صدر

#### Scenario: Correction is needed

- **WHEN** يتبيّن خطأ في مبلغ فاتورة صادرة
- **THEN** يُصحَّح بإشعار دائن مستقل ولا تُمسّ الفاتورة

### Requirement: A credit on a collected charge goes back to the host the way it was paid

يجب أن يعيد النظام (SHALL) مبلغ الإشعار الدائن للمضيف بالوسيلة التي حُصِّل بها الخصم الأصلي: استرجاعاً للبطاقة أو إضافةً للرصيد المسبق، ولا يتوقف الإشعار الدائن على نجاح الاسترجاع.

#### Scenario: Collected by card

- **WHEN** خُصمت 8,500 هللة من البطاقة ثم صدر إشعار دائن بـ2,500 هللة
- **THEN** تُسترجع 2,500 هللة إلى البطاقة

#### Scenario: Collected from balance

- **WHEN** حُصِّلت 8,500 هللة من الرصيد ثم صدر إشعار دائن بـ2,500 هللة
- **THEN** يزيد رصيد المضيف 2,500 هللة

#### Scenario: Provider refund fails

- **WHEN** يفشل استرجاع المزوّد
- **THEN** يبقى الإشعار الدائن قائماً، وتُعاد المحاولة، ويُنبَّه ops إن استمر الفشل

### Requirement: Billing drift is detected every day

يجب أن يفحص النظام (SHALL) يومياً أن إجمالي كل فاتورة صادرة يساوي مجموع بنودها، وأن المبالغ المحصَّلة تساوي ما سُجّل مدفوعاً، وأن يُنبّه ops بأي فرق مهما صغر.

#### Scenario: Everything agrees

- **WHEN** يعمل الفحص اليومي ولا اختلاف
- **THEN** لا تنبيه ويُسجَّل نجاح الفحص

#### Scenario: A one-halala difference

- **WHEN** يختلف إجمالي فاتورة عن مجموع بنودها بهللة واحدة
- **THEN** يصل ops تنبيه يسمّي الفاتورة والفرق بالهللة

## MODIFIED Requirements

### Requirement: Host invoices are issued weekly, with a QR code and a sequence that is never deleted or reused

يجب أن يُصدر النظام (SHALL) فاتورة أسبوعية واحدة لكل مؤسسة مضيفة تغطي رسوم الفترة القابلة للفوترة (الزيادة على الباقة، والدفع عند الطلب، والتنظيف العميق، والحقيبة، وغسيل الملاءات، والرسوم الإضافية، ورسمَي الانتظار والإلغاء)، وتحمل كلٌّ منها رمز QR لفاتورة ضريبية مبسّطة ورقم تسلسل يُخصَّص عند الإصدار ولا يُحذف ولا يُعاد ولا يُتخطّى ولا يُعدَّل بعد الإصدار، ويجب ألا يُصدر فاتورة لا بنود فيها.

#### Scenario: A billing week closes with billable charges

- **WHEN** صارت لمؤسسة مضيفة مهمة أو أكثر `verified` خلال أسبوع الفوترة الجاري ولم تكن مشمولة بباقة
- **THEN** تُصدر فاتورة واحدة لتلك المؤسسة عن الأسبوع، برمز QR وأول رقم تسلسل غير مستعمل

#### Scenario: An issued invoice is never edited in place

- **WHEN** يُكتشف خطأ في فاتورة صادرة
- **THEN** لا تُعدَّل الفاتورة ولا تُحذف أبداً، ويتم التصحيح بإشعار دائن فقط (انظر أدناه) مع بقاء سجلّ تسلسلها الأصلي كما هو

#### Scenario: A week with no billable charges

- **WHEN** لا يكون لمؤسسة مضيفة أي رسم قابل للفوترة في الأسبوع
- **THEN** لا تُصدر لها فاتورة ولا يُستهلك رقم تسلسل

#### Scenario: Consecutive numbers

- **WHEN** تصدر فاتورتان لمؤسستين في تشغيل أسبوعي واحد
- **THEN** يكون رقماهما متتاليين دون فجوة حتى لو فشلت محاولة إصدار وأُعيدت

### Requirement: A billing correction is always a credit note against the original invoice, never a retroactive edit

يجب أن يُصدر النظام (SHALL) إشعاراً دائناً برقم تسلسل خاص يُخصَّص عند إصداره كلما وجب تخفيض مبلغ سبق فوترته (كنزاع حُسم بخصم جزئي)، ويجب ألا يغيّر (SHALL NOT) مبلغ الفاتورة الأصلية، حتى حين يُمنح الخصم قبل إصدار تلك الفاتورة.

#### Scenario: A dispute is resolved with a partial deduction

- **WHEN** يحسم ops نزاعاً بخصم جزئي من مهمة سبقت فوترتها
- **THEN** يصدر إشعار دائن بمبلغ الخصم يشير إلى الفاتورة الأصلية
- **AND** يبقى المبلغ المخزَّن للفاتورة الأصلية كما هو

#### Scenario: Credit granted before the invoice is issued

- **WHEN** يمنح ops خصماً بـ2,500 هللة على مهمة لم تصدر فاتورتها الأسبوعية بعد
- **THEN** تصدر الفاتورة لاحقاً بمجموع بنودها كاملاً دون أن يغيّرها الخصم
- **AND** يصدر الإشعار الدائن مباشرة بعد تلك الفاتورة ويشير إليها، فينخفض صافي ما يدين به المضيف بمقدار 2,500 هللة

#### Scenario: A credit larger than what was billed

- **WHEN** يحاول ops خصم مبلغ أكبر من المبلغ المفوتَر لتلك المهمة
- **THEN** يُرفض الطلب ولا يصدر إشعار دائن

### Requirement: Verified tasks are charged to the host's saved card, with two retries before new tasks are blocked

يجب أن يحصّل النظام (SHALL) مبلغ المهمة مرة واحدة عند بلوغها `verified` — من الرصيد المسبق للمضيف إن غطّى المبلغ كاملاً، وإلا من بطاقته المحفوظة (المسجَّلة بـ3DS قبل تشغيل أول مهمة) — وعند فشل البطاقة يعيد المحاولة بعد 24 ساعة وبعد 72 ساعة من المحاولة الأولى، وبعد الفشل الثالث يوقف إنشاء مهام جديدة لوحدات المضيف إلى أن يُحصَّل المبلغ المستحق. ويسري السلّم نفسه على كل أنواع الرفض، صلبةً كانت أم مؤقتة.

#### Scenario: Card charge succeeds on first attempt

- **WHEN** تبلغ مهمة `verified` ويُخصم مبلغها من البطاقة المحفوظة بنجاح
- **THEN** يُعلَّم سجلّ الدفع/الفاتورة المقابل مدفوعاً

#### Scenario: First charge attempt fails

- **WHEN** تفشل محاولة الخصم الأولى
- **THEN** تُجدوَل محاولة بعد 24 ساعة ولا يُفرض إيقاف المهام الجديدة بعد

#### Scenario: Second attempt fails

- **WHEN** تفشل محاولة الـ24 ساعة أيضاً
- **THEN** تُجدوَل محاولة أخيرة بعد 72 ساعة من المحاولة الأولى ولا يُفرض الإيقاف بعد

#### Scenario: Third consecutive attempt fails

- **WHEN** يفشل الخصم في المحاولة الأصلية وفي محاولة الـ24 ساعة وفي محاولة الـ72 ساعة
- **THEN** يُوقف إنشاء المهام الجديدة لوحدات ذلك المضيف إلى أن تُحدَّث البطاقة أو يغطي الرصيد المسبق المبلغ المستحق
- **AND** لا تُلغى المهام المجدولة أو الجارية بسبب هذا الإيقاف

#### Scenario: A retry succeeds

- **WHEN** تنجح إحدى المحاولات اللاحقة بعد فشل سابق
- **THEN** يُسجَّل المبلغ محصَّلاً مرة واحدة ولا تجري محاولات أخرى

#### Scenario: A hard decline follows the same ladder

- **WHEN** يرفض المصدِر البطاقة رفضاً صلباً (كبطاقة منتهية أو مفقودة)
- **THEN** تسري المحاولات الثلاث بالمواعيد نفسها دون استثناء

### Requirement: A late cancellation is priced according to a fixed ladder

يجب أن يسعّر النظام (SHALL) إلغاء الحجز بسلّم ثابت: مجاناً حين يكون الإلغاء قبل بداية نافذة المهمة بأكثر من 24 ساعة؛ ورسم 2,500 هللة (لا يتجاوز سعر المهمة) حين يكون قبلها بـ24 ساعة أو أقل وبأكثر من ساعتين؛ وسعر المهمة كاملاً حين يكون خلال ساعتين من بداية النافذة أو بعد أن يضغط العامل «في الطريق»؛ ويحصّل الرسم لحظة الإلغاء. ويطبّق النظام السلّم ذاته في كل مسار يلغي مهمة، ومنه إلغاء ops.

#### Scenario: Cancellation well in advance

- **WHEN** يُلغى حجز مرتبط بمهمة لم تبدأ قبل بداية نافذتها بأكثر من 24 ساعة
- **THEN** لا يُحصَّل أي رسم إلغاء

#### Scenario: Cancellation after the worker is en route

- **WHEN** يُلغى حجز بعد أن ضغط عامل مهمته «في الطريق»
- **THEN** تُحاسَب المهمة بسعرها كاملاً كأنها اكتملت

#### Scenario: Cancellation inside 24 hours

- **WHEN** يلغي مضيف مهمة بـ7,000 هللة قبل بداية نافذتها بـ10 ساعات
- **THEN** يُحصَّل رسم 2,500 هللة (25.00 ر.س)

#### Scenario: Cancellation within two hours

- **WHEN** يلغي مضيف مهمة بـ7,000 هللة قبل بداية نافذتها بـ90 دقيقة
- **THEN** يُحصَّل السعر كاملاً 7,000 هللة (70.00 ر.س)

#### Scenario: Ladder boundaries

- **WHEN** تُلغى مهمة قبل بداية نافذتها بـ24 ساعة بالضبط ومهمة أخرى قبلها بساعتين بالضبط
- **THEN** تُحاسَب الأولى بـ2,500 هللة والثانية بسعرها كاملاً

#### Scenario: The host sees the fee before confirming

- **WHEN** يفتح المضيف (host_owner) شاشة تأكيد إلغاء مهمة
- **THEN** يُعرض الرسم الذي سيُحصَّل بالريال قبل أن يؤكد

#### Scenario: The fee is collected like any charge

- **WHEN** يستحق رسم إلغاء وتفشل البطاقة
- **THEN** تسري عليه محاولتا الـ24 والـ72 ساعة وقاعدة الإيقاف نفسها

#### Scenario: Ops cancels on the host's behalf

- **WHEN** يلغي ops مهمة نيابة عن المضيف قبل نافذتها بـ10 ساعات
- **THEN** يُحاسَب المضيف بالسلّم نفسه (2,500 هللة) لا بسلّم آخر
