## MODIFIED Requirements

### Requirement: Onboarding a first unit takes under 3 minutes with no password

يجب (SHALL) أن يتيح النظام لمضيف جديد أن يدخل برقم الجوال ورمز OTP (بلا كلمة مرور ولا بريد إلزامي)، وأن يُعدّ وحدته الأولى ويربط تقويمها ويراها «متصلة» خلال 3 دقائق من البدء، وألّا يسأله إلا عمّا لا تعمل الوحدة بدونه وأن يملأ الباقي بقيم افتراضية معقولة.

#### Scenario: Host signs up and connects a unit

- **WHEN** يُدخل مضيف جديد رقم جواله ويتلقى رمز OTP عبر بوابة الرسائل المحلية ويُدخله، ثم يحدّد
  اسم الوحدة وحيّها ونوعها وأوقاتها ووضع الدخول ووضع الملاءات، ويلصق رابط iCal
- **THEN** تظهر الوحدة «متصلة» خلال 30 ثانية من لصق الرابط
- **AND** يمكن إتمام المسار كله من إدخال الجوال حتى «متصل» في أقل من 3 دقائق

#### Scenario: Pending blocks surface once for confirmation

- **WHEN** يحتوي تقويم موصول حديثاً على أحداث حجب
- **THEN** تُعرض على المضيف مرة واحدة للتأكيد ضمن الإعداد الأولي، ولا تتكرر عند كل مزامنة لاحقة

#### Scenario: Only the essentials are required

- **WHEN** ينشئ `host_owner` وحدته الأولى دون أن يلمس وقتَي المغادرة والقدوم ولا وضع الملاءات ولا عدد الأطقم ولا الحقيبة ولا تجاوزات قائمة التحقق
- **THEN** تُنشأ الوحدة بوقت مغادرة 12:00 ووقت قدوم 16:00 وملاءات من مخزون الوحدة نفسها وبلا حقيبة وبلا تجاوزات
- **AND** لا يُلزَم المضيف إلا بالاسم والحيّ والنوع ووضع الدخول (مع كوده حيث يحتاجه الوضع) ورابط التقويم

#### Scenario: A host with their own cleaner finishes inside the same budget

- **WHEN** يُنهي `host_owner` جديد الإعداد بدعوة عامله الخاص برقم جواله بدل اختيار شريك من الشبكة
- **THEN** تظهر الوحدة «متصلة» وتظهر الدعوة «أُرسلت» (مع رابط يمكن نسخه ومشاركته) خلال الدقائق الثلاث نفسها محسوبةً من إدخال الجوال
- **AND** لا تُحتسب خطوة وسيلة الدفع الاختيارية ضمن هذه الدقائق

## ADDED Requirements

### Requirement: Setup is a short ordered sequence that saves as it goes and can be resumed

يجب (SHALL) أن يقود النظام `host_owner` جديداً عبر بيانات الوحدة، ثم الدخول والملاءات والشريك، ثم ربط التقويم، ثم مراجعة الحجوبات المعلّقة (إن وُجدت فقط)، ثم خطوة وسيلة الدفع الاختيارية، ثم ملخص «جاهز»، وأن تبقى الوحدة منشأة من الخطوة الثانية فصاعداً، وأن يتيح له التوقف والاستئناف من أول خطوة ناقصة.

#### Scenario: Steps follow a fixed order

- **WHEN** يبدأ `host_owner` إعداد وحدة
- **THEN** تظهر الخطوات بهذا الترتيب: بيانات الوحدة؛ الدخول والملاءات والشريك؛ ربط التقويم؛ مراجعة الحجوبات إن وُجدت؛ وسيلة الدفع (اختيارية)؛ جاهز
- **AND** يرى المضيف أي خطوة هو فيها وكم بقي

#### Scenario: Host closes the app midway and returns

