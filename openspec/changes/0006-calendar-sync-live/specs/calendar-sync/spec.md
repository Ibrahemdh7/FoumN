## MODIFIED Requirements

### Requirement: Feeds are polled on a fixed cadence and on demand

النظام SHALL يجلب تغذية iCal لكل اتصال قناة نشط كل 15 دقيقة، وSHALL يتيح للمضيف طلب جلب فوري لاتصالات وحدته هو عند الطلب، وSHALL يقيّد كل جلب بمهلة زمنية صريحة حتى لا تعطّل تغذية بطيئة واحدة بقية التغذيات.

#### Scenario: Scheduled fetch runs for every active connection

- **WHEN** مضت 15 دقيقة على آخر تشغيل مجدول للمزامنة
- **THEN** يجلب النظام تغذية iCal الحالية لكل اتصال نشط
- **AND** لا يُحدَّث وقت آخر مزامنة ناجحة للاتصال إلا إذا نجح جلبه

#### Scenario: Host requests an immediate refresh

- **WHEN** يضغط host_owner «حدّث الآن» لإحدى وحداته
- **THEN** يجلب النظام الاتصالات النشطة لتلك الوحدة فوراً خارج جدول الـ15 دقيقة، دون التأثير على جداول الوحدات الأخرى
- **AND** يرى المضيف هل وجد التحديث تغييرات أم لم يجد أم فشل

#### Scenario: A slow feed does not delay the others

- **WHEN** لم تُجب تغذية اتصال واحد خلال 8 ثوانٍ أثناء تشغيل مجدول
- **THEN** يُتخلّى عن ذلك الجلب ويُسجَّل فاشلاً
- **AND** تُجلب بقية الاتصالات في التشغيل نفسه

#### Scenario: Least recently synced feeds go first

- **WHEN** لا يستطيع تشغيل مجدول بلوغ كل الاتصالات النشطة ضمن ميزانيته الزمنية
- **THEN** الاتصالات التي لم يبلغها هي الأحدث مزامنةً
- **AND** تكون هي الأولى في الجلب في التشغيل التالي

#### Scenario: Repeated refresh presses are declined

- **WHEN** يضغط host_owner «حدّث الآن» لوحدة بعد أقل من 60 ثانية من التحديث السابق لها
- **THEN** لا يُجرى أي جلب
- **AND** يُخبَر المضيف بعدد الثواني المتبقية قبل السماح بالتحديث التالي

#### Scenario: A host cannot refresh another organization's unit

- **WHEN** يطلب host_owner تحديث وحدة تتبع مؤسسة أخرى
- **THEN** لا يُجلب شيء
- **AND** يُرفض الطلب كأن الوحدة غير موجودة

### Requirement: Calendar events are classified before they become bookings

النظام SHALL يصنّف كل `VEVENT` في iCal بعد تحليله حجزاً ("Reserved") أو حجباً معلّقاً ("Not available")، وSHALL NOT يولّد مهمة دوران من حجب معلّق حتى يؤكده المضيف إقامةً فعلية.

#### Scenario: A "Reserved" event is treated as a booking

- **WHEN** تحوي تغذية مجلوبة حدثاً يدل ملخصه على حجز
- **THEN** يسجّله النظام حجزاً بـ`status = confirmed`
- **AND** يصبح الحجز مؤهلاً لتوليد مهمة دوران

#### Scenario: A "Not available" event is held for host confirmation

- **WHEN** تحوي تغذية مجلوبة حدثاً يدل ملخصه على حجب لا حجز
- **THEN** يسجّله النظام بـ`status = block_pending`
- **AND** لا تُولَّد له مهمة دوران
- **AND** يُبلَّغ host_owner عن هذا الحجب مرة واحدة، ولا يُبلَّغ عنه ثانيةً في المزامنات اللاحقة حتى لو غيّرت التغذية معرّفه أو تاريخ نهايته، لأنه يُعرَف بتداخل التواريخ

