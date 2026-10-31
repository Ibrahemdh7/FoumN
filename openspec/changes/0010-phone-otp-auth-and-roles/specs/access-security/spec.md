## ADDED Requirements

### Requirement: A Saudi mobile number and a delivered code are the only way to sign in

يجب على النظام (SHALL) أن يمنح جلسة لأي دور فقط بعد إثبات التحكّم في رقم جوال سعودي برمز وصل إليه فعلاً، ويجب ألا (SHALL NOT) يقبل كلمة مرور أو بريداً إلكترونياً أو حساباً اجتماعياً أو زيارة مجهولة أو رابطاً مرسلاً بالبريد طريقاً للدخول أو للتسجيل، ولا أن يمنح من يسجّل رقماً أي بيان اعتماد غير هذا الإثبات.

#### Scenario: A host tries a route other than the phone number

- **WHEN** حاول `host_owner` (أو أي شخص) الدخول أو التسجيل ببريد إلكتروني أو كلمة مرور أو حساب اجتماعي أو زيارة مجهولة
- **THEN** لا تُنشأ هوية ولا تصدر جلسة
- **AND** شاشة الدخول الوحيدة تعرض رقم الجوال والرمز فقط، لا شيء غيرهما

#### Scenario: Someone pre-registers a number they do not control with a password of their own

- **WHEN** أرسل مهاجم رقم جوال `host_owner` مستقبلي مع كلمة مرور اختارها هو، قبل أن يدخل ذلك المضيف أصلاً
- **THEN** لا يحصل المهاجم على جلسة ولا يُؤكَّد الرقم
- **AND** حين يدخل `host_owner` الحقيقي لاحقاً بالرمز الواصل إلى جواله لا تفتح كلمة مرور المهاجم ذلك الحساب

#### Scenario: A number outside the Saudi mobile range

- **WHEN** طلب شخص رمزاً لرقم ليس جوالاً سعودياً، مثل رقم يبدأ بـ +1
- **THEN** يُرفض الطلب قبل إرسال أي رسالة

### Requirement: Code requests are limited per number, per source, and in total

يجب على النظام (SHALL) أن يحدّ طلبات الرمز: رمز واحد لكل رقم كل 60 ثانية، وخمسة رموز كحدّ أقصى لكل رقم في الساعة، وسقفاً لكل مصدر طلب، وسقفاً كلياً للنظام (100 رسالة في 10 دقائق مبدئياً)، وأن يعيد جواباً متطابقاً سواء كان الرقم مسجّلاً أم لا، وأن يبيّن للمستخدم زمن الانتظار المتبقي.

#### Scenario: A second request inside the minute

- **WHEN** طلب `host_owner` رمزاً ثم طلب رمزاً آخر لنفس الرقم بعد 20 ثانية
- **THEN** يُرفض الطلب الثاني مع عرض الانتظار المتبقي (40 ثانية)
- **AND** لم تصل إلى الجوال إلا رسالة واحدة

#### Scenario: A sixth request inside one hour

- **WHEN** وصلت `worker` خمسة رموز بين 09:00 و09:40 بتوقيت Asia/Riyadh وطلب سادساً عند 09:45
- **THEN** يُرفض الطلب ولا تُرسل أي رسالة
- **AND** تذكر الشاشة أن رمزاً جديداً يمكن طلبه من الساعة 10:00 بتوقيت Asia/Riyadh

#### Scenario: Registered and unregistered numbers look the same

- **WHEN** قُبل أو رُفض بحكم الحدود طلبٌ لرقم لم يدخل قط وطلبٌ لرقم يخص `partner_admin` قائماً
- **THEN** لا يمكن التمييز بين الجوابين في الصياغة
- **AND** لا يكشف أي جواب إن كان الرقم مسجّلاً

#### Scenario: A script requests codes for many numbers

- **WHEN** قُبلت طلبات لـ100 رقم سعودي مختلف خلال 10 دقائق واستمرت الطلبات بالوصول
- **THEN** تُرفض طلبات الرمز اللاحقة برسالة «حاول لاحقاً»
- **AND** يُنبَّه `ops`، بينما تبقى الرموز التي سُلّمت فعلاً مقبولة