- **WHEN** يدخل من جديد `host_owner` أنهى الخطوة الثانية ولم يربط أي تقويم
- **THEN** تعرض شاشة الوحدات والشاشة الرئيسية تلك الوحدة بحالة «الإعداد غير مكتمل» مع إجراء واحد يفتح خطوة التقويم مباشرة
- **AND** لا يُطلب منه ثانيةً شيء سبق أن أدخله

#### Scenario: Host abandons before the unit exists

- **WHEN** يغادر `host_owner` أثناء الخطوة الأولى قبل إنشاء الوحدة
- **THEN** لا تظهر له أي وحدة
- **AND** يفتح الإعداد خطوة أولى فارغة، مع استرجاع ما كُتب في الجلسة نفسها حين يتوفر

#### Scenario: The ready summary appears after the first unit only

- **WHEN** يُنهي `host_owner` لديه وحدة واحدة على الأقل إعداد وحدة أخرى
- **THEN** يعود مباشرةً إلى شاشة الوحدات مع تأكيد قصير بدل شاشة «جاهز»
- **AND** تظهر شاشة «جاهز» مرة واحدة فقط، عند أول وحدة

### Requirement: Adding a payment method is offered at the end of setup and can be skipped

يجب (SHALL) أن يعرض النظام على `host_owner` في نهاية إعداد وحدته الأولى إضافة وسيلة دفع، مع بيان أن مهامه لن تُعرض على الشركاء قبلها، وأن يتيح له التخطي والعودة لاحقاً، وألّا تظهر الخطوة لمضيف لديه وسيلة دفع.

#### Scenario: Host adds a payment method now

- **WHEN** يختار `host_owner` إضافة وسيلة الدفع في هذه الخطوة
- **THEN** يُحال إلى مسار حفظ البطاقة الذي يملكه نظام الفوترة، وبعد نجاحه يعود إلى «جاهز»
- **AND** تُعرض مهامه على الشركاء كالمعتاد

#### Scenario: Host skips for now

- **WHEN** يتخطى `host_owner` الخطوة
- **THEN** يصل إلى «جاهز» ويقرأ أن مهامه ستنتظر حتى يضيف وسيلة دفع
- **AND** تبقى في الشاشة الرئيسية للمضيف إشارة واضحة بإجراء واحد لإضافتها

#### Scenario: Host already has a payment method

- **WHEN** يُعدّ `host_owner` وحدة جديدة ولديه وسيلة دفع محفوظة
- **THEN** لا تظهر خطوة وسيلة الدفع

### Requirement: A host sees and edits only their own organization's units

يجب (SHALL) ألا يعرض النظام لـ`host_owner` إلا وحدات مؤسسته، وأن يرفض أي محاولة لقراءة وحدة مؤسسة أخرى أو تعديلها مهما كانت طريقة حصوله على معرّفها.

#### Scenario: Host opens a unit of another organization

- **WHEN** يطلب `host_owner` إعدادات وحدة تتبع مؤسسة أخرى
- **THEN** يجيب النظام كأن الوحدة غير موجودة
- **AND** لا يُكشف أي شيء عنها

#### Scenario: Host tampers with the unit identifier on save

- **WHEN** يرسل `host_owner` تعديلاً بمعرّف وحدة تتبع مؤسسة أخرى
- **THEN** يُرفض التعديل ولا يُكتب شيء

### Requirement: A calendar link is validated before the unit shows "connected"

يجب (SHALL) أن يفحص النظام رابط التقويم الملصوق شكلاً ووصولاً ومحتوىً قبل أن يعلن الوحدة «متصلة»، وأن يخبر `host_owner` بلغة بسيطة ما الخلل، وألّا يعرض الرابط المحفوظ كاملاً بعد ذلك أبداً.

#### Scenario: A valid Airbnb link is pasted

- **WHEN** يلصق `host_owner` رابط تصدير تقويم Airbnb ويؤكد
- **THEN** يجلبه النظام مرة واحدة فيجد حجوزات ويعرض «متصل» مع عدد الحجوزات وتاريخ أولها وآخرها
- **AND** تُعرف المنصة من الرابط دون أن يختارها المضيف