#### Scenario: Host confirms a pending block

- **WHEN** يؤكد host_owner حدثاً `block_pending` إقامةً فعلية
- **THEN** يصير الحدث حجزاً بـ`status = confirmed` ويصبح مؤهلاً لتوليد مهمة دوران
- **AND** لا يُعرض ثانيةً للتأكيد في المزامنات اللاحقة لنفس الحدث

#### Scenario: Host dismisses a pending block as a plain block

- **WHEN** يرفض host_owner حدثاً `block_pending` باعتباره حجباً عادياً ليس إقامة
- **THEN** يحتفظ الحدث بقرار المضيف (`status = blocked`) ولا تُولَّد له مهمة دوران
- **AND** لا يُعرض ثانيةً للتأكيد في المزامنات اللاحقة لنفس الحدث

### Requirement: A booking is not cancelled until it has been absent for three consecutive successful syncs

النظام SHALL NOT يلغي حجزاً في أول مرة يختفي فيها من تغذية. وSHALL يلغيه فقط بعد أن تعجز كل تغذية حملته عن إظهاره في ثلاث مزامنات مجدولة ناجحة متتالية لتلك التغذية، وSHALL يطابق الحجز المعدَّل (المزاح التواريخ) بتداخل التواريخ قبل اعتباره ملغى.

#### Scenario: A booking disappears once and reappears

- **WHEN** يغيب حجز كان موجوداً في المزامنة السابقة عن التغذية في تشغيل واحد، ثم يظهر ثانيةً (بالتواريخ نفسها أو متداخلة) في التشغيل التالي
- **THEN** لا يُلغى الحجز أبداً
- **AND** يعود عدّاد غيابه إلى الصفر حال ظهوره

#### Scenario: A booking is genuinely cancelled by the guest

- **WHEN** يغيب حجز عن ثلاث مزامنات مجدولة ناجحة متتالية في كل تغذية جاء منها، مثل تشغيلات 09:00 و09:15 و09:30 بتوقيت الرياض
- **THEN** يلغي النظام الحجز (`status = cancelled`) في تشغيل 09:30
- **AND** إن كان عامل قد عُلِّم «في الطريق» للمهمة المرتبطة بذلك الحجز، تُطبَّق قاعدة رسم الإلغاء المتأخر بدل إلغاء صامت

#### Scenario: A booking's dates shift instead of disappearing

- **WHEN** يجد تشغيل مزامنة حدثاً يتداخل نطاق تواريخه مع تواريخ حجز قائم دون أن يطابقها تماماً (إقامة ممدَّدة أو مقصَّرة)
- **THEN** يطابقه النظام بالحجز القائم بالتداخل بدل معاملته إلغاءً مع حجز جديد
- **AND** تُعاد حساب نافذة مهمة الدوران المرتبطة ولا تُحذف، ويُبلَّغ الشريك الذي يحمل العرض بالموعد الجديد بدل أن يفقد الإسناد

#### Scenario: A failed fetch neither advances nor resets the count

- **WHEN** غاب حجز عن مزامنتين مجدولتين ناجحتين ثم فشل الجلب التالي لتلك التغذية
- **THEN** يبقى عدّاد غياب الحجز اثنين ولا يُلغى
- **AND** أول تشغيل ناجح لاحق ما زال يفتقده يكون الغياب الثالث فيلغيه

#### Scenario: A booking still shown by another feed is not cancelled

- **WHEN** يغيب حجز تحمله تغذيتا جاذر إن وAirbnb معاً عن تغذية جاذر إن في ثلاثة تشغيلات ناجحة متتالية بينما ما زالت تغذية Airbnb تُظهره
- **THEN** لا يُلغى الحجز
- **AND** لا يُلغى إلا بعد أن تعجز تغذية Airbnb أيضاً عن إظهاره في ثلاثة تشغيلات ناجحة متتالية

### Requirement: A failed or unresponsive feed is surfaced, not silently ignored

