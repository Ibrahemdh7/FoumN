## ADDED Requirements

### Requirement: An upload link is issued per declared photo, only to the assigned worker, and only while the task accepts photos

يجب على النظام (SHALL) ألا يصدر رابط رفع صورة إلا بعد التحقق من أن الطالب هو الـ`worker` المُسنَد إلى المهمة، وأن المهمة في حالة `en_route` أو `in_progress` أو `completed` مع `pending_upload`، وأن الصورة صُرِّح بها لتلك المهمة ولم تُستلَم بعد؛ وأن يختار موضع التخزين بنفسه، وأن يسجّل كل طلب مرفوض باسم العامل والمهمة والسبب.

#### Scenario: Assigned worker asks for a link for a declared photo

- **WHEN** يطلب الـ`worker` المُسنَد لمهمة `in_progress` رابط رفع لصورة `before` صرّحت بها المهمة ولم تُستلَم بعد
- **THEN** يُصدَر رابط لتلك الصورة بالضبط
- **AND** يأتي موضع التخزين من النظام لا مما أرسله الجهاز

#### Scenario: A worker asks for a link on a colleague's task

- **WHEN** يطلب `worker` رابط رفع لمهمة مُسندة إلى عامل آخر من الشريك نفسه
- **THEN** لا يُصدَر رابط ويُرفض الطلب على أنه غير موجود
- **AND** يُسجَّل الرفض باسم العامل الطالب والمهمة والسبب

#### Scenario: Task has moved past the point where photos are accepted

- **WHEN** يطلب `worker` رابط رفع لمهمة حالتها `verified` أو `billed` أو `disputed` أو `cancelled`
- **THEN** لا يُصدَر رابط ويُخبَر تطبيق العامل أن المهمة لم تعد تقبل صوراً
- **AND** تبقى الصور المستلَمة للمهمة كما هي

#### Scenario: Link requested for a photo that was already received

- **WHEN** يطلب `worker` رابط رفع لصورة استلمها النظام فعلاً
- **THEN** لا يُصدَر رابط، فلا تُكتب فوق صورة محفوظة أبداً
- **AND** يعلّم تطبيق العامل تلك الصورة مرفوعة

#### Scenario: No link exists at capture time

- **WHEN** صورة التُقطت للتو على الجهاز ولم يُصرَّح بها للنظام بعد
- **THEN** لا يوجد رابط لها
- **AND** يُطلب الرابط حين يوشك الجهاز على إرسال تلك الصورة فقط

### Requirement: Signed links live for minutes and open exactly one object

يجب على النظام (SHALL) أن يجعل رابط الرفع صالحاً 10 دقائق على الأكثر ورابط القراءة 5 دقائق على الأكثر، وأن يربط كل رابط بصورة واحدة وغرض واحد، وأن يجعل جهاز العامل يطلب رابطاً جديداً تلقائياً ودون فعل من العامل حين ينتهي الرابط أو يفشل.

#### Scenario: Upload link used after it expired

- **WHEN** يحاول جهاز إرسال صورة برابط رفع صدر قبل 12 دقيقة
- **THEN** يرفض التخزين الرفع
- **AND** يطلب الجهاز رابطاً جديداً ويعيد إرسال الصورة دون أي فعل من العامل

#### Scenario: An upload link is used for another photo

- **WHEN** يحاول جهاز استعمال رابط رفع صورة لإرسال ملف مختلف
- **THEN** يرفضه التخزين لأن الرابط يفتح كائناً واحداً فقط

#### Scenario: Host opens a report

- **WHEN** يفتح `host_owner` تقرير مهمة تخص مؤسسته عند 14:00 بتوقيت الرياض
- **THEN** تُعرض كل صورة عبر رابط قراءة يتوقف عن العمل قبل 14:05
- **AND** لا يوجد رابط دائم لأي صورة في أي موضع من الصفحة

### Requirement: A photo counts as received only after the system confirms an acceptable file is in storage

يجب على النظام (SHALL) ألا يحتسب صورة مستلَمة إلا بعد أن يتأكد بنفسه أن ملفاً موجود في موضع الصورة، وأنه صورة JPEG، وأن حجمه لا يتجاوز ميغابايت واحداً، وأن يرفض أي ملف غير ذلك، وألا (SHALL NOT) يقبل قول الجهاز إن الرفع نجح.

#### Scenario: Device says it uploaded but nothing is there

- **WHEN** يؤكّد جهاز أن صورة رُفعت بينما لم يبلغ الرفع التخزين
- **THEN** لا يجد النظام ملفاً ولا يحتسب الصورة
- **AND** تبقى المهمة `pending_upload` بسبب تلك الصورة

#### Scenario: A file that is not a photo

- **WHEN** يرسل جهاز ملفاً من نوع آخر، أو صورة JPEG حجمها 3 ميغابايت، إلى موضع صورة
- **THEN** يُرفض الملف ولا يُحتسب
- **AND** يعرض تطبيق العامل الصورة على أنها تحتاج إعادة التقاط