#### Scenario: The pasted text is not a calendar export link

- **WHEN** يلصق `host_owner` عنوان صفحة ويب عادية (كصفحة الإعلان) بدل رابط تصدير التقويم
- **THEN** يشرح النظام أن هذا عنوان إعلان لا رابط تقويم ويعرض الدليل المصوّر للمنصة المختارة
- **AND** لا يُحفظ أي اتصال

#### Scenario: The link cannot be reached

- **WHEN** يكون العنوان سليم الصيغة لكن المنصة ترفض الطلب أو تنتهي المهلة
- **THEN** لا تُعرض الوحدة «متصلة»
- **AND** يرى المضيف هل عليه إعادة نسخ الرابط أم المحاولة لاحقاً، مع إجراء إعادة المحاولة

#### Scenario: The address is not an acceptable public address

- **WHEN** يلصق `host_owner` عنواناً غير `https` أو يشير إلى جهاز أو شبكة داخلية أو عنوان رقمي مباشر
- **THEN** يُرفض بسبب أن العنوان غير مقبول ويُطلب رابط تصدير التقويم من المنصة
- **AND** لا يُحفظ أي اتصال ولا يُجلب شيء

#### Scenario: The calendar is too large or unusual

- **WHEN** يتجاوز التقويم الحدّ المقبول لحجمه أو لعدد أحداثه
- **THEN** لا تُعرض الوحدة «متصلة» ويُشرح للمضيف أن التقويم أكبر من المدعوم
- **AND** يُعرض له التواصل مع الدعم

#### Scenario: The link is valid but the calendar is empty

- **WHEN** لا يحتوي التقويم المجلوب على أي حدث
- **THEN** تُعرض الوحدة «متصلة» مع رسالة أن لا حجوزات بعد وأن الجديد منها سيظهر عند المزامنة المجدولة التالية
- **AND** لا يُعرض هذا كخطأ

#### Scenario: The same link is added twice

- **WHEN** يلصق `host_owner` رابطاً موصولاً بالوحدة نفسها أصلاً، أو رابطاً ثانياً لمنصة موصولة بها
- **THEN** يرفض النظام إضافة مكرر ويعرض استبدال الرابط القائم

#### Scenario: A saved link is shown again

- **WHEN** يعود `host_owner` إلى وحدة موصولة
- **THEN** يظهر الرابط باسم المنصة وذيل قصير مقنَّع فقط
- **AND** يتطلب استبداله لصق رابط جديد لا كشف القديم

### Requirement: A unit's connection state is visible per platform and never blocks the host

يجب (SHALL) أن يعرض النظام حالة كل منصة موصولة على الوحدة (يتصل، متصل، فشل مع السبب، أو مزامنة متأخرة)، وأن يتيح لـ`host_owner` متابعة الإعداد أثناء إنشاء الاتصال.

#### Scenario: Connection completes within 30 seconds

- **WHEN** يؤكد `host_owner` رابطاً
- **THEN** تعرض الوحدة «يتصل» فوراً و«متصل» خلال 30 ثانية على تقويم سليم

#### Scenario: Connection takes longer than 30 seconds

- **WHEN** تمرّ 30 ثانية دون أن ينتهي الجلب الأول
- **THEN** يستطيع المضيف المتابعة إلى الخطوة التالية
- **AND** تبقى الوحدة «يتصل» حتى تصل النتيجة

#### Scenario: A feed later becomes unresponsive

- **WHEN** لا تتزامن منصة موصولة لأكثر من 60 دقيقة
- **THEN** تعرض الوحدة «المزامنة متأخرة» لتلك المنصة
- **AND** يُعرض إجراء «حدّث الآن»

### Requirement: An illustrated step-by-step guide explains how to copy the calendar link from Gathern and from Airbnb