النظام SHALL يحتفظ بآخر لقطة ناجحة للتغذية عند فشل الجلب، وSHALL يعامل أي ردّ ليس تقويم iCal كاملاً جلباً فاشلاً، وSHALL يصعّد التغذية التي تبقى لا تستجيب.

#### Scenario: A single fetch fails

- **WHEN** يفشل جلب مجدول واحد لاتصال (انتهاء مهلة، خطأ HTTP، عنوان مرفوض)
- **THEN** يُبقي النظام حجوزات آخر لقطة ناجحة دون تغيير
- **AND** لا يلغي ولا يغيّر أي حجز بناءً على الجلب الفاشل

#### Scenario: A feed answers with a web page instead of a calendar

- **WHEN** يردّ عنوان التغذية بنجاح لكن الجسم صفحة ويب أو أي نص ليس تقويم iCal كاملاً
- **THEN** يُسجَّل الجلب فاشلاً وتُحفظ آخر لقطة ناجحة
- **AND** لا يُنشأ حجز ولا يتغيّر ولا يُعدّ غائباً بسبب ذلك الردّ

#### Scenario: A feed stays unresponsive past one hour

- **WHEN** تمضي 60 دقيقة دون مزامنة ناجحة لاتصال، مثل أن يكون آخر نجاح 09:00 ولم يقع نجاح حتى 10:00 بتوقيت الرياض
- **THEN** تُعلَّم الوحدة «متأخرة المزامنة» ويُبلَّغ المضيف مرة واحدة
- **AND** لا يُبلَّغ المضيف ثانيةً عن الانقطاع نفسه في التشغيلات اللاحقة

#### Scenario: A feed stays unresponsive past six hours

- **WHEN** تمضي 6 ساعات دون مزامنة ناجحة للاتصال نفسه، مثل ألّا يقع نجاح حتى 15:00 بتوقيت الرياض بعد آخر نجاح 09:00
- **THEN** يُبلَّغ ops بالإضافة إلى المضيف، مرة واحدة

#### Scenario: A feed recovers

- **WHEN** يُكمل اتصال معلَّم «متأخر المزامنة» مزامنة ناجحة
- **THEN** تُزال علامة «متأخر المزامنة»
- **AND** يُبلَّغ عن أي انقطاع لاحق لنفس الاتصال بوصفه نوبة جديدة

## ADDED Requirements

### Requirement: Feed fetches are bounded in size and redirects

النظام SHALL يعامل تغذية أكبر من 2 ميغابايت، أو تحوي أكثر من 2000 حدث، أو تعيد التوجيه أكثر من 3 مرات، جلباً فاشلاً، وSHALL NEVER يبني لقطة من قراءة جزئية لتغذية كهذه.

#### Scenario: A feed grows past the size limit

- **WHEN** يتجاوز ردّ تغذية 2 ميغابايت
- **THEN** يُسجَّل الجلب فاشلاً بسبب «حجم زائد»
- **AND** لا يُنشأ حجز ولا يتغيّر ولا يُعدّ غائباً بسبب الجزء الذي قُرئ

#### Scenario: A feed redirects in a loop

- **WHEN** يعيد عنوان تغذية التوجيه أكثر من 3 مرات
- **THEN** يُسجَّل الجلب فاشلاً بسبب «إعادات توجيه كثيرة»
- **AND** تُحفظ آخر لقطة ناجحة

### Requirement: Feed addresses are checked before and during every fetch

النظام SHALL يجلب التغذية عبر `https` فقط ومن عنوان إنترنت عام فقط، وSHALL يرفض كل عنوان هو، أو يُحلّ أو يعيد التوجيه إلى، وجهة خاصة أو حلقية أو محلية الرابط أو خاصة ببيانات السحابة الوصفية.

#### Scenario: A host pastes an internal address

