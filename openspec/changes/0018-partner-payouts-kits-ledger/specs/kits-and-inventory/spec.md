## ADDED Requirements

### Requirement: Two standard kit tiers are priced and filled per unit type

يجب (SHALL) أن يقدّم النظام فئتين قياسيتين لحقيبة المستهلكات: أساسية بسعر 2,500 هللة وموسّعة بسعر 3,500 هللة (شاملة الضريبة، والموسّعة قيمة مؤقتة تُراجَع بعد مقابلات الأسبوع صفر)، لكل منهما قائمة بنود محدّدة لكل نوع وحدة، وأن يحاسب بسعر الفئة أياً كان نوع الوحدة.

#### Scenario: A host views the basic kit for a studio

- **WHEN** يطّلع `host_owner` على الحقيبة الأساسية المعروضة لوحدة `studio`
- **THEN** يجد فيها منشفتي حمام ومنشفتي يد (استخدام واحد) وصابوناً وشامبو وطقم أسنان وورق تواليت وكيسي نفايات
- **AND** يُعرض سعرها 2,500 هللة شاملة الضريبة دون سطر ضريبة يُضاف فوقها

#### Scenario: The extended kit adds items to the basic ones

- **WHEN** يطّلع `host_owner` على الحقيبة الموسّعة لوحدة `2br`
- **THEN** يجد فيها كل بنود الحقيبة الأساسية لنوع الوحدة هذا مضافاً إليها أربع قوارير ماء وقهوة وشاي وسكر ومناديل
- **AND** يُعرض سعرها 3,500 هللة شاملة الضريبة

#### Scenario: The same tier on a larger unit

- **WHEN** يقارن `host_owner` الحقيبة الأساسية لـ `studio` بالحقيبة الأساسية لـ `3br`
- **THEN** تتطابق أنواع البنود وتزيد كميات مستهلكات الحمام في الـ `3br`
- **AND** يكون سعر كلتيهما 2,500 هللة

### Requirement: Kit consumption is recorded only when the worker confirms placement, and only once per task

يجب (SHALL) أن يخصم النظام الحقيبة من مخزون الشريك فقط حين يؤكد العامل وضعها للمهمة بصورة، وألّا يخصمها لمجرد إكمال المهمة، وأن يسجّل خصماً واحداً على الأكثر للمهمة مهما تكرّر إرسال التأكيد.

#### Scenario: A task is completed without a kit confirmation

- **WHEN** يُكمل عامل مهمة لها حقيبة مسندة دون أن يؤكد الحقيبة بصورة
- **THEN** لا يُسجَّل أي خصم لتلك المهمة
- **AND** لا تُحمَّل الحقيبة على المضيف

#### Scenario: The confirmation is submitted twice

- **WHEN** يصل تأكيد الحقيبة نفسه إلى النظام مرتين، كأن يُعاد من طابور رفع غير متصل
- **THEN** يُسجَّل خصم واحد فقط بمقدار حقيبة واحدة للمهمة
- **AND** ينقص رصيد الشريك بواحد لا باثنين

#### Scenario: Two confirmations compete for the last kit

- **WHEN** يؤكد عاملان لشريك واحد حقيبتين على مهمتين مختلفتين في اللحظة نفسها ولم تبقَ إلا حقيبة واحدة
- **THEN** تُوسم إحدى المهمتين «موضوعة» والأخرى «لا حقيبة»
- **AND** يكون رصيد الشريك صفراً لا سالباً

### Requirement: A task whose kit is unavailable still completes, is marked "no kit", and is not charged for it

يجب (SHALL) أن يوسم النظام المهمة «لا حقيبة» بدل أن يعطّل إكمالها حين تُؤكَّد حقيبتها ورصيد الشريك منها صفر، وأن يستبعد ثمن الحقيبة مما يُحصَّل من المضيف عن تلك المهمة، وأن يجعل المهمة ظاهرة لـ `ops`.

#### Scenario: The partner has no basic kits left

- **WHEN** يؤكد عامل الحقيبة الأساسية على مهمة ورصيد الشريك منها صفر
- **THEN** تُوسم المهمة «لا حقيبة» ولا يُمنع العامل من إكمالها
- **AND** لا يُنشأ قيد في الدفتر ويُستبعد سطر الحقيبة من ما يُحصَّل من المضيف

#### Scenario: Ops reviews tasks completed without a kit

- **WHEN** تفتح `ops` قائمة المهام الموسومة «لا حقيبة» في آخر سبعة أيام
- **THEN** تُعرض كل مهمة مع شريكها والحقيبة التي نقصت

### Requirement: A partner's kit balance can never be negative

يجب (SHALL) أن يرفض النظام أي حركة مخزون تُنزل رصيد شريك من حقيبة تحت الصفر، أياً كان المسار الذي سجّلها.

#### Scenario: A negative movement larger than the balance

- **WHEN** تُحاوَل حركة بمقدار سالب 5 حقائب لشريك رصيده منها 3
- **THEN** تُرفض برسالة تذكر الرصيد الحالي 3
- **AND** يبقى الرصيد 3

### Requirement: Ledger entries are never edited or deleted; a mistake is corrected by a new entry

يجب (SHALL) أن يرفض النظام أي محاولة لتغيير قيد قائم في الدفتر أو حذفه من أي دور بما فيه `ops`، وألّا يُصحَّح قيد خاطئ إلا بإلحاق تعديل معاكس بسبب.

#### Scenario: Ops tries to delete a delivery entry