يجب (SHALL) أن يقدّم النظام، عند خطوة التقويم ولاحقاً من شاشة الوحدة، دليلاً مصوّراً مرقّماً لكل منصة مدعومة يُري أين يُوجد رابط تصدير التقويم وكيف يُنسخ، مقروءاً بالعربية من اليمين إلى اليسار على الجوال ومعروضاً بجانب حقل الرابط على سطح المكتب.

#### Scenario: Host opens the guide from the link field

- **WHEN** يضغط `host_owner` «كيف أحصل على الرابط» وهو في خطوة التقويم
- **THEN** تُعرض سلسلة خطوات مصوّرة مرقّمة للمنصة المختارة، لكل خطوة تعليق عربي قصير
- **AND** يستطيع لصق الرابط دون أن يفقد موضعه في الإعداد

#### Scenario: Host switches platform

- **WHEN** يبدّل المضيف الدليل بين جاذر إن وAirbnb
- **THEN** تحلّ خطوات المنصة الأخرى محل الحالية

#### Scenario: Guide on a wide screen

- **WHEN** يستخدم `host_owner` نافذة بعرض سطح المكتب
- **THEN** يبقى الدليل ظاهراً بجانب حقل الرابط بدل أن يحلّ محله

#### Scenario: Guide text for assistive technology

- **WHEN** يقرأ قارئ الشاشة خطوة من الدليل
- **THEN** يُعلن رقم الخطوة وتعليقها كاملاً، ويُعامل الرسم كزخرفة
- **AND** رقم الخطوة نصٌّ حقيقي في الصفحة لا جزءٌ من الرسم

### Requirement: Pending calendar blocks are reviewed once, in bulk, with a clear way to correct one

يجب (SHALL) أن يعرض النظام كل الحجوبات التي تنتظر قراراً على `host_owner` في قائمة واحدة، وأن يتيح إجراءً واحداً لتأكيدها كلها حجوباً، وأن يتيح له تصحيح أي واحدة منها بوصفها حجزاً فعلياً، وألّا يسأله ثانيةً عن حجب سبق حسمه.

#### Scenario: Many blocks arrive with the first sync

- **WHEN** يجلب تقويم موصول حديثاً 12 حدث «غير متاح»
- **THEN** يرى المضيف الاثني عشر في قائمة واحدة بتواريخها
- **AND** يؤكدها إجراء واحد حجوباً (`blocked`) دون إنشاء أي مهمة تنظيف

#### Scenario: One block is really a booking

- **WHEN** يصنّف المضيف أحد الحجوب المعروضة حجزاً فعلياً
- **THEN** يُعامل ذلك المكوث حجزاً (`confirmed`) وتُنشأ مهمة تنظيف لمغادرته
- **AND** تحتفظ بقية الحجوب بقرار المضيف

#### Scenario: A new block appears after setup

- **WHEN** تجلب مزامنة لاحقة حدث حجب جديداً
- **THEN** يرى المضيف تذكيراً واحداً بأن حجباً ينتظر المراجعة
- **AND** متى حُسم لا يظهر ثانيةً

### Requirement: The access code is entered once, is write-only, and is stored only where the mode needs it

يجب (SHALL) ألّا يطلب النظام كود الدخول من `host_owner` إلا حين يحتاجه الوضع (`lockbox` أو `smart_lock`)، وأن يُشفَّر الكود قبل أن يغادر طلب المضيف، وألّا يُعرض للمضيف ولا لغيره بعد ذلك إلا عبر قواعد الكشف في الموقع، وأن يُحذف الكود المخزَّن حين لا يعود الوضع يحتاجه.

#### Scenario: Lockbox mode requires a code

- **WHEN** يختار `host_owner` وضع `lockbox` أو `smart_lock`
- **THEN** يطلب النموذج كود الدخول قبل أن يمكن حفظ الوحدة
- **AND** تُرفض القيمة التي لا تشبه كود لوحة مفاتيح برسالة لا تكرّر القيمة

#### Scenario: Reception or handover needs no code

- **WHEN** يختار `host_owner` وضع `reception` أو `handover`
- **THEN** لا يظهر حقل كود ولا يُخزَّن شيء