- **WHEN** يشير عنوان تغذية اتصال إلى وجهة خاصة أو حلقية، مثل عنوان داخل شبكة الاستضافة
- **THEN** لا يُرسَل أي طلب إليه
- **AND** يُسجَّل الجلب فاشلاً بسبب «عنوان غير مسموح» يراه host_owner وops

#### Scenario: A public address redirects to an internal one

- **WHEN** تردّ تغذية على عنوان عام بإعادة توجيه إلى وجهة خاصة أو وجهة بيانات وصفية
- **THEN** لا تُتبع إعادة التوجيه
- **AND** يُسجَّل الجلب فاشلاً بسبب «عنوان غير مسموح»

#### Scenario: A plain http address

- **WHEN** يستعمل عنوان تغذية اتصال `http` بدل `https`
- **THEN** لا يُرسَل أي طلب إليه
- **AND** يُسجَّل الجلب فاشلاً بسبب «عنوان غير مسموح»

### Requirement: Cancellation by absence is held for review when it would remove several bookings at once

النظام SHALL يحتجز، لا يلغي، الحجوزات التي تبلغ عتبة الغياب في تشغيل مزامنة واحد حين يكون التشغيل سيلغي ثلاثة حجوزات فأكثر لوحدة واحدة، أو أكثر من عشرة حجوزات في تشغيل مجدول واحد، وSHALL ينبّه ops مرة واحدة لكل احتجاز.

#### Scenario: A feed returns an empty calendar

- **WHEN** تعيد تغذية كانت تُظهر خمسة حجوزات قادمة تقويماً صالحاً بلا أحداث للتشغيل المجدول الناجح الثالث على التوالي
- **THEN** لا يُلغى أي من الحجوزات الخمسة وتُعلَّم كلها «محتجزة للمراجعة»
- **AND** يُنبَّه ops مرة واحدة، مع الوحدة وعدد الحجوزات المحتجزة

#### Scenario: One genuine cancellation is not held

- **WHEN** يبلغ حجز واحد بالضبط من وحدة عتبة الغياب في تشغيل
- **THEN** يُلغى كالمعتاد دون مراجعة ops

#### Scenario: Held bookings reappear

- **WHEN** تُظهر التغذية حجزاً محتجَزاً من جديد
- **THEN** يُرفع الاحتجاز ويتابع الحجز دون تغيير

#### Scenario: Ops decides a held booking

- **WHEN** يؤكد ops إلغاء حجز محتجَز أو يقرر إبقاءه
- **THEN** يُلغى الحجز، أو يبقى `confirmed` مع إعادة عدّاد غيابه إلى الصفر، بحسب القرار

### Requirement: Only scheduled runs advance the absence count

النظام SHALL يقدّم عدّاد غياب الحجز في التشغيلات المجدولة وحدها، وبمرة واحدة على الأكثر لكل تغذية في أي فترة 10 دقائق، وSHALL يصفّر عدّاده كل تشغيل يُظهر الحجز.

#### Scenario: A host presses update-now three times in a row

- **WHEN** يغيب حجز عن التغذية ويضغط host_owner «حدّث الآن» ثلاث مرات خلال دقيقة واحدة
- **THEN** لا يتقدّم عدّاد غياب الحجز
- **AND** لا يُلغى الحجز

#### Scenario: A retried scheduled run follows within minutes

- **WHEN** يتبع تشغيلاً مجدولاً لتغذية تشغيلٌ مجدول ثانٍ للتغذية نفسها بعد 3 دقائق
- **THEN** يتقدّم عدّاد غياب الحجز الغائب مرة واحدة لا مرتين

#### Scenario: An update-now run shows the booking again

- **WHEN** تُظهر تغذية حجزاً عدّاد غيابه اثنان أثناء تشغيل «حدّث الآن»
- **THEN** يعود عدّاد غيابه إلى الصفر

### Requirement: Stays that are over or that did not come from a feed are not cancelled by absence

النظام SHALL NOT يعدّ الحجز غائباً متى صار تاريخ مغادرته قبل اليوم بتوقيت Asia/Riyadh، وSHALL NEVER يلغي بالغياب حجزاً أنشأه المضيف يدوياً.

