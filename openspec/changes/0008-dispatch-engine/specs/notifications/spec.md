## ADDED Requirements

### Requirement: Every offer queues exactly one new-offer notification for the offered partner

يجب (SHALL) أن يُدرج النظام في الصندوق الصادر إشعاراً واحداً بعنوان «عرض جديد» لـ`partner_admin`
الشريك المعروض عليه، لكل عرض يُنشأ بأي طريق (توزيع تلقائي، بثّ، إعادة عرض من `ops`)، بالعربية،
ويحمل نافذة المهمة وحيّها وموعد انتهاء المهلة، دون أي بيان لضيف.

#### Scenario: Sequential offer, then the backup

- **WHEN** تُعرض المهمة على الشريك الأساسي الساعة 10:00 بتوقيت الرياض ثم ينتهي عرضه 10:30
  فتُعرض على الاحتياطي
- **THEN** يُدرج إشعار «عرض جديد» واحد للأساسي عند 10:00 وإشعار واحد للاحتياطي عند 10:30
- **AND** يذكر كل منهما موعد انتهاء مهلة عرضه هو

#### Scenario: Broadcast

- **WHEN** تُبثّ مهمة slack فيها 90 دقيقة على شريكين في اللحظة نفسها
- **THEN** يُدرج إشعاران، واحد لكل `partner_admin`، ولا يُدرج لأي منهما أكثر من واحد

#### Scenario: Ops re-offers to a partner whose earlier offer lapsed minutes ago

- **WHEN** انتهى عرض الشريك P2 الساعة 10:30 ثم يعيد `ops` عرض المهمة عليه الساعة 10:35
- **THEN** يصل P2 إشعار «عرض جديد» عن العرض الجديد
- **AND** لا يُحجب هذا الإشعار بوصفه تكراراً للأول لأن كل عرض موضوع مستقل

### Requirement: A private-partner assignment is announced to the assigned worker in the worker's language

يجب (SHALL) أن يُدرج النظام إشعار تعيين للعامل الذي أُسنِدت إليه المهمة تلقائياً من شريك
خاص بلا عرض، بلغة العامل المخزَّنة لا لغة المُرسِل. أما إشعار تعيين العامل اليدوي من
`partner_admin` فليس من هذا التغيير.

#### Scenario: Worker who reads Urdu is auto-assigned

- **WHEN** تُسند مهمة تلقائياً لشريك خاص الساعة 10:01 يوم 2026-11-04 وعامله الوحيد لغته
  المخزَّنة الأردية
- **THEN** يُدرج إشعار تعيين واحد للعامل بالقالب الأردي
- **AND** لا يُدرج إشعار «عرض جديد»

#### Scenario: Arabic-reading worker

- **WHEN** يُسند التوزيع مهمة لشريك خاص وعامله الوحيد لغته العربية
- **THEN** يُدرج إشعار تعيين واحد بالقالب العربي

### Requirement: Escalation queues an ops notification stating the reason and the time left

يجب (SHALL) أن يُدرج النظام إشعاراً داخل التطبيق لـ`ops` عند كل تصعيد للمهمة إلى `escalated`
ينصّ على السبب (رفض الاثنين، لا قبول، السعة ممتلئة، لا هامش، شريك لا يطابق المضيف) وعلى
الزمن المتبقي حتى بداية النافذة، وأن يكون لكل تصعيد إشعار واحد.

#### Scenario: Both partners declined

- **WHEN** يرفض الاحتياطي الساعة 10:20 يوم 2026-11-04 بعد أن رفض الأساسي الساعة 10:07، ونافذة
  المهمة تبدأ 2026-11-05 الساعة 12:00
- **THEN** يُدرج إشعار واحد لـ`ops` بسبب «رفض الاثنين» ويذكر أن بداية النافذة بعد 25 ساعة و40 دقيقة

#### Scenario: Escalated again after an ops re-offer

- **WHEN** يعيد `ops` عرض المهمة فلا يقبل أحد فتتصعّد مرة ثانية
- **THEN** يُدرج إشعار ثانٍ لـ`ops` عن التصعيد الثاني، ولا يُعدّ تكراراً للأول

### Requirement: Predicted-lateness alerts are queued once per stage per episode

يجب (SHALL) أن يُدرج النظام تنبيه تأخر واحداً لـ`partner_admin` عند أول تنبؤ بالتأخر في نوبة
ما، وتنبيهاً واحداً لـ`ops` إن بقيت النوبة قائمة بعد 10 دقائق، وألا يُدرج شيئاً لنوبة محيت قبل
مرحلتها، وأن تبدأ نوبة لاحقة للمهمة نفسها مرحلتيها من جديد.

#### Scenario: A full episode

- **WHEN** يتوقع الفحص تأخر مهمة الساعة 14:01 ويبقى التنبؤ قائماً حتى 14:11
- **THEN** يُدرج تنبيه لـ`partner_admin` عند 14:01 وتنبيه لـ`ops` عند 14:11
- **AND** لا يُدرج أي تنبيه آخر لهذه النوبة مهما تكرر الفحص

#### Scenario: Cleared before the ops stage

- **WHEN** يُمحى التنبؤ الساعة 14:06 لأن العامل ضغط «في الطريق»
- **THEN** لا يُدرج تنبيه لـ`ops`

#### Scenario: A second episode on the same task

- **WHEN** تنتهي النوبة الأولى بمحو التنبؤ، ثم يعود التنبؤ بالتأخر لاحقاً لأي سبب
- **THEN** يُدرج تنبيه جديد لـ`partner_admin` للنوبة الجديدة

### Requirement: Partners holding a pending offer are told when the task is cancelled

يجب (SHALL) أن يُدرج النظام إشعار إلغاء لكل `partner_admin` كان لديه عرض معلّق حين أُلغيت
المهمة، حتى لا يبقى لديه عرض معلّق في ذاكرته أو في محادثته.

#### Scenario: Cancelled while broadcast

- **WHEN** تُلغى مهمة مبثوثة لشريكين الساعة 10:12
- **THEN** يُدرج إشعار إلغاء واحد لكل من `partner_admin` الاثنين
- **AND** لا يُدرج إشعار لشريك لم يكن لديه عرض معلّق

### Requirement: Dispatch notifications are written in the same transaction as the event they announce

يجب (SHALL) ألا يوجد إشعار توزيع لحدث لم يُثبَّت، وألا يفقد حدثٌ مثبَّت إشعاره، وألا يضاعف
تداخل تشغيلين من الفحص الدوري أي إشعار.

#### Scenario: The event is rolled back

- **WHEN** يُنشأ عرض ثم تُلغى المعاملة بسبب خطأ في الخطوة التالية منها
- **THEN** لا يبقى في الصندوق الصادر أي إشعار عن ذلك العرض

#### Scenario: Two periodic checks overlap

- **WHEN** يبدأ فحصان دوريان في الدقيقة نفسها ويرى كلاهما المهمة نفسها جاهزة للعرض
- **THEN** يُنشأ عرض واحد وإشعار واحد لها