### Requirement: Repeated wrong codes lock the number temporarily

يجب على النظام (SHALL) أن يرفض التحقّق من أي رمز لرقم ما بعد خمس محاولات خاطئة خلال 10 دقائق، ولمدة 15 دقيقة من المحاولة الخامسة، وأن يُبطل أي رمز معلّق، وألا يكشف حالة تسجيل الرقم، وأن يرفض أي رمز مضى على إرساله أكثر من 5 دقائق ولو كان صحيحاً.

#### Scenario: Five wrong codes then the right one

- **WHEN** أدخل `worker` خمسة رموز خاطئة بين 14:00 و14:03 بتوقيت Asia/Riyadh ثم أدخل الرمز الصحيح عند 14:05
- **THEN** يُرفض الرمز الصحيح وتذكر الشاشة أن الرقم مقفل حتى 14:15 بتوقيت Asia/Riyadh
- **AND** لا تصدر جلسة

#### Scenario: A fresh code after the lock

- **WHEN** انتهى القفل وطلب `worker` رمزاً جديداً ضمن حدود الطلب
- **THEN** يُدخله الرمز الجديد
- **AND** لا يعمل الرمز الذي كان معلّقاً قبل القفل

#### Scenario: A correct code that is too old

- **WHEN** أدخل `partner_admin` الرمز الصحيح بعد 6 دقائق من إرساله
- **THEN** يُرفض لانتهاء صلاحيته ويجب طلب رمز جديد

### Requirement: Sign-in fails clearly and safely when code delivery is down

يجب على النظام (SHALL) عند تعطّل بوابة الرسائل أو رفضها أن يُظهر للمستخدم رسالة واضحة بأن الرمز لم يُرسَل، وألا يؤكّد رقماً ولا يصدر جلسة بحال، وأن يحوّل إلى بوابة محلية ثانية إن ضُبطت، وأن ينبّه `ops` عند تكرار الفشل، وألا يُسلّم لاحقاً رمزاً طُلب أثناء العطل.

#### Scenario: The first gateway fails and the second is configured

- **WHEN** طلب `worker` رمزاً بينما تفشل البوابة الأولى وضُبطت بوابة محلية ثانية
- **THEN** يُسلَّم الرمز عبر البوابة الثانية مرة واحدة
- **AND** لا يرى العامل خطأً ولا يُطلب منه إعادة المحاولة

#### Scenario: Every gateway fails

- **WHEN** طلب `partner_admin` رمزاً بينما تفشل كل البوابات المضبوطة
- **THEN** تذكر الشاشة بوضوح أن الرمز لم يُرسَل وتطلب المحاولة بعد دقائق
- **AND** لا تُؤكَّد هوية ولا تصدر جلسة مهما كان الرقم
- **AND** يُنبَّه `ops` خلال 5 دقائق من الفشل المتتالي الثالث

#### Scenario: A failed send does not use up the person's allowance

- **WHEN** فشل طلب رمز لأن التسليم فشل
- **THEN** لا يُحتسب ضمن حصة الخمسة رموز في الساعة لذلك الرقم

#### Scenario: The gateway recovers

- **WHEN** عادت البوابة بعد 10 دقائق من طلب `host_owner` رمزاً فشل
- **THEN** لا تُسلَّم أي رسالة عن ذلك الطلب السابق
- **AND** على المضيف أن يطلب رمزاً جديداً

### Requirement: A person holding several roles chooses the active role, and a choice never grants a role

يجب على النظام (SHALL) أن يسأل من يحمل أكثر من دور عن الدور الذي يعمل به قبل عرض أي شاشة، وأن يتذكّر اختياره على هذا الجهاز حتى الخروج، وأن يتجاهل أي طلب يسمّي دوراً لا يملكه صاحب الجلسة، وألا يختار دور `ops` تلقائياً بل بطلب صريح.

