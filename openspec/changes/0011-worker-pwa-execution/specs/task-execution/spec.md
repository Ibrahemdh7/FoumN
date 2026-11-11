## ADDED Requirements

### Requirement: The worker's steps follow a fixed order and an applicable step cannot be skipped

يجب على النظام (SHALL) أن يعرض للـ`worker` خطوات المهمة شاشةً شاشة بهذا الترتيب: في الطريق، وصلت، صور قبل، قائمة التحقق، الملاءات، الحقيبة، نقطة فحص المشاكل، صور بعد، الإنهاء؛ وألا (SHALL NOT) يتيح الوصول إلى خطوة لاحقة وفي السابقة المنطبقة بند ناقص؛ وألا يحذف خطوة إلا حين لا تنطبق على المهمة (لا ملاءات حين `linen_mode` يساوي `none`، ولا حقيبة حين لا حقيبة مُسندة).

#### Scenario: Worker tries to reach "after photos" straight from "before photos"

- **WHEN** عامل أكمل صور قبل ففتح خطوة صور بعد برابط محفوظ أو بزر الرجوع قبل إنهاء قائمة التحقق
- **THEN** يُعاد إلى خطوة قائمة التحقق مع إظهار البنود الناقصة
- **AND** لا يضيع شيء مما التقطه أو أشّر عليه

#### Scenario: A unit without linen work and without a kit

- **WHEN** عامل يفتح مهمة وحدةٍ `linen_mode` فيها `none` ولا حقيبة مُسندة إليها
- **THEN** لا تظهر خطوتا الملاءات والحقيبة، ويعدّ مؤشر التقدم الخطوات المنطبقة وحدها
- **AND** تقود قائمة التحقق مباشرة إلى نقطة فحص المشاكل

#### Scenario: Worker goes back to an earlier step

- **WHEN** عامل في خطوة قائمة التحقق يرجع إلى صور قبل
- **THEN** تُعرض الصور الملتقطة ويستطيع إضافة صور أو إعادة التقاطها ما دامت المهمة جارية
- **AND** تبقى تأشيرات القائمة التي أنجزها

### Requirement: A worker has at most one task in progress at a time

يجب على النظام (SHALL) أن يرفض «في الطريق» لمهمة ما دامت مهمة أخرى مُسندة للعامل نفسه في حالة `en_route` أو `in_progress`، وأن يعرض تلك المهمة الأخرى أولاً في قائمة العامل بإجراء «متابعة» واضح، وألا (SHALL NOT) يحسب المهمة `completed` مع `pending_upload` مهمةً جارية.

#### Scenario: Worker presses "on my way" for a second task while the first is still open

- **WHEN** عامل مهمته من 12:00 إلى 16:00 في حالة `in_progress` يضغط «في الطريق» لمهمة 17:00–20:00 عند 15:10 بتوقيت الرياض
- **THEN** تبقى المهمة الثانية `accepted` ويُعرض له الطريق إلى مهمة 12:00 بإجراء «متابعة»
- **AND** يشرح الرفض بلغة العامل أن عليه إنهاء المهمة الأولى أولاً

#### Scenario: First task is finished but its photos are still uploading

- **WHEN** كانت مهمة العامل الأولى `completed` مع `pending_upload` فضغط «في الطريق» للثانية
- **THEN** تصير المهمة الثانية `en_route`
- **AND** يستمر رفع صور الأولى في خلفية التطبيق المفتوح

### Requirement: "On my way" becomes available 30 minutes before the window and shows when it will

يجب على النظام (SHALL) أن يتيح للـ`worker` المُسنَد إجراء «في الطريق» ابتداءً من 30 دقيقة قبل فتح نافذة المهمة، وأن يعرض قبل ذلك اللحظة التي يُفتح فيها بدل زر معطّل بلا تفسير.

#### Scenario: Worker opens the task three hours before the window

- **WHEN** عامل يفتح مهمة تبدأ نافذتها 12:00 بتوقيت الرياض وذلك عند 09:00 من اليوم نفسه
- **THEN** يظهر إجراء «في الطريق» غير متاح بأيقونة ونص «متاح من 11:30»
- **AND** يكون العنوان والنافذة ظاهرين من الآن