#### Scenario: Revisiting a unit that has a code

- **WHEN** يفتح `host_owner` وحدة حُفظ لها كود
- **THEN** تعرض الشاشة أن الكود محفوظ وتاريخ آخر استبدال له فقط
- **AND** لا يُعرض الكود ولا يُنسخ ولا يُسترجع للمضيف

#### Scenario: Replacing the code

- **WHEN** يُدخل `host_owner` كوداً جديداً ويحفظ
- **THEN** يحلّ الكود الجديد محل القديم لكل مهمة لم يُكشف كودها بعد لعامل

#### Scenario: Switching to a mode without a code

- **WHEN** يحوّل `host_owner` وحدة من `lockbox` إلى `reception`
- **THEN** يُحذف الكود المخزَّن بعد أن يؤكد المضيف التغيير

### Requirement: Changing access mode or code while tasks are open is announced and takes effect for the next reveal

يجب (SHALL) أن يخبر النظام `host_owner` قبل الحفظ بالمهام المفتوحة التي يمسّها تغيير وضع الدخول أو الكود، وأن يطبّق التغيير على كل مهمة لم يُكشف كودها بعد، وأن يسجّل التغيير في سجل تدقيق يراه `ops` دون الكود نفسه.

#### Scenario: Unit has upcoming tasks

- **WHEN** يغيّر `host_owner` وضع الدخول لوحدة فيها ثلاث مهام لم تبدأ
- **THEN** يسرد التأكيد المهام الثلاث بتواريخها
- **AND** بعد الحفظ تستعمل تلك المهام الوضع والكود الجديدين

#### Scenario: A worker has already arrived

- **WHEN** يغيّر `host_owner` الكود بينما مهمة على الوحدة `in_progress` وقد كُشف كودها
- **THEN** يُحذَّر المضيف بأن العامل الموجود في الموقع يحتفظ بالكود الذي أُعطيه
- **AND** يسري التغيير من الكشف التالي

#### Scenario: The change is recorded

- **WHEN** يُحفظ التغيير وتوجد مهام مفتوحة
- **THEN** يُسجَّل في التدقيق من غيّر ومتى والوضع القديم والجديد، دون الكود
- **AND** لا تُرسل أي رسالة للشريك بسببه، ويراه الشريك عند كشف الكود التالي لمهمته

### Requirement: Changing departure or arrival times recalculates only tasks that have not started, and says so first

يجب (SHALL) أن يعرض النظام على `host_owner`، قبل حفظ تغيير وقت المغادرة أو القدوم لوحدة، كم مهمة قادمة ستُعاد حساباتها وكم مهمة جارية لن تُعاد، وأن يرفض زوجاً من الأوقات لا يترك وقتاً للتنظيف.

#### Scenario: Times change with a mix of tasks

- **WHEN** ينقل `host_owner` وقت مغادرة وحدة من 12:00 إلى 11:00 بتوقيت الرياض بينما مهمتان قادمتان `scheduled` أو `offered` ومهمة `accepted` في طريقها
- **THEN** يذكر التأكيد أن مهمتين ستُعاد حساباتهما وأن واحدة ستحتفظ بنافذتها الحالية
- **AND** بعد الحفظ تعكس المهمتان غير المبدوءتين الوقت 11:00

#### Scenario: Arrival time is not after departure time

- **WHEN** يُدخل `host_owner` وقت قدوم مساوياً لوقت المغادرة أو أسبق منه
- **THEN** يرفض النموذج الزوج ويشرح أن الوحدة تحتاج وقتاً لتُنظَّف

#### Scenario: Very little time between departure and arrival

- **WHEN** يقلّ الفارق بين المغادرة والقدوم عن ثلاث ساعات
- **THEN** يقبله النموذج مع تنبيه بأن الدوران في اليوم نفسه سيكون ضيقاً
- **AND** يستطيع المضيف الحفظ

### Requirement: A host chooses the primary and backup cleaning partner from the network, with a recommendation for the unit's district