#### Scenario: A finished stay drops out of the feed

- **WHEN** لا يظهر حجز مغادرته 2026-11-08 في تغذيته يوم 2026-11-10 بتوقيت Asia/Riyadh
- **THEN** لا يُعدّ الحجز غائباً ولا يُلغى

#### Scenario: A stay checking out today that vanishes

- **WHEN** لا يظهر حجز مغادرته 2026-11-10 في تغذيته أثناء يوم 2026-11-10 بتوقيت Asia/Riyadh
- **THEN** يُعدّ الحجز غائباً وفق قاعدة التشغيلات الثلاثة المعتادة

#### Scenario: A manual booking is not in any feed

- **WHEN** يغيب حجز أنشأه host_owner يدوياً عن كل تغذية على مدى تشغيلات ناجحة كثيرة
- **THEN** لا يُلغى بالغياب أبداً

### Requirement: Stays that ended before today are not imported

النظام SHALL NOT ينشئ حجزاً جديداً من حدث تغذية تاريخ مغادرته قبل اليوم بتوقيت Asia/Riyadh، وSHALL يظل يطابق هذا الحدث بحجز قائم بتداخل التواريخ.

#### Scenario: A feed carries last month's stays

- **WHEN** تجد أول مزامنة لاتصال يوم 2026-11-10 بتوقيت Asia/Riyadh حدثين ينتهيان في 2026-11-08 وفي 2026-11-10
- **THEN** يصير الحدث المنتهي في 2026-11-10 وحده حجزاً
- **AND** لا تُولَّد مهمة دوران للحدث الأقدم

### Requirement: Overlapping sync runs for one unit apply once

النظام SHALL يطبّق نتائج تشغيلات المزامنة المتزامنة لوحدة واحدة الواحد تلو الآخر، وSHALL NOT ينشئ حجزاً مكرراً أو يقدّم عدّاد غياب مرتين لأن تشغيلين تداخلا.

#### Scenario: A scheduled run and an update-now run start together

- **WHEN** يظهر حجز جديد في تغذية ويجلبه تشغيل مجدول وتشغيل «حدّث الآن» للوحدة نفسها في الثانية نفسها
- **THEN** يوجد بعد ذلك حجز واحد بالضبط
- **AND** توجد مهمة دوران واحدة بالضبط له

### Requirement: A disabled connection is left alone

النظام SHALL NOT يجلب اتصالاً معطَّلاً ولا يحتسب غياباً عليه ولا يرفع تنبيهات تأخر تغذية بشأنه، وSHALL يبدأ عدّادات غيابه من الصفر عند إعادة تفعيله.

#### Scenario: Host disables the Airbnb connection

- **WHEN** يعطّل host_owner اتصال Airbnb لوحدة جاءت حجوزاتها القادمة من Airbnb وحده
- **THEN** لا تجلب التشغيلات اللاحقة ذلك الاتصال ولا تُلغى تلك الحجوزات
- **AND** لا يُرفع له تنبيه «متأخر المزامنة»

#### Scenario: Host enables the connection again

- **WHEN** يُعاد تفعيل الاتصال ولا يُظهر أول تشغيل له أحد تلك الحجوزات
- **THEN** يبدأ عدّاد غياب ذلك الحجز من الصفر لا من حيث كان قبل التعطيل

### Requirement: Unrecognised event wording is held for host confirmation

النظام SHALL يعامل حدث تغذية لا يطابق ملخصه صياغة الحجز المعروفة ولا صياغة الحجب المعروفة لمصدره حجباً معلّقاً، وSHALL NOT يولّد له مهمة دوران، وSHALL يُري ops كم حدثاً كهذا تحمله كل تغذية.

#### Scenario: A Gathern event with wording the system does not know

