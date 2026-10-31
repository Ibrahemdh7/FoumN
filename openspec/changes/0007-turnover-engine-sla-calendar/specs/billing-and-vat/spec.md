## MODIFIED Requirements

### Requirement: A task deducts from the unit's active monthly plan balance when one exists, otherwise it is priced as pay-as-you-go or overage

على النظام (SHALL) أن يخصم المهمة المولَّدة من رصيد دوران الباقة الشهرية الفعّالة للوحدة إن كانت مشتركة في باقة، وأن يسعّرها كتجاوز (إن استُنفدت دورانات الباقة) أو كدفع-عند-الطلب مستقل (إن لم تكن للوحدة باقة فعّالة) بخلاف ذلك. وتُسعَّر مهمة `deep` بسعر التنظيف العميق لا بسعر الدوران أبداً: سعر الباقة العميق لوحدة مشتركة، والسعر العميق المنشور لنوع وحدتها لغير المشتركة.

#### Scenario: Unit has an active plan with remaining turnovers

- **WHEN** تُنشأ مهمة لوحدة مشتركة في باقة شهرية ما زال فيها دورانات متبقية في الفترة الحالية
- **THEN** تستهلك المهمة دوراناً واحداً من رصيد الباقة
- **AND** لا تُفوتَر المهمة نفسها على حدة (دُفعت مسبقاً عبر الباقة)

#### Scenario: Unit's plan is exhausted for the period

- **WHEN** تُنشأ مهمة لوحدة استُنفدت دورانات باقتها في الفترة الحالية
- **THEN** تُسعَّر المهمة بسعر التجاوز في الباقة وتُضاف إلى الفاتورة التالية

#### Scenario: Unit has no active plan

- **WHEN** تُنشأ مهمة لوحدة بلا باقة شهرية فعّالة
- **THEN** تُسعَّر بسعر الدفع-عند-الطلب المستقل لنوع وحدتها ونوع مهمتها وتُضاف إلى الفاتورة التالية

#### Scenario: A long stay checks out of a unit with no active plan

- **WHEN** تُنشأ مهمة `deep` لوحدة `2br` بلا باقة شهرية فعّالة
- **THEN** يكون سعرها الأساسي هو سعر التنظيف العميق المنشور لـ`2br`: 12,900 هللة (129.00 ر.س)
- **AND** لا تُسعَّر بسعر دوران `2br` بالدفع-عند-الطلب

#### Scenario: A long stay checks out of a unit on a plan

- **WHEN** تُنشأ مهمة `deep` لوحدة على باقة فعّالة سعرها العميق 11,500 هللة (115.00 ر.س)
- **THEN** يكون سعرها الأساسي 11,500 هللة
- **AND** لا تُسعَّر بالسعر العميق المنشور لنوع الوحدة

## ADDED Requirements

### Requirement: A deep task adds its kit and urgency amounts once, and its invoice keeps VAT inside the price

على النظام (SHALL) أن يضيف مبلغ الحقيبة، وعند قصر المهلة رسم الاستعجال، إلى أساس مهمة `deep` مرة واحدة فقط، وأن يعرض فاتورتها والضريبة داخل المجموع كأي مهمة أخرى.

#### Scenario: Deep clean with a kit and enough notice

- **WHEN** تُنشأ مهمة `deep` لوحدة `2br` بلا باقة، بمهلة كافية، مع حقيبة مستهلكات سعرها 2,500 هللة (25.00 ر.س)
- **THEN** يكون سعر المهمة 12,900 أساس + 2,500 حقيبة = 15,400 هللة (154.00 ر.س)

#### Scenario: Short-notice deep clean with a kit

- **WHEN** تُنشأ المهمة نفسها داخل نافذة قصر المهلة برسم استعجال 3,000 هللة (30.00 ر.س)
- **THEN** يكون سعر المهمة 12,900 + 3,000 + 2,500 = 18,400 هللة (184.00 ر.س)
- **AND** يظهر رسم الاستعجال مرة واحدة

#### Scenario: A deep clean invoice reconciles