#### Scenario: Confirmation is repeated

- **WHEN** يؤكّد جهاز الصورة المستلَمة نفسها مرتين لأن الجواب الأول ضاع
- **THEN** تُحتسب الصورة مرة واحدة وينجح التأكيد الثاني دون أي تغيير

### Requirement: Photo storage is private and that is proven on every deployment

يجب على النظام (SHALL) أن يُبقي تخزين الصور خاصاً بلا قراءة مجهولة ولا قائمة مجهولة ولا قراءة أو كتابة من أي دور إلا برابط موقّع أو من خادم النظام نفسه، وأن يتحقق عند كل نشر على بيئة حيّة من أن طلباً بلا رابط موقّع لا يستطيع قراءة أي صورة ولا سرد محتويات التخزين.

#### Scenario: Anonymous request for a known photo path

- **WHEN** يطلب طلب بلا أي رابط موقّع صورة في مسار موجود فعلاً
- **THEN** يُرفض الطلب ولا يُعاد أي بايت

#### Scenario: Anonymous listing

- **WHEN** يطلب طلب بلا أي رابط موقّع سرد محتويات تخزين الصور
- **THEN** تكون النتيجة فارغة أو مرفوضة

#### Scenario: The deployment check fails

- **WHEN** يجد فحص النشر أن طلباً مجهولاً يقرأ صورة
- **THEN** يفشل النشر وتبقى النسخة السابقة حيّة

### Requirement: A revealed access code is not kept on the worker's device

يجب على النظام (SHALL) ألا يعرض كود دخول مكشوفاً إلا في الشاشة التي كُشف فيها، وألا (SHALL NOT) يكتبه في أي تخزين يبقى بعد مغادرة تلك الشاشة ولا يضمّنه في أي رسالة، وأن يتطلب كشفاً جديداً مسجَّلاً كلما طلب العامل رؤيته مرة أخرى.

#### Scenario: Worker closes and reopens the app

- **WHEN** يغلق `worker` كشف الكود ثم يفتح التطبيق بعد 20 دقيقة
- **THEN** لا يظهر الكود ويجب على العامل أن يطلبه من جديد
- **AND** يُسجَّل الطلب الجديد قراءةً مستقلة

#### Scenario: Installed app cache inspected

- **WHEN** تُفحص البيانات التي يحتفظ بها التطبيق المثبَّت على الجوال للعمل بلا اتصال بعد كشف كود
- **THEN** لا تحتوي على أي كود دخول

### Requirement: Location sent without consent is discarded by the system

يجب على النظام (SHALL) أن يُسقط أي موقع يُرفقه جهاز بفعل في مهمة حين لا تكون للعامل موافقة مسجَّلة في تلك اللحظة، وألا يرفق موقعاً إلا مع مرجع الموافقة التي كانت سارية، وألا (SHALL NOT) يترك للجهاز أن يقرر هل الموافقة موجودة.

#### Scenario: Device sends coordinates for a worker who never consented

- **WHEN** يرسل جهاز موقعاً مع فعل «وصلت» لعامل بلا موافقة مسجَّلة
- **THEN** يُسجَّل الفعل بلا أي موقع
- **AND** لا يظهر أي خطأ للعامل

#### Scenario: Worker has consented

- **WHEN** ينهي `worker` له موافقة مسجَّلة مهمة ويرسل جهازه موقعاً
- **THEN** يُرفق الموقع بسجل الإنهاء مع مرجع تلك الموافقة

#### Scenario: Consent withdrawn before the action

- **WHEN** سحب العامل موافقته أمس ويصل اليوم «في الطريق» من جهاز ما زال يحمل إعداداته القديمة
- **THEN** لا يُرفق أي موقع

### Requirement: A worker's private task data does not outlive the worker's session on the device

يجب على النظام (SHALL) أن يزيل من الجوال تفاصيل مهام العامل الذي سجّل خروجه، وأن يُبقي العناصر التي لم تُرسَل بعد وحدها، وأن يخفيها عمّن يفتح التطبيق بعد ذلك، وأن ينبّه العامل قبل الخروج إن بقيت صور غير مرسلة.

#### Scenario: Worker signs out with nothing waiting

- **WHEN** يسجّل `worker` خروجه وقد رُفعت كل الصور
- **THEN** تُزال من الجوال قائمة المهام وتفاصيلها ومصغّرات الصور المحفوظة للعمل بلا اتصال
- **AND** لا يرى من يفتح التطبيق بعده غير شاشة الدخول

#### Scenario: Worker signs out with unsent photos

- **WHEN** يسجّل `worker` خروجه وبقيت 5 صور بانتظار الرفع
- **THEN** يُنبَّه العامل ويُقال له إن الصور تبقى على الجوال حتى تُرسَل
- **AND** تُرسَل الصور الخمس عند دخول العامل نفسه مرة أخرى ولا يراها أي عامل آخر