- **WHEN** تحوي تغذية جاذر إن حدثاً ملخصه عبارة لا يُعرَف أنها حجز ولا حجب
- **THEN** يُسجَّل الحدث `block_pending` ولا تُولَّد له مهمة دوران
- **AND** يرى ops أن هذه التغذية تحمل حدثاً واحداً بصياغة غير معروفة

### Requirement: A block that mirrors a confirmed booking is not shown to the host

النظام SHALL NOT يسجّل ولا يُبلّغ كحجب معلّق حدثاً من نوع حجب تغطي حجزٌ مؤكَّد لنفس الوحدة كل لياليه، لأنه انعكاس القناة الأخرى للإقامة نفسها، وSHALL NEVER يمدّ تواريخ حجز من حجب.

#### Scenario: Airbnb mirrors a Gathern booking as "Not available"

- **WHEN** تُظهر تغذية جاذر إن حجزاً من 2026-11-05 إلى 2026-11-08 وتُظهر تغذية Airbnb «Not available» لهذه التواريخ بالضبط
- **THEN** لا يُسجَّل حجب معلّق ولا يُبلَّغ host_owner
- **AND** تبقى تواريخ الحجز من 2026-11-05 إلى 2026-11-08

#### Scenario: A block that extends beyond the booking

- **WHEN** تُظهر تغذية Airbnb «Not available» من 2026-11-05 إلى 2026-11-12 بينما يغطي الحجز من 2026-11-05 إلى 2026-11-08
- **THEN** يُسجَّل الحجب `block_pending` لكامل مداه ويُبلَّغ host_owner مرة واحدة
- **AND** تبقى تواريخ الحجز من 2026-11-05 إلى 2026-11-08

#### Scenario: The block arrives before the booking

- **WHEN** يكون حجب معلّق مسجَّلاً وتُظهر مزامنة لاحقة حجزاً مؤكداً يغطي كل لياليه
- **THEN** يُسحب الحجب من قائمة المضيف المعلّقة
- **AND** يُنشأ الحجز كالمعتاد

### Requirement: A first sync that finds many blocks sends one notification

النظام SHALL يرسل إلى host_owner إشعاراً واحداً لكل تشغيل مزامنة يغطي كل الحجوب المعلّقة الجديدة التي وُجدت في ذلك التشغيل، لا إشعاراً لكل حجب.

#### Scenario: A year of blocks on a newly connected feed

- **WHEN** تجد أول مزامنة لتغذية Airbnb موصولة حديثاً ثمانية أحداث «Not available» مستقبلية
- **THEN** تُسجَّل كلها `block_pending`
- **AND** يتلقى host_owner إشعاراً واحداً ينص على أن ثمانية حجوب تحتاج تأكيداً

### Requirement: Back-to-back stays on one unit remain separate bookings

النظام SHALL يُبقي إقامتين حجزين منفصلين حين تغادر إحداهما في اليوم الذي تصل فيه الأخرى، وSHALL يدمج فقط الإقامات التي تتداخل لياليها.

#### Scenario: Same-day turnover between two guests

- **WHEN** تُظهر إحدى التغذيتين إقامة من 2026-11-05 إلى 2026-11-08 وتُظهر الأخرى إقامة مختلفة من 2026-11-08 إلى 2026-11-10
- **THEN** يوجد حجزان
- **AND** تُولَّد مهمتا دوران، واحدة لكل مغادرة

#### Scenario: A mirrored stay does not swallow its neighbour

- **WHEN** تُظهر التغذيتان معاً الإقامة من 2026-11-05 إلى 2026-11-08 والإقامة التالية من 2026-11-08 إلى 2026-11-10
- **THEN** يوجد حجزان بالضبط، يحمل كل منهما المصدرين معاً

### Requirement: An event without an identifier is still a booking

النظام SHALL يسجّل حدث تغذية بلا معرّف فريد حجزاً أو حجباً كأي حدث آخر، وSHALL NOT يستعمل معرّفات الأحداث مفتاحاً للدمج أو المطابقة أو الإلغاء.