- **WHEN** تحاول `ops` حذف أو تعديل قيد تسليم سُجّل خطأً
- **THEN** تُرفض المحاولة ويبقى القيد كما هو

#### Scenario: Ops corrects a delivery recorded as 50 instead of 40

- **WHEN** تُلحق `ops` تعديلاً سالب 10 بالسبب «التسليم مُعدَّ خطأً»
- **THEN** ينقص رصيد الشريك بـ 10
- **AND** يبقى القيد الأصلي والتصحيح ظاهرين بفاعليهما

### Requirement: A delivery recorded by ops is confirmed or contested by the partner manager

يجب (SHALL) أن يتيح النظام لـ `ops` تسجيل تسليم حقائب لشريك، وأن يضيف الكمية المسلَّمة إلى رصيد الشريك لحظة التسجيل، وأن يطلب من مدير الشريك تأكيد الاستلام، وأن يضع التسليم على قائمة متابعة `ops` حين يبلّغ المدير كمية مختلفة أو لا يردّ خلال 72 ساعة.

#### Scenario: Ops delivers 50 basic kits

- **WHEN** تسجّل `ops` تسليم 50 حقيبة أساسية لشريك
- **THEN** يرتفع رصيد الشريك بـ 50 فوراً
- **AND** يُشعَر مدير الشريك ويرى التسليم بانتظار تأكيده

#### Scenario: The manager confirms receipt

- **WHEN** يؤكد مدير الشريك أنه استلم 50 حقيبة
- **THEN** يُوسم التسليم «مستلماً» بوقت التأكيد
- **AND** لا يتغيّر الرصيد

#### Scenario: The manager reports a shortfall

- **WHEN** يبلّغ مدير الشريك أن 42 حقيبة فقط وصلت
- **THEN** يُوسم التسليم «متنازعاً عليه» بالكمية المُبلَّغ عنها 42 ويظهر لـ `ops`
- **AND** لا يتغيّر الرصيد إلى أن تسجّل `ops` تعديلاً بسبب

#### Scenario: No response within 72 hours

- **WHEN** تمضي 72 ساعة على تسجيل تسليم دون تأكيد
- **THEN** يُنبَّه `ops` بأن التسليم غير مؤكَّد
- **AND** لا يتغيّر الرصيد

## MODIFIED Requirements

### Requirement: A low-stock alert fires when a partner's balance drops under a week of typical consumption

يجب (SHALL) أن ينبّه النظام الشريك و `ops` معاً حين ينزل رصيد الشريك من حقيبة ما تحت معدل استهلاكه الأسبوعي المعتاد منها، والمعدل المعتاد هو متوسط استخدام الشريك الأسبوعي لتلك الحقيبة في آخر أربعة أسابيع، أو سبع حقائب أسبوعياً إلى أن يتوفر له أربعة عشر يوماً من التاريخ.

#### Scenario: Balance crosses the weekly-consumption threshold

- **WHEN** يُنزل خصم حقيبة لمهمة رصيد الشريك من تلك الحقيبة
  تحت معدل استهلاكه الأسبوعي المعتاد
- **THEN** يُنبَّه مدير الشريك و `ops` معاً

#### Scenario: A task has no kit available

- **WHEN** لا يكون للحقيبة المسندة إلى مهمة رصيد متاح عند الشريك
  لحظة التأكيد
- **THEN** تُوسم المهمة «لا حقيبة» بدل تعطيل إكمالها،
  ويُستبعد سطر الحقيبة من فاتورة المهمة

#### Scenario: A partner with four weeks of history

- **WHEN** يستخدم شريك 72 حقيبة أساسية في آخر 28 يوماً ويبلغ رصيده بعد خصم 17
- **THEN** يكون معدل الاستهلاك الأسبوعي المعتاد 18 والرصيد 17 تحته
- **AND** يُنبَّه مدير الشريك و `ops`

#### Scenario: A new partner without history

- **WHEN** ينزل رصيد شريك أول استخدام له لحقيبة قبل خمسة أيام إلى 6
- **THEN** تكون العتبة المطبَّقة الافتراضية سبعاً أسبوعياً
- **AND** يُنبَّه مدير الشريك و `ops`

### Requirement: A manual adjustment always requires a reason and is attributed to whoever made it

يجب (SHALL) أن يشترط النظام سبباً نصياً لأي تعديل يدوي للمخزون، وأن يسجّل من أجراه، وأن يُبقي التعديل قيداً عادياً في الدفتر لا تصحيحاً صامتاً مميَّزاً، وأن يرفض أي تعديل سالب أكبر من رصيد الشريك الحالي.

#### Scenario: Ops corrects a miscount

- **WHEN** تُدخل `ops` تعديلاً يدوياً لرصيد حقيبة شريك (موجباً أو سالباً) مع سبب
- **THEN** يُلحَق قيد بـ `reason = adjustment` ومقدار التعديل ونص السبب ومعرّف مستخدم `ops` الفاعل
- **AND** يظهر في رصيد الشريك وفي سجل التدقيق بالطريقة نفسها التي يظهر بها في الدفتر

#### Scenario: Adjustment attempted without a reason

- **WHEN** يُقدَّم تعديل يدوي بلا نص سبب
- **THEN** يُرفض — فكل تعديل يجب أن يحمل سبباً

#### Scenario: Adjustment larger than the balance

- **WHEN** تقدّم `ops` تعديلاً سالب 12 بسبب لشريك رصيده 9
- **THEN** يُرفض برسالة تذكر الرصيد الحالي 9
- **AND** لا يُنشأ أي قيد في الدفتر