يجب (SHALL) أن يعرض النظام على `host_owner` شركاء الشبكة الفعّالين الذين يغطون حيّ الوحدة، وأن يحدّد المقترح منهم أساسياً مسبقاً، وأن يتيح اختيار احتياطي مختلف، وألّا يُظهر من كل شريك إلا اسمه والأحياء التي يغطيها.

#### Scenario: A recommended partner is pre-selected

- **WHEN** يُنهي `host_owner` حيّ الوحدة ونوعها
- **THEN** يُحدَّد مسبقاً شريك من الشبكة يغطي الحيّ أساسياً وثانٍ احتياطياً، ويمكن تغيير كل منهما بلمسة
- **AND** لا تُعرض أي درجة داخلية ولا رقم سجل ولا وسيلة اتصال لأي شريك

#### Scenario: A deactivated partner is not offered

- **WHEN** يكون شريك من الشبكة يغطي الحيّ لكنه معطَّل
- **THEN** لا يظهر في الاختيار ولا يُقترح

#### Scenario: Backup equal to primary

- **WHEN** يختار `host_owner` الشركة نفسها أساسياً واحتياطياً
- **THEN** يرفض النموذج ذلك ويطلب احتياطياً مختلفاً أو بدونه

#### Scenario: No network partner covers the district

- **WHEN** لا يغطي أي شريك في الشبكة الحيّ المختار
- **THEN** يُخبَر المضيف بأن الشبكة لا تخدم ذلك الحيّ بعد
- **AND** يستطيع دعوة عامله الخاص ليكون الشريك الأساسي للوحدة

#### Scenario: Host cannot choose someone else's private partner

- **WHEN** يرسل `host_owner` معرّف شريك ليس من الشبكة ولا من الشركاء الخاصين بمؤسسته
- **THEN** لا تُحفظ الوحدة

### Requirement: A host can invite a private cleaner or company by phone number

يجب (SHALL) أن يتيح النظام لـ`host_owner` دعوة عامله أو شركته الصغيرة شريكاً خاصاً بإدخال اسم ورقم جوال، وأن يصدر الدعوة برابط يمكن نسخه ومشاركته وبرسالة إلى ذلك الرقم متى توفرت القناة، وأن يعرضها «أُرسلت» أو «قُبلت» أو «انتهت» أو «سُحبت».

#### Scenario: Host invites their own cleaner

- **WHEN** يُدخل `host_owner` اسماً ورقم جوال سعودياً ويؤكد
- **THEN** تُصدر الدعوة وتظهر الوحدة بأن العامل «مدعو»، مع الرابط للنسخ والمشاركة
- **AND** يُخبَر المضيف بأن العامل سيدخل بالرقم نفسه وبتطبيق العامل نفسه

#### Scenario: Invitation is accepted

- **WHEN** يدخل المدعوّ برمز OTP ويقبل
- **THEN** يصبح الشريك الأساسي أو الاحتياطي للوحدة كما اختار المضيف
- **AND** يرى المضيف الدعوة «قُبلت»

#### Scenario: Invitation is not answered

- **WHEN** تبقى دعوة دون جواب 7 أيام
- **THEN** تظهر «انتهت» ويستطيع المضيف إعادة إرسالها بلمسة

#### Scenario: Host withdraws an invitation

- **WHEN** يسحب `host_owner` دعوة معلّقة
- **THEN** يتوقف رابطها عن العمل وتحتفظ الوحدة بشريكها السابق

#### Scenario: Number malformed or already invited

- **WHEN** يُدخل `host_owner` رقماً ليس جوالاً سعودياً أو رقماً له دعوة معلّقة من المؤسسة نفسها
- **THEN** يشرح النموذج المشكلة ولا يُرسل شيئاً

#### Scenario: Too many invitations

- **WHEN** تحاول مؤسسة إرسال أكثر من 5 دعوات خلال ساعة
- **THEN** تُرفض الدعوات الإضافية حتى تمضي الساعة