#### Scenario: Worker opens the task 20 minutes before the window

- **WHEN** يضغط العامل نفسه «في الطريق» عند 11:40 بتوقيت الرياض
- **THEN** تصير المهمة `en_route` ويسجّل النظام الحدث بالوقت الذي استلمه فيه

### Requirement: Arriving and revealing the access code are one action that needs a connection, and a refusal always offers a next step

يجب على النظام (SHALL) أن يعامل «وصلت» وكشف كود الدخول فعلاً واحداً لا يكتمل إلا باتصال، وألا (SHALL NOT) يسجّل وصولاً على الجهاز وحده لإرساله لاحقاً، وأن يخبر العامل بالسبب المحدد حين يتعذّر الكشف مع عرض إعادة المحاولة وتبليغ «لا أستطيع الدخول» والاتصال بالعمليات.

#### Scenario: Worker presses "arrived" inside the window with a connection

- **WHEN** عامل مُسنَد مهمته `en_route` يضغط «وصلت» عند 11:15 بتوقيت الرياض لنافذة 11:00–15:00 وبحوزته اتصال سليم
- **THEN** يُسجَّل الوصول ويظهر الكود بأرقام كبيرة تُقرأ من اليسار إلى اليمين في كل اللغات، ويُعرض الانتقال إلى الخطوة التالية
- **AND** تُسجَّل قراءة الكود باسم العامل

#### Scenario: Worker presses "arrived" with no connection

- **WHEN** عامل يضغط «وصلت» عند الباب والجوال بلا اتصال
- **THEN** لا يُسجَّل وصول ولا يظهر كود
- **AND** تذكر الشاشة أن الاتصال مطلوب، وتعرض «حاول مجدداً» و«لا أستطيع الدخول» و«اتصل بالعمليات»، وتُبقي كل ما عداها في المهمة سليماً

#### Scenario: The system refuses the reveal

- **WHEN** عامل يضغط «وصلت» عند 16:20 بتوقيت الرياض لمهمة أُغلقت نافذتها عند 15:00
- **THEN** لا يظهر الكود ويرى العامل سبب الرفض «خارج نافذة المهمة» بلغته
- **AND** تعرض الشاشة تبليغ «لا أستطيع الدخول» والاتصال بالعمليات، ولا تعرض خطأً مجرداً

### Requirement: A worker who cannot get in reaches that report with one tap from any active step, and unresolved access is escalated after 30 minutes

يجب على النظام (SHALL) أن يُبقي تبليغ «لا أستطيع الدخول» على بُعد لمسة واحدة في كل شاشة خطوة لمهمة جارية، وأن يسجّله دون أن يُسقط شيئاً مما أنجزه العامل، وأن يصعّده إلى العمليات والمضيف إن لم يُحلّ الدخول خلال 30 دقيقة من التبليغ.

#### Scenario: Worker reports it from the middle of the checklist

- **WHEN** عامل أشّر 3 من 9 بنود في القائمة ثم يضغط زر المساعدة ويختار «لا أستطيع الدخول»
- **THEN** يُسجَّل التبليغ ويُنبَّه المضيف والعمليات
- **AND** يعود العامل إلى القائمة نفسها وتأشيراته الثلاث سليمة

#### Scenario: Access is still unresolved after 30 minutes

- **WHEN** مضت 30 دقيقة على تبليغ «لا أستطيع الدخول» دون كشف كود ناجح ودون حلّ من العمليات
- **THEN** يُنبَّه المضيف والعمليات مرة أخرى بأن التبليغ لم يُحلّ
- **AND** تُظهر شاشة العامل أن العمليات نُبِّهت وتعرض الاتصال بها

#### Scenario: Access is resolved before 30 minutes

- **WHEN** يضغط العامل «دخلت» بعد 12 دقيقة من التبليغ
- **THEN** لا يُرسل أي تصعيد ويُعلَّم التبليغ محلولاً
- **AND** يتابع العامل من الخطوة التي كان فيها عند التبليغ

### Requirement: Required photo counts come from the task's checklist and are identical everywhere they are checked