#### Scenario: A person who is both host and partner signs in

- **WHEN** أتمّ شخص يحمل `host_owner` و`partner_admin` الدخول دون اختيار سابق على هذا الجهاز
- **THEN** يُسأل أي دور يستعمل ولا يرى بيانات أي دور حتى يختار
- **AND** بعد الاختيار يصل إلى الشاشة الرئيسية لذلك الدور

#### Scenario: A person with one role

- **WHEN** دخل `worker` لا يحمل غير دور العامل
- **THEN** ينتقل مباشرة إلى الشاشة الرئيسية للعامل دون أن يُسأل

#### Scenario: A request names a role the person does not hold

- **WHEN** أرسل `host_owner` طلباً يختار فيه دور `ops`
- **THEN** يُتجاهل الطلب ولا تُعاد أي بيانات لذلك الدور
- **AND** يبقى الشخص في دور يملكه فعلاً

#### Scenario: An operator who is also a host

- **WHEN** دخل شخص يحمل `ops` و`host_owner` معاً
- **THEN** يُسأل ليختار ولا يوضع في `ops` أبداً دون أن يختاره

#### Scenario: A remembered role is later removed

- **WHEN** لم يعد الدور المتذكَّر لشخص ما دوراً يملكه
- **THEN** يُسقط الاختيار المتذكَّر ويُسأل من جديد، أو يُنقل إلى الدور الوحيد الذي ما زال يملكه

### Requirement: The active role is re-derived on every request, so removal takes effect at once

يجب على النظام (SHALL) أن يعيد التحقّق من دور المستخدم الحالي في كل طلب، لا عند الدخول فقط، وأن يرفض الطلب فوراً متى زال الدور أو عُطِّل الحساب مهما بقيت الجلسة صالحة، وأن يُنهي جلسات من أُزيل دوره خلال 60 ثانية.

#### Scenario: A worker is deactivated mid-session

- **WHEN** عطّل `partner_admin` عاملاً بينما جوال ذلك العامل مسجَّل الدخول
- **THEN** يُرفض أول طلب تالٍ من العامل ويُنقل إلى الدخول برسالة أن الحساب غير مفعّل
- **AND** لا يستطيع العامل بعدها قراءة المهام ولا كشف كود الدخول
- **AND** تنتهي جلسات العامل خلال 60 ثانية

#### Scenario: A host membership is removed by ops

- **WHEN** أزال `ops` دور `host_owner` عن شخص وهو يستعمل شاشات المضيف
- **THEN** لا يعيد طلبه التالي أي بيانات مؤسسة ويُنقل إلى الدخول أو إلى الأدوار التي ما زال يملكها

### Requirement: Sessions end after a lifetime set by the active role

يجب على النظام (SHALL) أن يُنهي الجلسة بعد 7 أيام للمضيف والشريك، و90 يوماً للعامل، و24 ساعة لـ`ops`، محسوبة من إثبات الرمز على ذلك الجهاز نفسه لا من دخول على جهاز آخر، وبحسب الدور النشط وقت الطلب، وألا يُتلف أبداً دليلاً لم يُرفع بعد عند انتهاء جلسة العامل.

#### Scenario: A host session after seven days

- **WHEN** أثبت `host_owner` رمزاً يوم سبت الساعة 09:00 بتوقيت Asia/Riyadh وفتح التطبيق السبت التالي الساعة 09:01
- **THEN** يلزم رمز جديد قبل عرض أي بيانات مضيف

#### Scenario: A worker session within ninety days

- **WHEN** أثبت `worker` رمزاً قبل 89 يوماً وفتح التطبيق
- **THEN** يبقى مسجَّل الدخول

#### Scenario: An ops session after a working day

- **WHEN** أثبت مستخدم `ops` رمزاً الساعة 08:00 بتوقيت Asia/Riyadh وأرسل طلباً الساعة 08:30 من اليوم التالي
- **THEN** يلزم رمز جديد

#### Scenario: A person who is a worker and a host, ten days later

