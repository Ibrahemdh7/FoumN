## MODIFIED Requirements

### Requirement: OTP is delivered exclusively through a local Saudi SMS gateway or a WhatsApp authentication template, never a foreign SMS provider

يجب على النظام (SHALL) أن يرسل رموز التحقّق لتسجيل الدخول وللتحقّق من الجوال فقط عبر بوابة رسائل سعودية محلية مسجّلة (Unifonic أو Msegat) أو قالب مصادقة واتساب معتمد، وألا يمرّرها (SHALL NOT) عبر أي مجمّع رسائل دولي لأن رسائله تُرشَّح للأرقام السعودية؛ وأن يرسل رسالة واحدة لكل طلب ولو أعادت المنصّة المحاولة، إلى أرقام الجوال السعودية وحدها، بنص لا يحمل غير اسم التطبيق والرمز، وألا يستعمل بوابة الرسائل النصية لغير رموز الدخول، وألا يكتب الرمز ولا الرقم كاملاً في أي سجلّ أو شاشة.

#### Scenario: A host requests an OTP for login

- **WHEN** a host requests a login OTP
- **THEN** the code is delivered through the configured local gateway or the
  WhatsApp authentication template — never a foreign SMS route

#### Scenario: The platform retries the same request

- **WHEN** كررت منصّة المصادقة نداء التسليم لطلب رمز واحد لأنها لم تتلقَّ جواباً في الوقت المناسب
- **THEN** يتلقى الجوال رسالة واحدة بالضبط عن ذلك الطلب
- **AND** لا يُولَّد رمز ثانٍ من التكرار

#### Scenario: The message carries nothing else

- **WHEN** تلقّى `worker` رمز دخول
- **THEN** تحتوي الرسالة اسم التطبيق والرمز فقط
- **AND** لا تحتوي رابطاً ولا اسم شخص ولا أي تفصيل مهمة

#### Scenario: A delivery call for a non-Saudi number

- **WHEN** وصل نداء تسليم لرقم ليس جوالاً سعودياً
- **THEN** لا يُرسل شيء إلى أي بوابة ويُرفض النداء

#### Scenario: The code and the full number stay out of records

- **WHEN** سُلِّم رمز أو فشل تسليمه
- **THEN** لا يظهر الرمز ولا الرقم كاملاً في سجلات التطبيق ولا في شاشات المشغّلين ولا في سجل أحداث الدخول

#### Scenario: The SMS gateway is used for sign-in codes only

- **WHEN** صدرت دعوة جديدة إلى عامل أو شريك
- **THEN** لا تُرسل أي رسالة عبر بوابة الرسائل النصية
- **AND** يُجدول رابط الدعوة عبر واتساب

### Requirement: A reply opens a 24-hour free-messaging window, and consent is recorded at sign-up

يجب على النظام (SHALL) أن يتتبّع لكل مستلم أن أي رد وارد يفتح نافذة 24 ساعة تُرسل فيها الرسائل الحرة بدل رسائل القوالب المدفوعة، وأن يسجّل موافقة الاشتراك في واتساب لكل مضيف وشريك وعامل في لحظة إقراره الصريح بها عند التسجيل أو عند قبول الدعوة، لا بأثر رجعي ولا بخانة مفعّلة مسبقاً، وألا يرسل رسالة واتساب إلى من لم يُقرّ بها، باستثناء رابط الدعوة الأول إلى الرقم المدعوّ.

#### Scenario: Recipient replies to a template message

- **WHEN** a recipient sends any WhatsApp reply
- **THEN** the system records that their 24-hour free window is open from
  that reply's timestamp

#### Scenario: Host completes registration

- **WHEN** أتمّ مضيف التحقق من جواله أثناء التسجيل وأقرّ صراحةً باستلام رسائل واتساب
- **THEN** يُسجَّل زمن موافقته على واتساب في تلك اللحظة

#### Scenario: A partner or worker accepts an invitation

- **WHEN** قبل `partner_admin` أو `worker` دعوة وأقرّ صراحةً باستلام رسائل واتساب
- **THEN** تُسجَّل موافقته في تلك اللحظة، له وحده

#### Scenario: The person does not agree

- **WHEN** أتمّ `host_owner` التسجيل دون أن يوافق على رسائل واتساب
- **THEN** لا تُسجَّل موافقة ولا تُرسل إليه رسالة واتساب
- **AND** لا تظهر الموافقة مفعّلة مسبقاً أبداً

#### Scenario: The first invitation message to an invited number

- **WHEN** أُصدرت دعوة إلى رقم لم يوافق بعد على رسائل واتساب
- **THEN** تُرسل إليه رسالة الدعوة الأولى وحدها، بقيد رسالة واحدة لكل رقم كل 24 ساعة
- **AND** لا تُرسل إليه أي رسالة أخرى قبل إقراره

## ADDED Requirements

### Requirement: A sign-in code is never queued for later delivery

يجب على النظام (SHALL) أن يرسل رمز الدخول في لحظة طلبه أو يرفض الطلب مع إبلاغ المستخدم، وألا يضعه (SHALL NOT) في طابور الإشعارات ولا يعيد محاولة إرساله بعد انتهاء صلاحيته، لأن رمزاً يصل متأخراً يضلّل المستخدم ولا ينفعه.

#### Scenario: The gateway is slow

- **WHEN** طلب `host_owner` رمزاً ولم تؤكّد أي بوابة الإرسال خلال 5 ثوانٍ
- **THEN** يُبلَّغ بأن الطلب لم يُرسَل ويستطيع الطلب مجدداً ضمن الحدود
- **AND** لا تُعاد المحاولة الأولى لاحقاً في الخلفية

#### Scenario: The notification drain runs

- **WHEN** عمل تفريغ الإشعارات المجدول بينما طلب دخول معلّق
- **THEN** لا يرسل التفريغ ولا يعيد إرسال أي رمز دخول