يجب على النظام (SHALL) أن يشتق عدد صور «قبل» و«بعد» المطلوبة وصورة الحقيبة من قائمة التحقق المحلولة للمهمة (قالب نوع الوحدة معدَّلاً بتجاوزات الوحدة)، وأن يعرض للعامل الأعداد نفسها التي يفرضها عند الإنهاء، وأن يستعمل الأعداد نفسها ليقرر متى تكتمل المجموعة المرفوعة.

#### Scenario: Unit with three rooms that require a before photo

- **WHEN** عامل يفتح مهمة قائمتها المحلولة فيها ثلاث غرف تتطلب صورة `before`
- **THEN** تطلب خطوة صور قبل 3 صور وتعرض التقدم «0 / 3»
- **AND** لا يستطيع المتابعة إلى القائمة بأقل من 3

#### Scenario: A unit override removes one room

- **WHEN** يحذف تجاوز الوحدة الشرفة من القائمة وكانت الشرفة إحدى غرف صور قبل الثلاث
- **THEN** تطلب خطوة صور قبل صورتين
- **AND** يستعمل فحص الإنهاء وفحص اكتمال الرفع الرقم 2 نفسه

#### Scenario: The task has a kit assigned

- **WHEN** عامل يفتح مهمة لها حقيبة مُسندة
- **THEN** تشترط خطوة الحقيبة صورة حقيبة واحدة بالضبط قبل اكتمالها
- **AND** لا تظهر شروط صورة الحقيبة في مهمة بلا حقيبة

### Requirement: Photos are reduced on the device and stripped of location data before they are kept

يجب على النظام (SHALL) أن يصغّر كل صورة ملتقطة على جهاز العامل قبل حفظها أو إرسالها إلى 1280 بكسل كحد أقصى لأطول ضلع، مستهدفاً 300 كيلوبايت ولا يحتفظ بما يتجاوز 600 كيلوبايت، وأن يبقي الصورة معتدلة الاتجاه، وأن يزيل من الملف المحفوظ كل بيانات الموقع والجهاز.

#### Scenario: A 12-megapixel photo with GPS metadata

- **WHEN** عامل يلتقط صورة 4 ميغابايت بالوضع الطولي تحمل بياناتها إحداثيات GPS
- **THEN** تُحفظ الصورة معتدلة الاتجاه وأطول ضلع فيها لا يتجاوز 1280 بكسل وحجمها لا يتجاوز 600 كيلوبايت
- **AND** لا يحمل الملف المحفوظ أي بيانات موقع

#### Scenario: The device cannot reduce the photo

- **WHEN** ينفد من الجوال الذاكرة أثناء تصغير صورة
- **THEN** يُطلب من العامل بلغته أن يلتقط تلك الصورة من جديد
- **AND** لا تُحتسب الصورة ضمن العدد المطلوب ولا يُمنع العامل من أي فعل آخر

### Requirement: A captured photo is never lost silently

يجب على النظام (SHALL) ألا (SHALL NOT) يحتسب صورة في خطوة إلا بعد كتابتها في تخزين الجهاز، وأن يعيد حساب كل عدّاد صور مما هو مخزَّن فعلاً كلما فُتحت شاشة، وأن يخبر العامل برسالة محددة وإجراء تالٍ حين يمتلئ التخزين أو لا تنجو صورة من الالتقاط.

#### Scenario: The phone closes the app while the camera is open

- **WHEN** يغلق نظام التشغيل التطبيق لضيق الذاكرة والكاميرا مفتوحة ثم يعود العامل إلى خطوة صور قبل
- **THEN** تعرض الخطوة عدد الصور المخزَّنة فعلاً قبل فتح الكاميرا
- **AND** تنبّه ملاحظة العامل إلى أن آخر صورة قد تحتاج إعادة

#### Scenario: The device is almost out of storage

- **WHEN** يبقى في الجوال أقل من 50 ميغابايت وهو يلتقط صوراً
- **THEN** يرى العامل تحذير تخزين بإجراء «ارفع الآن» ويواصل الالتقاط
- **AND** إن تعذّر حفظ صورة كلياً قيل له أيّ صورة وعُرض عليه إعادة المحاولة والاتصال بالشركة

### Requirement: Every step after arrival keeps working with no connection, and completion reaches the system before the photos do