- **WHEN** أثبت شخص يحمل دور العامل و`host_owner` رمزاً قبل 10 أيام على هذا الجهاز
- **THEN** تبقى شاشات العامل مفتوحة
- **AND** اختيار دور المضيف يتطلب رمزاً جديداً

#### Scenario: Signing in elsewhere does not extend this device

- **WHEN** دخل `host_owner` من حاسوب محمول في اليوم السادس بينما دخل جواله في اليوم صفر
- **THEN** يظل الجوال يطلب رمزاً جديداً بعد اليوم السابع

#### Scenario: A worker's session ends with photos not yet uploaded

- **WHEN** انتهت جلسة `worker` بينما صور مهمة منتهية ما زالت تنتظر الرفع على الجهاز
- **THEN** بعد الدخول من جديد تبقى تلك الصور موجودة وتواصل الرفع
- **AND** لا تُتلف أي صورة أو خطوة في الطابور بسبب الانتهاء

#### Scenario: Signing out

- **WHEN** خرج أي دور من التطبيق على جهاز
- **THEN** تنتهي جلسة ذلك الجهاز ويطلب فتح التطبيق مجدداً رمزاً جديداً
- **AND** لا تنتهي جلسات الشخص على أجهزته الأخرى بسبب هذا الإجراء

### Requirement: Workers and partners enter only through an invitation tied to a phone number

يجب على النظام (SHALL) أن يصدر كل دعوة عبر مدخل واحد وأن يربطها برقم جوال محدّد وبدور ونطاق محدَّدين، وأن تُستعمل مرة واحدة فقط وتنتهي بعد 7 أيام وتُلغى بطلب الداعي، وأن يرسل الرابط إلى الرقم المدعوّ عبر واتساب لا عبر الرسائل النصية، وألا يمنح الرابط وحده شيئاً، بل يُقبل الاستعمال فقط ممن أثبت رمزاً وصل إلى الرقم المدعوّ، فيحصل على الدور والنطاق المذكورين في الدعوة دون غيرهما.

#### Scenario: A worker accepts an invitation

- **WHEN** دعا `partner_admin` رقماً عاملاً لدى شركته، وفتح المدعو الرابط وأثبت رمزاً وصل إلى ذلك الرقم
- **THEN** يدخل الشخص إلى تطبيق العامل نفسه بدور العامل لدى تلك الشركة وحدها
- **AND** لا يمكن استعمال الدعوة مرة أخرى

#### Scenario: The link is forwarded to someone else

- **WHEN** فتح شخص آخر الرابط وأثبت رمزاً لرقم مختلف
- **THEN** لا تُستعمل الدعوة ولا يحصل ذلك الشخص على أي دور
- **AND** تبقى الدعوة صالحة للرقم المدعوّ حتى تنتهي

#### Scenario: What the link shows before sign-in

- **WHEN** فتح أي شخص رابط الدعوة دون تسجيل دخول
- **THEN** لا يرى غير اسم الجهة الداعية ونوع الدعوة
- **AND** لا يظهر أي رقم جوال أو اسم أو بيانات أخرى

#### Scenario: An invitation reaches its seventh day

- **WHEN** صدرت دعوة يوم سبت الساعة 10:00 بتوقيت Asia/Riyadh وفُتحت السبت التالي الساعة 10:01
- **THEN** تُرفض لانتهائها مع رسالة تطلب من الداعي دعوة جديدة

#### Scenario: A new invitation replaces an older one

- **WHEN** أصدر الداعي دعوة ثانية لنفس الرقم ولنفس الدور والنطاق
- **THEN** تتوقف الدعوة الأولى عن العمل

#### Scenario: The inviter withdraws the invitation

- **WHEN** ألغى الداعي دعوة لم تُستعمل
- **THEN** لا يمنح فتح رابطها بعد ذلك أي شيء

#### Scenario: A person who already holds a role is invited to another

- **WHEN** قبل `host_owner` قائم دعوة عامل بالرقم الذي دخل به
- **THEN** يصير يحمل الدورين ويُسأل أن يختار بينهما عند الدخول التالي