- **WHEN** تحمل فاتورة مضيف مهمة `deep` واحدة لـ`2br` بسعر 12,900 هللة (129.00 ر.س) ولا شيء غيرها
- **THEN** تعرض 11,217 هللة صافياً و1,683 هللة ضريبة
- **AND** يساوي 11,217 زائد 1,683 المبلغَ 12,900 تماماً دون ضريبة تُضاف فوقه

### Requirement: A published rate set is complete for every task type it prices

على النظام (SHALL) أن يرفض نشر سعر أساسي لنوع وحدة يفتقر إلى سعره العميق أو العكس، وأن يسمّي السعر الناقص في الرفض، حتى لا يكون لأي نوع وحدة سعر دوران بلا سعر عميق.

#### Scenario: Ops publishes a turnover rate without a deep rate

- **WHEN** تنشر العمليات (ops) سعر دوران بالدفع-عند-الطلب لـ`3br` دون سعر عميق
- **THEN** يُرفض النشر بخطأ يسمّي `3br` والسعر العميق الناقص
- **AND** تبقى الأسعار المنشورة سابقاً كما هي

#### Scenario: Ops publishes both rates together

- **WHEN** تنشر العمليات (ops) لـ`3br` سعر دوران 11,000 هللة (110.00 ر.س) وسعراً عميقاً 16,900 هللة (169.00 ر.س)
- **THEN** يسري السعران على المهام المنشأة بعد ذلك
- **AND** تحتفظ المهام المنشأة قبل ذلك بالسعر المثبّت عند إنشائها

### Requirement: A verified task with no price is held out of billing and ops is alerted before any invoice is issued

على النظام (SHALL NOT) ألا يحمّل المضيف مهمةً بلغت `verified` بلا سعر، وعليه (SHALL) أن ينبّه العمليات مرة واحدة لكل مهمة مسمّياً نوع الوحدة ونوع المهمة، وأن يتيح للعمليات تسعيرها لاحقاً من السعر المنشور فيظهر عليها تحميل واحد في فاتورة المضيف المفتوحة التالية. أما مهمة مغطاة بباقة فعّالة، ومهمة `reclean` محمَّلة على الشريك، ومهمة وحدة شريكها الخاص، فسعرها صفر أو الحقيبة وحدها عن قصد ولا تُطلق التنبيه.

#### Scenario: A task reaches verified with no price

- **WHEN** تبلغ مهمة من النوع `deep` لوحدة `2br` حالة `verified` ولم يُحدَّد لها سعر قط
- **THEN** لا يُنشأ سطر فاتورة بقيمة 0 هللة ويبقى مجموع فاتورة الأسبوع كما هو
- **AND** تُنبَّه العمليات (ops) بأن المهمة لا يمكن تسعيرها، مسمّيةً `2br` و`deep`
- **AND** يُطلَق التنبيه قبل إصدار فاتورة ذلك الأسبوع

#### Scenario: The same task is verified again after a dispute

- **WHEN** تتحول المهمة المحجوزة إلى `disputed` ثم تعود إلى `verified`
- **THEN** لا تُنبَّه العمليات مرة ثانية عن المهمة نفسها
- **AND** ما زال لا يوجد تحميل عليها

#### Scenario: A task covered by the plan is verified

- **WHEN** تبلغ `verified` مهمة تستهلك أحد دورانات الباقة المشمولة لوحدتها وسعرها 0 هللة عن قصد
- **THEN** لا تُنبَّه العمليات (ops)
- **AND** لا يُضاف أي تحميل إلى فاتورة المضيف

#### Scenario: A re-clean is verified

- **WHEN** تبلغ `verified` مهمة `reclean` محمَّلة على الشريك المقصّر
- **THEN** لا تُنبَّه العمليات (ops) ولا يُحمَّل المضيف

#### Scenario: Ops prices the held task

- **WHEN** تنشر العمليات (ops) سعر `2br` العميق المفقود 12,900 هللة (129.00 ر.س) وتطلب تسعير المهمة المحجوزة
- **THEN** تُسعَّر المهمة بـ12,900 هللة ويظهر تحميل واحد بـ12,900 هللة في فاتورة المضيف الأسبوعية المفتوحة التالية
- **AND** لا تتغير أي فاتورة صدرت سابقاً
- **AND** يتبع أساسُ تسوية الشريك السعرَ الجديد