#### Scenario: A feed event has no identifier

- **WHEN** يكون لحدث تغذية نطاق تواريخ وملخص صالحان لكن بلا معرّف فريد
- **THEN** يُسجَّل ويُطابَق بالحجوزات بتداخل التواريخ كأي حدث آخر
- **AND** يُحتسب مُشاهَداً في تلك المزامنة فلا يُعدّ حجزه غائباً

#### Scenario: The feed changes an event's identifier

- **WHEN** تُظهر مزامنة لاحقة الإقامة نفسها بالتواريخ نفسها تحت معرّف مختلف
- **THEN** يُبقي النظام الحجز القائم ولا ينشئ ثانياً ولا يحتسب غياباً

### Requirement: Stay dates do not depend on the server's time zone

النظام SHALL يسجّل وصول ومغادرة حدث اليوم الكامل بالأيام التقويمية المكتوبة في التغذية، وSHALL يحوّل الحدث المعطى بوقت إلى أيام تقويمية بتوقيت Asia/Riyadh.

#### Scenario: An all-day event on a server set to another time zone

- **WHEN** تُظهر تغذية حدث يوم كامل من 2026-11-05 إلى 2026-11-08 وتكون ساعة الخادم مضبوطة على UTC أو على منطقة غرب UTC
- **THEN** يكون وصول الحجز 2026-11-05 ومغادرته 2026-11-08

#### Scenario: An event given with an end time in UTC

- **WHEN** ينتهي حدث تغذية الساعة 22:30 بتوقيت UTC يوم 2026-11-07
- **THEN** تكون مغادرته 2026-11-08، لأن تلك اللحظة هي 01:30 يوم 2026-11-08 بتوقيت Asia/Riyadh

### Requirement: Sync health is measured by feeds actually fetched

النظام SHALL يبلّغ ops بأن مزامنة التقويم غير سليمة متى وُجدت اتصالات نشطة ولم تُجرَّب أي تغذية منها خلال آخر 30 دقيقة، وSHALL يُري host_owner وقت آخر مزامنة ناجحة لكل اتصال وهل هو متأخر.

#### Scenario: Scheduled runs complete but fetch nothing

- **WHEN** توجد اتصالات نشطة من 09:00 إلى 09:30 بتوقيت Asia/Riyadh ولم تُجرَّب ولا تغذية واحدة
- **THEN** يُنبَّه ops بأن مزامنة التقويم غير سليمة
- **AND** لا يعتمد التنبيه على أن التشغيل المجدول أبلغ بالنجاح

#### Scenario: A host checks a unit's sync status

- **WHEN** يفتح host_owner وحدة لها اتصال Airbnb كانت آخر مزامنة ناجحة له 09:15 بتوقيت Asia/Riyadh
- **THEN** يرى المضيف 09:15 آخر مزامنة ناجحة
- **AND** يرى أن الاتصال غير متأخر

### Requirement: Sync diagnostics carry no feed content

النظام SHALL يسجّل لكل تشغيل مزامنة فاشل أو غيّر شيئاً الأعداد ونوع الفشل والأزمنة فقط، وSHALL NEVER يكتب ملخص حدث أو وصفه أو معرّفه أو عنوان التغذية في أي جدول أو سجلّ.

#### Scenario: A sync run is recorded

- **WHEN** ينتهي تشغيل مزامنة، نجح أو فشل
- **THEN** يذكر سجلّه الاتصال والنتيجة وعدد الأحداث المرئية والمنشأة والمحدَّثة والملغاة ونوع الفشل إن وُجد
- **AND** لا يحوي نص حدث ولا معرّف حدث ولا عنوان تغذية

#### Scenario: A feed fails to parse

- **WHEN** يتعذّر تحليل جسم تغذية بوصفه تقويماً
- **THEN** يُسجَّل الفشل بنوعه فقط
- **AND** لا يظهر أي جزء من الجسم في السجلّ