#### Scenario: The invitation link is delivered over WhatsApp only

- **WHEN** صدرت دعوة صالحة
- **THEN** يُجدول إرسال الرابط إلى الرقم المدعوّ عبر واتساب
- **AND** لا تُرسل أي رسالة نصية عبر بوابة الرسائل لغير رموز الدخول

#### Scenario: A private company partner accepts for a unit

- **WHEN** قبل المدعو دعوة `host_owner` له شريكاً خاصاً (شركة) لوحدة بعينها كشريك أساسي
- **THEN** يصير `partner_admin` لذلك الشريك الخاص وحده
- **AND** لا يتغير الشريك الأساسي للوحدة قبل لحظة القبول، ويتغير عندها دفعة واحدة

#### Scenario: A private individual partner accepts

- **WHEN** قبل المدعو دعوة `host_owner` له شريكاً خاصاً بصفة فرد
- **THEN** يحمل دور `worker` فقط، ولا يصير `partner_admin` لأي شريك
- **AND** يدخل مباشرة إلى تطبيق العامل دون أن يُسأل عن اختيار دور

### Requirement: Only the right inviter can invite the right role

يجب على النظام (SHALL) أن يقصر الدعوة على: `partner_admin` يدعو عاملاً لشركته هو فقط، و`host_owner` يدعو شريكاً خاصاً (شركة أو فرداً) لمؤسسته هو فقط، و`ops` يدعو مدير شريك شبكة أو عاملاً لأي شريك، وألا يتيح لأي أحد دعوة شخص إلى دور `ops` عبر المنتج، وألا يتيح كتابة دعوة بغير مدخلها الوحيد، وألا يرى أحد دعوات خارج نطاقه.

#### Scenario: A partner invites into another company

- **WHEN** حاول `partner_admin` في الشركة أ دعوة عامل إلى الشركة ب
- **THEN** تُرفض الدعوة ولا يُنشأ شيء

#### Scenario: A worker tries to invite

- **WHEN** حاول `worker` دعوة أي شخص
- **THEN** تُرفض المحاولة

#### Scenario: A host invites a private partner

- **WHEN** دعا `host_owner` رقماً شريكاً خاصاً له
- **THEN** يُجهَّز شريك حصري لمؤسسة ذلك المضيف ليديره المدعو
- **AND** لا يُعرض ذلك الشريك على أي مضيف آخر

#### Scenario: A host tries to invite into a network partner

- **WHEN** حاول `host_owner` دعوة شخص إلى شركة شريك شبكة
- **THEN** تُرفض المحاولة

#### Scenario: Nobody can invite an operator

- **WHEN** حاول أي دور، حتى `ops`، إصدار دعوة إلى دور `ops` عبر المنتج
- **THEN** تُرفض المحاولة

#### Scenario: Invitations are visible only inside the inviter's scope

- **WHEN** استعرض `partner_admin` الدعوات المعلّقة
- **THEN** لا تظهر إلا دعوات شركته هو، والرقم المدعوّ مقنَّع

#### Scenario: A number already active with another company

- **WHEN** دعا `partner_admin` رقماً هو عامل نشط لدى شركة أخرى
- **THEN** يحصل الداعي على الجواب المحايد نفسه الذي يحصل عليه لأي رقم لا يمكن دعوته
- **AND** لا يتبيّن منه أن الرقم مسجَّل أو لمن

#### Scenario: Writing an invitation directly

- **WHEN** حاول أي دور إنشاء أو تعديل دعوة بغير مدخل الإصدار الوحيد
- **THEN** تُرفض المحاولة ولا تتغير أي دعوة

### Requirement: A host registers themselves, and no other role can

يجب على النظام (SHALL) أن يتيح لرقم تحقّق من رمزه ولا يحمل أي دور أن يسجّل نفسه مضيفاً فقط، فتُنشأ له مؤسسة وعضوية `host_owner` بتسجيل واحد لا يتكرّر، وألا يتيح لأي رقم أن يسجّل نفسه شريكاً أو عاملاً أو `ops`.