#### Scenario: Ops tries to price it while the rate is still missing

- **WHEN** تطلب العمليات (ops) تسعير المهمة المحجوزة ولا يغطي أي سعر منشور نوع وحدتها ونوع مهمتها
- **THEN** يُرفض الطلب بخطأ يسمّي نوع الوحدة ونوع المهمة
- **AND** تبقى المهمة محجوزة

#### Scenario: A host or partner tries to price a held task

- **WHEN** يطلب مضيف (host_owner) أو مدير شريك (partner_admin) تسعير مهمة محجوزة
- **THEN** يُرفض الطلب وتبقى المهمة كما هي

### Requirement: A unit served by the host's own private partner carries no cleaning charge, only the kit

على النظام (SHALL) ألا يحمّل المضيف سعر تنظيف ولا رسم استعجال على مهمة وحدة شريكها الأساسي خاص، وأن يحمّله مبلغ الحقيبة إن وُجدت، وألا يتطلب سعراً منشوراً لتلك الوحدة، وألا يعدّ مجموعها الصغير مهمة بلا سعر.

#### Scenario: A turnover for a unit with a private partner and a kit

- **WHEN** تُولَّد مهمة `turnover` لوحدة `2br` شريكها الأساسي خاص، وحقيبتها الافتراضية سعرها 2,500 هللة (25.00 ر.س)
- **THEN** يكون أساس المهمة 0 هللة ويكون مجموعها 2,500 هللة (25.00 ر.س)
- **AND** لا يُضاف رسم استعجال حتى لو قصرت المهلة

#### Scenario: A private-partner unit without a published rate

- **WHEN** تُولَّد مهمة لوحدة شريكها خاص ولا سعر منشور لنوع وحدتها
- **THEN** تُنشأ المهمة ولا يُرفض الحجز
- **AND** لا تُنبَّه العمليات (ops) لغياب سعر عند بلوغها `verified`

#### Scenario: A unit without a private partner is unaffected

- **WHEN** تُولَّد مهمة لوحدة شريكها الأساسي من الشبكة
- **THEN** تُسعَّر بالسعر المنشور كالمعتاد

### Requirement: A host sees the price of a manual request before confirming it

على النظام (SHALL) أن يتيح للمضيف أن يرى سعر طلب التنظيف اليدوي قبل تأكيده، محسوباً بالقواعد نفسها التي تسعّر بها المهمة المنشأة، دون أن ينشئ مهمة أو يكتب شيئاً، وأن يرفض الاقتباس حين لا يغطي أي سعر منشور نوع الوحدة والنوع المطلوبين.

#### Scenario: A host quotes a deep clean

- **WHEN** يطلب المضيف (host_owner) اقتباس تنظيف عميق يدوي لوحدة `2br` من وحدات مؤسسته بنافذة ليست قصيرة المهلة وبلا حقيبة
- **THEN** يرى 12,900 هللة (129.00 ر.س)
- **AND** لا تُنشأ أي مهمة

#### Scenario: A host quotes a short-notice request

- **WHEN** يطلب المضيف (host_owner) اقتباس الطلب نفسه بنافذة تقل فيها slack عن 180 دقيقة
- **THEN** يرى 12,900 + 3,000 = 15,900 هللة (159.00 ر.س) ورسم الاستعجال مرة واحدة

#### Scenario: A quote for a combination with no published rate

- **WHEN** يطلب المضيف (host_owner) اقتباساً لنوع وحدة ونوع مهمة لا يغطيهما سعر منشور
- **THEN** يُرفض الاقتباس بخطأ يسمّي نوع الوحدة ونوع المهمة

#### Scenario: A host quotes for another organization's unit

- **WHEN** يطلب مضيف (host_owner) اقتباساً لوحدة لا تتبع مؤسسته، أو يطلبه مدير شريك (partner_admin)
- **THEN** يُرفض الطلب ولا يُكشف أي سعر