يجب على النظام (SHALL) أن يمكّن العامل من إكمال كل خطوة بعد «وصلت» بلا اتصال بحفظ كل فعل على الجهاز أولاً ثم إرساله لاحقاً بالترتيب الذي جرى به، وأن يرسل الأفعال المسجَّلة قبل الصور المنتظرة حين يعود الاتصال، وألا (SHALL NOT) يجعل العامل ينتظر الشبكة ليبلغ الخطوة التالية.

#### Scenario: The worker loses the connection during the checklist

- **WHEN** ينقطع الاتصال بينما عامل يؤشّر بنود القائمة ويلتقط صورة الحقيبة
- **THEN** يُقبل كل تأشير والصورة فوراً وينتقل العامل إلى الخطوة التالية
- **AND** يبيّن مؤشر واضح بأيقونة أن الإرسال ينتظر الاتصال

#### Scenario: The worker finishes in a basement with no signal

- **WHEN** عامل يضغط «إنهاء» وقد اكتملت كل المطلوبات والجوال بلا اتصال
- **THEN** يرى شاشة الإنهاء فوراً بعلامة «بانتظار الإرسال»
- **AND** حين يعود الاتصال يصل الإنهاء إلى النظام أولاً ثم تُرفع الصور

#### Scenario: An action is refused when it is finally sent

- **WHEN** يصل فعل محفوظ إلى النظام بعد أن ألغت العمليات المهمة
- **THEN** يُعرض للعامل أيّ فعل رُفض وسبب الرفض، والاتصال بالشركة خطوةً تالية
- **AND** تبقى الصور الملتقطة لتلك المهمة محفوظة ومُرسَلة

### Requirement: Reopening the app resumes the task exactly where it stopped

يجب على النظام (SHALL) أن يعيد العامل إلى المهمة والخطوة نفسيهما بالتأشيرات والأعداد والعناصر المنتظرة نفسها بعد إغلاق التطبيق أو إعادة تشغيل الجوال أو تغيّر حالة الاتصال، وأن يستأنف إرسال العناصر المنتظرة تلقائياً كلما كان التطبيق مفتوحاً وبه اتصال.

#### Scenario: App is closed in the middle of the checklist

- **WHEN** يغلق عامل التطبيق وقد أشّر 5 من 12 بنداً ثم يفتحه بعد ساعة
- **THEN** تُفتح المهمة نفسها على القائمة والبنود الخمسة نفسها مؤشَّرة
- **AND** تُظهر قائمة المهام تلك المهمة على أنها المهمة التي يتابعها

#### Scenario: Phone restarts with photos still waiting

- **WHEN** يعيد عامل تشغيل جواله وفيه 6 صور بانتظار الرفع ثم يفتح التطبيق باتصال سليم
- **THEN** تستأنف الصور الست رفعها دون أي فعل من العامل
- **AND** يرى العامل العدّاد ينقص

#### Scenario: The phone's storage was cleared by the operating system

- **WHEN** يفتح عامل التطبيق فيجد أن 4 صور ينتظرها النظام لم تعد على الجوال
- **THEN** يُخبَر العامل بعدد الصور التي لم توجد ويُعرض عليه الاتصال بالشركة
- **AND** تبقى المهمة `pending_upload` ويُنبَّه الشريك بقاعدة الساعتين المعتادة

### Requirement: The pending-upload mark is decided by the system from what has actually been received

يجب على النظام (SHALL) أن يضبط `pending_upload` عند الإنهاء مما استلمه فعلاً من الصور مقابل الأعداد المطلوبة، وأن يتجاهل أي ادعاء من الجهاز باكتمال الرفع، وأن يمسح العلامة تلقائياً دون أن يغيّر أي حقل آخر في المهمة حين تُستلَم كل الصور المطلوبة.

#### Scenario: Device claims everything is uploaded but 2 photos are missing

- **WHEN** يصل إنهاء لمهمة صُرِّح بصورها المطلوبة وما زالت صورتان منها غير مستلَمتين
- **THEN** تصير المهمة `completed` مع `pending_upload` تساوي true
- **AND** يُنبَّه المضيف بالإكمال فوراً

#### Scenario: The last photo arrives