#### Scenario: An unknown number verifies a code

- **WHEN** أتمّ رقم لا يحمل أي دور الدخول
- **THEN** يُعرض عليه تسجيل مضيف ولا شيء غيره
- **AND** لا يستطيع قراءة بيانات أي مؤسسة أو شريك أو عامل أو مهمة

#### Scenario: A host registers

- **WHEN** أتمّ ذلك الشخص تسجيل المضيف
- **THEN** تُنشأ مؤسسة واحدة يكون هو `host_owner` لها
- **AND** لا يؤدي تكرار التسجيل إلى إنشاء مؤسسة ثانية

#### Scenario: Someone looks for a way to register as a partner or operator

- **WHEN** حاول `host_owner` أو رقم بلا دور التسجيل كـ`partner_admin` أو `worker` أو `ops`
- **THEN** لا يوجد مسار لذلك وتُرفض المحاولة

### Requirement: A report link opens one task's report for reading and nothing else

يجب على النظام (SHALL) أن يتيح رابط تقرير لمهمة مكتملة واحدة يفتح بلا تسجيل دخول لمدة 72 ساعة من إصداره، يعرض فقط محتوى التقرير للقراءة (الصور والقائمة والملاءات والحقيبة والملاحظات وبطاقة العامل)، ولا يكشف السعر ولا الفاتورة ولا كود الدخول ولا هاتف المضيف ولا أي مهمة أو وحدة أخرى، ولا يتيح أي تغيير، ولا يُفهرَس ولا يُخزَّن.

#### Scenario: A host opens the link from the completion message

- **WHEN** فتح `host_owner` رابط التقرير خلال 72 ساعة من إصداره دون تسجيل دخول
- **THEN** يُعرض تقرير تلك المهمة وحدها بصوره وقائمتها واستهلاك الملاءات والحقيبة وملاحظاتها واسم العامل وصورته وشركته
- **AND** يتبع محتوى التقرير وترتيبه ما ينص عليه `host-portal`

#### Scenario: What the link never exposes

- **WHEN** فتح أي شخص رابط تقرير صالحاً
- **THEN** لا يوجد في ما يصله سعر المهمة ولا أي فاتورة ولا كود دخول الوحدة ولا رقم هاتف المضيف ولا مهام أخرى ولا وحدات أخرى ولا مؤسسات أخرى

#### Scenario: Acting from the link requires signing in

- **WHEN** حاول من فتح الرابط الاعتراض على المهمة أو تقييم العامل
- **THEN** يُطلب منه الدخول أولاً ولا يتغير شيء حتى يدخل

#### Scenario: The link has expired or never existed

- **WHEN** فُتح رابط مضى عليه أكثر من 72 ساعة، أو رابط مجهول، أو رابط عُدّل فيه أي حرف
- **THEN** تُعرض الصفحة نفسها «الرابط غير صالح أو منتهٍ» مع عرض الدخول
- **AND** لا تظهر أي بيانات مهمة ولا تذكر الصفحة أي الحالات هي

#### Scenario: Photo addresses are short-lived even while the link is valid

- **WHEN** استُعمل بعد 6 دقائق عنوان صورة أُخذ من تقرير مفتوح
- **THEN** لم يعد يعمل، مع أن رابط التقرير نفسه ما زال صالحاً

#### Scenario: The link is forwarded

- **WHEN** حوّل `host_owner` الرابط إلى محاسبه خلال الـ72 ساعة
- **THEN** يرى المحاسب التقرير نفسه ولا شيء أكثر منه

#### Scenario: A host asks for a fresh link

- **WHEN** طلب `host_owner` مسجَّل الدخول رابطاً لتقرير إحدى مهامه المكتملة بعد انتهاء الرابط الأول
- **THEN** يصدر رابط جديد لتلك المهمة وحدها
- **AND** يُرفض طلب رابط لمهمة مؤسسة أخرى

#### Scenario: The page is kept out of search and caches