#### Scenario: A pending invitation and an existing partner

- **WHEN** يكون للوحدة شريك أساسي من الشبكة ويدعو المضيف شريكاً خاصاً أساسياً
- **THEN** يبقى شريك الشبكة أساسياً حتى تُقبل الدعوة
- **AND** حين لا يكون للوحدة شريك آخر تذهب المهام المنشأة قبل القبول إلى `ops` للمعالجة اليدوية

### Requirement: A private partner brings no cleaning fee, and the kit stays optional

يجب (SHALL) أن يخبر النظام `host_owner` وقت الدعوة بأن التنظيف الذي يؤديه شريكه الخاص لا يحمل رسم تنظيف من FoumN، وألّا يفرض رسم تنظيف على المهام التي ينفذها ذلك الشريك الخاص، وأن تبقى حقيبة المستهلكات اختيارية لتلك الوحدات.

#### Scenario: Host reads the terms before inviting

- **WHEN** يفتح `host_owner` نموذج الدعوة
- **THEN** يقرأ بعربية واضحة أن لا رسم تنظيف لعامله الخاص وأن الحقيبة اختيارية

#### Scenario: A task is done by the private partner

- **WHEN** تكتمل وتُعتمد (`verified`) مهمة على وحدة شريكها الأساسي هو الشريك الخاص للمضيف
- **THEN** لا تحمل فاتورة المضيف رسم تنظيف لها
- **AND** تحمل بند حقيبة فقط إن أُرفقت حقيبة

#### Scenario: Private partner on a unit with a kit

- **WHEN** يكون المضيف قد اختار حقيبة افتراضية للوحدة
- **THEN** تحمل كل مهمة الحقيبة وسعرها شاملاً الضريبة كما مع أي شريك آخر

### Requirement: Changing a unit's partner states what will and will not move before saving

يجب (SHALL) أن يعرض النظام على `host_owner` يغيّر الشريك الأساسي أو الاحتياطي لوحدة أي المهام القادمة تحتفظ بشريكها الحالي وأيها ستذهب إلى الجديد، وألّا يطبّق التغيير إلا بعد تأكيده.

#### Scenario: Partner change with accepted and unoffered tasks

- **WHEN** يستبدل `host_owner` الشريك الأساسي لوحدة فيها مهمة `accepted` وثلاث مهام لم يُنشأ لها عرض بعد
- **THEN** يذكر التأكيد أن المهمة `accepted` تبقى مع الشريك الحالي وأن الثلاث الأخرى ستُعرض على الجديد
- **AND** لا يتغير شيء قبل التأكيد

#### Scenario: No upcoming tasks

- **WHEN** لا تكون للوحدة مهام قادمة
- **THEN** يُحفظ التغيير بتأكيد واحد دون قائمة أثر

### Requirement: The units screen lists every unit with its connection and cleaner state and filters by district

يجب (SHALL) أن يسرد النظام وحدات `host_owner` باسمها وحيّها ونوعها وشريكها وحالة تقويمها ومهمتها التالية، وأن يتيح التصفية بالحيّ، وأن يعلّم الوحدات غير المكتملة الإعداد أو التي دعوتها معلّقة.

#### Scenario: Four units on a phone

- **WHEN** يفتح `host_owner` لديه أربع وحدات شاشة الوحدات على جوال
- **THEN** تظهر كل وحدة في بطاقة واحدة تُعرض حالة تقويمها نصاً ولوناً معاً
- **AND** تتقدم الوحدات التي تحتاج انتباهاً

#### Scenario: Twenty-five units on a desktop

- **WHEN** يفتح `host_owner` لديه 25 وحدة شاشة الوحدات بعرض سطح المكتب
- **THEN** تظهر الوحدات في جدول مضغوط مبني من المكوّنات نفسها
- **AND** تضيّق تصفية الحيّ القائمة إلى الحيّ المختار

#### Scenario: A district has no units