- **WHEN** تُستلَم آخر صورة مطلوبة ناقصة لمهمة `pending_upload`
- **THEN** تصير `pending_upload` تساوي false ويُسجَّل الحدث
- **AND** لا تتغير حالة المهمة ولا أي حقل آخر فيها

#### Scenario: Finish arrives with required photos never captured

- **WHEN** يصل إنهاء محفوظ لمهمة لم يُصرَّح قط بصور «بعد» المطلوبة فيها
- **THEN** يُرفض الإنهاء وتبقى المهمة `in_progress`
- **AND** يرى العامل الصور الناقصة عند فتح التطبيق في المرة التالية

### Requirement: The worker always sees what is still waiting to upload, and a stuck upload offers a next step

يجب على النظام (SHALL) أن يُظهر للعامل في قائمة المهام وشاشة الإنهاء عدد الصور المرفوعة من مجموع كل مهمة، وأن يتيح له مغادرة الشاشة أو التطبيق في أي وقت دون أن يفقد شيئاً، وأن يذكر السبب ويعرض إعادة المحاولة والاتصال بالشركة حين يتكرر فشل الرفع بدل دوّامة بلا نهاية.

#### Scenario: Worker finishes with 3 of 14 photos waiting

- **WHEN** ينهي عامل مهمة وقد رُفعت 11 صورة وبقيت 3
- **THEN** تعرض شاشة الإنهاء «11 من 14» بشريط تقدم وإجراء «العودة إلى مهامي» مفعّل دائماً
- **AND** تُظهر قائمة المهام المهمة بعلامة «بانتظار الرفع» حتى تُستلَم آخر صورة

#### Scenario: Uploads fail repeatedly

- **WHEN** تفشل الصورة نفسها في الرفع خمس مرات متتالية
- **THEN** يرى العامل أن الاتصال هو السبب الأرجح مع إجراءي «حاول مجدداً» و«اتصل بالشركة»
- **AND** تواصل بقية الصور الرفع

#### Scenario: iPhone worker leaves the app

- **WHEN** ينهي عامل على آيفون مهمة وبقيت صور بانتظار الرفع ثم ينتقل إلى تطبيق آخر
- **THEN** تكون شاشة الإنهاء قد أخبرته بأيقونة وعبارة قصيرة أن يفتح التطبيق مجدداً باتصال جيد لإتمام الرفع
- **AND** تبقى المهمة `completed` مع `pending_upload` حتى يُفتح التطبيق مرة أخرى

### Requirement: The partner is alerted once when uploads stay stuck for two hours

يجب على النظام (SHALL) أن ينبّه الشريك صاحب الإسناد مرة واحدة بالضبط حين تبقى مهمة `pending_upload` أكثر من ساعتين بعد اكتمالها، مسمّياً المهمة والعامل وعدد الصور الناقصة.

#### Scenario: Two hours pass with 3 photos missing

- **WHEN** مهمة اكتملت عند 13:10 بتوقيت الرياض ما زالت `pending_upload` وينقصها 3 صور عند 15:11
- **THEN** يتلقى الشريك تنبيهاً واحداً يسمّي المهمة والعامل والصور الثلاث الناقصة
- **AND** لا تُرسل الفحوص اللاحقة تنبيهاً ثانياً لها

#### Scenario: Uploads complete just before the deadline

- **WHEN** تُستلَم آخر صورة عند 15:05 بتوقيت الرياض لمهمة اكتملت عند 13:10
- **THEN** لا يُرسل أي تنبيه إلى الشريك

### Requirement: A worker who has no kit to place says so with one tap, and no kit is deducted

يجب على النظام (SHALL) أن يتيح للعامل تسجيل أن الحقيبة المُسندة تعذّر وضعها بأيقونة ودون كتابة، وأن لا (SHALL NOT) يخصم تلك الحقيبة بعدها من مخزون الشريك لتلك المهمة، وأن يبلّغ الشريك والعمليات ليُصحَّح احتساب الحقيبة.

#### Scenario: Kit is missing from the van

- **WHEN** عامل في خطوة الحقيبة يضغط «لا حقيبة متاحة» لمهمة لها حقيبة مُسندة
- **THEN** تكتمل الخطوة دون صورة حقيبة وتُعلَّم المهمة بأن لا حقيبة وُضعت
- **AND** يُنبَّه الشريك والعمليات