- **WHEN** فُتحت صفحة تقرير
- **THEN** تطلب من المتصفحات والذاكرات المؤقتة ومحركات البحث ألا تخزّنها ولا تفهرسها

### Requirement: Every sign-in event is recorded without the code, and only ops reads the record

يجب على النظام (SHALL) أن يسجّل كل حدث دخول (طلب رمز، تسليم أو فشل، تحقّق ناجح أو خاطئ، قفل، تسجيل مضيف، اختيار دور، إنشاء دعوة أو استعمالها أو إلغاؤها، إصدار رابط تقرير وفتحه، نهاية جلسة)، دون الرمز نفسه ودون الرقم كاملاً، بسجلّ لا يُعدَّل ولا يُحذف، يقرؤه `ops` وحده ويبحث فيه بإدخال الرقم كاملاً.

#### Scenario: A wrong code is recorded

- **WHEN** أدخل `worker` رمزاً خاطئاً
- **THEN** يُسجَّل حدث بوقته ونتيجته والرقم بصيغة مقنَّعة
- **AND** لا يُخزَّن الرمز الذي كُتب في أي مكان

#### Scenario: Ops investigates a number

- **WHEN** أدخل `ops` رقم جوال كاملاً في بحث الأحداث
- **THEN** تُعرض أحداث ذلك الرقم بترتيب زمني

#### Scenario: Other roles cannot read the record

- **WHEN** حاول `host_owner` أو `partner_admin` أو `worker` قراءة أحداث الدخول
- **THEN** لا يُعاد شيء

#### Scenario: The record cannot be altered

- **WHEN** حاول أي دور، حتى `ops`، تغيير حدث دخول مسجَّل أو حذفه
- **THEN** تُرفض المحاولة

### Requirement: The platform's sign-in settings are proven on every deployment and every 15 minutes

يجب على النظام (SHALL) أن يتحقّق، قبل أن يُعدّ أي نشر ناجحاً وكل 15 دقيقة بعده، من أن التأكيد التلقائي للجوال مُطفأ، وأن قناة إرسال الرمز موصولة، وأن الدخول بالبريد والدخول المجهول مُعطَّلان، وأن حارس منع كلمات المرور على الهويات قائم، وأن يُفشل النشر وينبّه `ops` عند أي انحراف، دون أن يرسل رسالة حقيقية.

#### Scenario: Automatic phone confirmation is on

- **WHEN** وجد فحص النشر أن التأكيد التلقائي لأرقام الجوال مفعَّل
- **THEN** يُعلَّم النشر بالفشل وتبقى النسخة السابقة حيّة

#### Scenario: Someone switches it on later

- **WHEN** فعّل مسؤول التأكيد التلقائي من لوحة المنصّة الساعة 10:07 بتوقيت Asia/Riyadh
- **THEN** يُنبَّه `ops` قبل 10:22 بتوقيت Asia/Riyadh
- **AND** يذكر التنبيه أي إعداد تغيّر وقيمته المقيسة

#### Scenario: The delivery channel is not wired

- **WHEN** وجد الفحص أن المنصّة لا تسلّم الرموز إلى نقطة التسليم في التطبيق
- **THEN** يُعلَّم النشر بالفشل ويُنبَّه `ops`

#### Scenario: Email or anonymous sign-in is enabled

- **WHEN** وجد الفحص أيّاً منهما مفعَّلاً
- **THEN** يُعلَّم النشر بالفشل

#### Scenario: The guard against passwords on identities is missing

- **WHEN** وجد الفحص أن حارس منع كلمات المرور على الهويات غير موجود أو معطَّل
- **THEN** يُعلَّم النشر بالفشل ويُنبَّه `ops`

#### Scenario: Every setting is as required

- **WHEN** طابقت كل الإعدادات المفحوصة القيم المطلوبة
- **THEN** ينجح الفحص ويذكر كل إعداد بقيمته المقيسة
- **AND** لم تُرسل أي رسالة إلى أي جوال أثناء الفحص