- **WHEN** يصفّي المضيف بحيّ لا وحدة له فيه
- **THEN** تقول الشاشة ذلك وتعرض إلغاء التصفية

#### Scenario: Archived units are hidden by default

- **WHEN** يكون لدى `host_owner` وحدات مؤرشفة
- **THEN** تُخفى من القائمة الافتراضية
- **AND** يكشفها عنصر تحكم مع إجراء استعادة

### Requirement: A host with no units sees a labelled live example, not an empty page

يجب (SHALL) أن يعرض النظام على `host_owner` لا وحدات له وحدةً مثالية موسومة بوضوح تُري حالات التقويم والشريك والمهمة التالية، مع إجراء أساسي واحد لإضافة وحدته الأولى.

#### Scenario: First visit

- **WHEN** يفتح `host_owner` جديد سجّل دخوله شاشة الوحدات
- **THEN** تظهر بطاقة موسومة «مثال» تُري شكل الوحدة المتصلة
- **AND** الإجراء الأساسي الوحيد هو «أضف وحدتك الأولى»

#### Scenario: The example never mixes with real data

- **WHEN** يضيف المضيف وحدته الأولى
- **THEN** يختفي المثال ولا يُعدّ ولا يُربط ولا يُفوتر أبداً

### Requirement: A host can start a new unit from an existing unit's settings

يجب (SHALL) أن يتيح النظام لـ`host_owner` إنشاء وحدة معبّأة مسبقاً بأوقات وحدة أخرى له ووضع دخولها ووضع ملاءاتها وحقيبتها وشريكيها، مع إلزامه باسم جديد وكود دخول جديد حيث يلزم ورابط تقويم جديد.

#### Scenario: Host with many similar units

- **WHEN** يختار `host_owner` «ابدأ من وحدة موجودة» ويحدّد واحدة
- **THEN** يُعبَّأ نموذج الوحدة الجديدة بأوقات تلك الوحدة ووضعها وملاءاتها وحقيبتها وشريكيها
- **AND** تبقى خانات الاسم وكود الدخول ورابط التقويم فارغة

#### Scenario: Source unit has a code

- **WHEN** يكون للوحدة المختارة كود دخول مخزَّن
- **THEN** لا ترثه الوحدة الجديدة ويجب على المضيف إدخال كود

### Requirement: A host can archive a unit, and cannot while work on it is underway

يجب (SHALL) أن يتيح النظام لـ`host_owner` أرشفة وحدة، وأن يلغي مهامها القادمة التي لم يقبلها شريك بعد (`scheduled` أو `offered` أو `escalated`)، وأن يوقف مزامنة تقاويمها، وأن يرفض الأرشفة ما دامت أي مهمة `accepted` أو جارية أو `disputed` أو في انتظار نافذة مراجعة المضيف، وأن يحتفظ بكل التاريخ.

#### Scenario: Archive with only unstarted tasks

- **WHEN** يؤرشف `host_owner` وحدة فيها مهمتان `scheduled` ولا شيء جارٍ
- **THEN** يذكر التأكيد أن المهمتين ستُلغيان
- **AND** بعد التأكيد تُؤرشف الوحدة وتتوقف مزامنة تقاويمها وتُلغى المهمتان

#### Scenario: Archive blocked by work in progress

- **WHEN** يؤرشف `host_owner` وحدة فيها مهمة `accepted` أو مهمة `completed` ما زالت داخل مهلة اعتراضها
- **THEN** يرفض النظام ويسرد المهام المانعة مع تاريخ زوال المنع لكل منها

#### Scenario: Restoring an archived unit

- **WHEN** يستعيد `host_owner` وحدة مؤرشفة
- **THEN** تستأنف مزامنة تقاويمها وتُنشأ المهام من المزامنة التالية
- **AND** لا تُحيا المهام التي أُلغيت سابقاً

#### Scenario: Reports and invoices remain

- **WHEN** تُؤرشف وحدة
- **THEN** تبقى تقارير مهامها السابقة وفواتيرها متاحة من سجل المضيف