#### Scenario: Kit placed and photographed

- **WHEN** يصوّر عامل الحقيبة في مكانها ويؤكّد وضعها في خطوة الحقيبة ثم ينهي المهمة
- **THEN** تُخصم الحقيبة مرة واحدة من مخزون الشريك لحظة التأكيد
- **AND** لا تُخصم ثانيةً لو أُعيد التأكيد أو أُعيد إرسال الفعل أو أُعيد الإنهاء

### Requirement: Linen is recorded in the step that matches the unit's linen mode and the on-site counter changes once, at completion

يجب على النظام (SHALL) أن يعرض للعامل عدّاداً واحداً للأطقم المستعملة حين يكون `linen_mode` يساوي `host_stock`، وعدّادين (الأطقم الخارجة والأطقم العائدة) حين يساوي `partner_laundry`، وألا يعرض خطوة ملاءات حين يساوي `none`، وأن يغيّر عدّاد الأطقم في الوحدة مرة واحدة عند اكتمال المهمة بعدد الأطقم المسجَّل.

#### Scenario: Host-stock unit with 2 sets used

- **WHEN** يسجّل عامل استعمال طقمين في وحدة فيها 5 أطقم ثم ينهي المهمة
- **THEN** يصير عدّاد الأطقم في الوحدة 3
- **AND** يُنبَّه المضيف إن بلغ العدّاد طقماً واحداً

#### Scenario: Worker changes the count several times before finishing

- **WHEN** يضبط العامل العدد على 3 ثم 1 ثم 2 قبل الإنهاء
- **THEN** ينقص العدّاد بمقدار 2 مرة واحدة عند الاكتمال لا بمقدار 6

#### Scenario: Partner-laundry unit

- **WHEN** يسجّل عامل 3 أطقم خارجة و3 أطقم عائدة في وحدة `linen_mode` فيها `partner_laundry`
- **THEN** يُسجَّل الرقمان على المهمة ولا يتغير عدّاد الأطقم في الوحدة

### Requirement: A guest who is still present pauses the wait, and the worker or the host can resume it

يجب على النظام (SHALL) أن يعرض للعامل حالة انتظار حين يُبلَّغ عن «الضيف موجود»، وأن يتيح له مغادرة الشاشة دون أن يفقد المهمة، وأن يستأنف المهمة من الخطوة نفسها حين يسجّل العامل أو المضيف أن الضيف غادر، مسجّلاً تلك اللحظة بداية جديدة للانتظار في حساب النافذة.

#### Scenario: Worker reports a guest on arrival

- **WHEN** عامل وصل للتو يضغط «الضيف موجود» ويلتقط الصورة المطلوبة
- **THEN** تُعلَّق نافذة المهمة ويُنبَّه المضيف فوراً
- **AND** يرى العامل شاشة انتظار فيها إجراء واحد «الضيف غادر»

#### Scenario: Worker confirms the guest has left

- **WHEN** يضغط العامل «الضيف غادر» عند 12:35 بتوقيت الرياض
- **THEN** تُعاد حساب النافذة من 12:35 ويعود العامل إلى خطوة صور قبل
- **AND** تبقى صورة تبليغ الضيف مرفقة بالمهمة

#### Scenario: Host records that the guest left

- **WHEN** يسجّل المضيف أن الضيف غادر وتطبيق العامل مغلق
- **THEN** تُفتح المهمة عند العامل في المرة التالية وقد انتهى انتظارها فيتابع من خطوة صور قبل

### Requirement: The worker's task list shows today and tomorrow separately, shows unsent work, and opens with the last known data when offline

يجب على النظام (SHALL) أن يعرض للـ`worker` المُسنَد مهام اليوم وغد في مجموعتين مع الوحدة والنافذة والحالة، وأن يعلّم كل مهمة فيها عمل لم يُرسَل، وأن يُبقي المهمة الجارية أولاً، وأن يُفتح بآخر قائمة استلمها حين لا اتصال مع علامة بوقت تلك القائمة.

#### Scenario: Worker opens the list on a good connection

- **WHEN** يفتح عامل القائمة وله مهمة اليوم 12:00–16:00 ومهمة غداً
- **THEN** تظهر المهمتان في مجموعتين منفصلتين وحالة كل منهما بأيقونة ونص
- **AND** تُجهَّز تفاصيل المهمتين على الجهاز للاستعمال بلا اتصال

#### Scenario: Worker opens the list with no connection

- **WHEN** يفتح عامل التطبيق في مكان بلا إشارة وقد رأى القائمة عند 08:05 بتوقيت الرياض
- **THEN** تظهر القائمة نفسها مع ملاحظة «آخر تحديث 08:05»
- **AND** يستطيع فتح أي مهمة جُهِّزت تفاصيلها

#### Scenario: Worker has nothing assigned

- **WHEN** يفتح عامل بلا مهام اليوم أو غداً القائمة
- **THEN** تقول حالة فارغة مرسومة إن لا عمل الآن وتبيّن أين ستظهر المهمة القادمة

### Requirement: The worker can switch between Arabic, English and Urdu at any moment without losing anything

يجب على النظام (SHALL) أن يقدّم كل شاشة في تطبيق العامل بالعربية والإنجليزية والأردية بنص نهائي في الثلاث، وأن يعرض الأردية بالخط النسخي، وأن يبدأ بلغة العامل المضبوطة، وأن يُبقي المهمة والخطوة والتأشيرات والأعداد والعناصر المنتظرة كما هي عند تبديل اللغة.

#### Scenario: Switch to Urdu in the middle of the checklist

- **WHEN** يبدّل عامل أشّر بندين من 7 لغته من العربية إلى الأردية
- **THEN** تظهر القائمة نفسها بالأردية بالخط النسخي وبندا التأشير نفسهما مؤشَّران
- **AND** لا تتأثر الصور المنتظرة للرفع

#### Scenario: Worker whose language is Urdu signs in

- **WHEN** يفتح التطبيق عامل لغته المضبوطة الأردية
- **THEN** تُفتح كل شاشة بالأردية دون أن يختارها
- **AND** لا تظهر شاشة بنص بلغة غير المختارة، عدا اسم الوحدة والعنوان كما أدخلهما المضيف

#### Scenario: Checklist item added by the host in Arabic only

- **WHEN** كان لبند أضافه المضيف تسمية عربية فقط وكان العامل يقرأ الأردية
- **THEN** يظهر البند بتسميته العربية وأيقونة عامة
- **AND** يظل بوسع العامل إكماله بلمسة واحدة

### Requirement: Every control is large enough for one thumb at the narrowest supported width and every status carries an icon and text

يجب على النظام (SHALL) أن يجعل كل عنصر قابل للّمس في كل شاشة عامل لا يقل عن 48 بكسل ارتفاعاً وعرضاً، وأن يضع الإجراء الأساسي لكل شاشة في شريط سفلي لا يتراكب مع تنقل الجوال ولا يحجب محتوى، وأن يعمل عند عرض 360 بكسل، وأن يعرض كل حالة وكل إجراء أساسي بأيقونة أولاً ونص بجانبها.

#### Scenario: Narrowest supported phone

- **WHEN** تُعرض أي شاشة عامل على عرض 360 بكسل
- **THEN** لا يقل أي عنصر عن 48 × 48 بكسل ولا يُقصّ نص
- **AND** لا يتراكب الشريط السفلي مع شريط تنقل الجوال ولا مع آخر عنصر فوقه

#### Scenario: Status is never colour alone

- **WHEN** تُعرض مهمة جارية أو بانتظار الرفع أو تحتاج تدخلاً
- **THEN** تظهر كل حالة بأيقونتها وكلمة بلغة العامل
- **AND** تُميَّز الحالة حتى لو أُزيل اللون

### Requirement: Location is requested at most once, only with a clear choice, and refusing changes nothing

يجب على النظام (SHALL) أن يسأل العامل مرة واحدة هل يشارك موقعه بكلمات بسيطة وأيقونة وخيارين متساويي البروز، وأن يُبقي الموقع مطفأً حتى يوافق، وأن يستعمله عند «في الطريق» و«وصلت» و«الإنهاء» فقط، وأن يتيح له سحب الموافقة في أي وقت دون أن تُمنع أي خطوة.

#### Scenario: Worker declines

- **WHEN** يجيب عامل عن سؤال الموقع بـ«لا»
- **THEN** تعمل كل خطوة كما كانت ولا يُرفق أي موقع بأي فعل
- **AND** لا يُعاد السؤال ما لم يشغّل العامل الموقع من الإعدادات

#### Scenario: Worker agrees and then withdraws

- **WHEN** يسحب عامل وافق موافقته قبل المهمة التالية
- **THEN** لا تحمل الأفعال من تلك اللحظة موقعاً
- **AND** تبقى المواقع المسجَّلة سابقاً مرتبطة بالموافقة التي كانت سارية وقتها

### Requirement: The worker app can be installed and opens to the task list even with no connection

يجب على النظام (SHALL) أن يتيح للعامل تثبيت التطبيق على الشاشة الرئيسية للجوال، وأن يعرض التثبيت مرة واحدة بعد أول دخول ناجح بنافذة تقودها الأيقونة ويمكن إغلاقها، وأن يفتح التطبيق المثبَّت على قائمة المهام أو على المهمة الجارية حتى حين لا يكون في الجوال اتصال.

#### Scenario: Android worker is offered installation

- **WHEN** يسجّل عامل على أندرويد دخوله لأول مرة ويبلغ قائمة المهام
- **THEN** تظهر نافذة تثبيت واحدة يمكن إغلاقها بلمسة واحدة
- **AND** لا تعود في الجلسة نفسها بعد إغلاقها

#### Scenario: Installed app opened in a dead zone

- **WHEN** يفتح عامل التطبيق المثبَّت والجوال في وضع الطيران ومهمة جارية
- **THEN** يُفتح التطبيق على المهمة الجارية عند الخطوة التي تُركت عندها
- **AND** يظهر كل النص باللغة والخط الصحيحين دون أي خط مفقود

## MODIFIED Requirements

### Requirement: A worker reports an issue with one icon and one photo, and it reaches the host and ops immediately

يجب على النظام (SHALL) أن يتيح للعامل التبليغ عن مشكلة (ضرر، نقص، اتساخ شديد، الضيف موجود، لا أستطيع الدخول) باختيار أيقونة وإرفاق صورة، وأن يوصل التبليغ إلى المضيف والعمليات دون تأخير ومستقلاً عن حالة اكتمال قائمة التحقق، وأن يوصله في «الضيف موجود» و«لا أستطيع الدخول» لحظة اختيار الأيقونة ويطلب الصورة بعدها دون أن يحبس التبليغ.

#### Scenario: Worker reports damage found before starting

- **WHEN** a worker selects the "damage" issue icon and attaches a photo
  before beginning the checklist
- **THEN** the issue is recorded against the task with the photo
- **AND** the host is notified immediately, so they can pursue their
  protection program if applicable

#### Scenario: Worker reports the guest is still present on arrival

- **WHEN** a worker selects "guest present" after arriving
- **THEN** the task's window is paused and its deadline is recalculated from
  the moment the guest actually leaves
- **AND** a wait exceeding 30 minutes triggers a waiting fee to the host

#### Scenario: Report made with no connection

- **WHEN** يختار عامل «لا أستطيع الدخول» والجوال بلا اتصال
- **THEN** يظهر التبليغ بعلامة «بانتظار الإرسال» ويصل إلى المضيف والعمليات فور عودة الاتصال
- **AND** تعرض الشاشة الاتصال بالعمليات في الأثناء

#### Scenario: Photo requested after the urgent report

- **WHEN** يختار عامل «لا أستطيع الدخول» ولم يلتقط صورة الباب بعد
- **THEN** يُنبَّه المضيف والعمليات دون انتظار الصورة
- **AND** تُرفق الصورة بالتبليغ نفسه حين يلتقطها العامل

#### Scenario: Damage report left without its photo

- **WHEN** يختار عامل «ضرر» ويغادر شاشة المشاكل دون التقاط الصورة
- **THEN** لا يُرسل شيء بعد ويبقى التبليغ مسودة على الجهاز
- **AND** يُذكَّر العامل بالمسودة عند نقطة فحص المشاكل وعند الإنهاء، ويستطيع متابعة الخطوات الأخرى بينهما
