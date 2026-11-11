## ADDED Requirements

### Requirement: A partner manager sees the state of every weekly transfer and why it is not yet paid

يجب (SHALL) أن يعرض النظام لمدير الشريك كل كشف أسبوعي مع حالة تحويله — مغلق بلا تحويل، محجوز، قيد التحويل، مدفوع، فاشل — وأن يعرض لكل كشف محجوز أو فاشل السبب بعربية بسيطة وجهة التواصل.

#### Scenario: A statement is held for a missing payout account

- **WHEN** يفتح `partner_admin` كشفاً محجوزاً لأن حساب التحويل غير مسجَّل
- **THEN** يعرض الكشف «محجوز» بالسبب «حساب التحويل غير مسجَّل»
- **AND** تخبر الشاشة المدير بأن عمليات FoumN ستتواصل معه دون كشف أي بيانات لشريك آخر

#### Scenario: A transfer failed

- **WHEN** يفتح `partner_admin` كشفاً فشل تحويله
- **THEN** يعرض الكشف «فاشل» بسبب المزوّد، والمبلغ المستحق للشريك دون تغيير

#### Scenario: A paid statement

- **WHEN** يفتح `partner_admin` كشفاً مدفوعاً
- **THEN** يعرض الكشف «مدفوع» بتاريخ الدفع ووقته بتوقيت Asia/Riyadh

### Requirement: The current week shows progress as counts only until the statement is closed

يجب (SHALL) أن يعرض النظام لمدير الشريك عن الأسبوع غير المغلق عدد المهام المعتمدة حتى الآن، وعدد المهام المكتملة التي ما زالت داخل نافذة الاعتراض، وعدد المهام المتنازَع عليها المرحَّلة، وألّا يعرض مبلغاً للأسبوع المفتوح.

#### Scenario: Mid-week view

- **WHEN** يفتح `partner_admin` شاشة التحويلات يوم الأربعاء وفيها 9 مهام معتمدة و4 مكتملة داخل نافذة الاعتراض ومهمة واحدة متنازَع عليها
- **THEN** يعرض الأسبوع المفتوح الأعداد 9 و4 و1
- **AND** لا يُعرض أي مبلغ للأسبوع المفتوح

#### Scenario: A week with no statement yet

- **WHEN** يفتح `partner_admin` جديد شاشة التحويلات قبل إغلاق أي كشف
- **THEN** تشرح الشاشة أن أول كشف يُغلق الاثنين 08:00 ولا تعرض جدولاً فارغاً

### Requirement: A partner manager exports a statement for their own records

يجب (SHALL) أن يتيح النظام لمدير الشريك تنزيل أي كشف من كشوفه ملفاً جدولياً يسرد كل سطر بتاريخه ووسم وحدته ونوعه ونصيبه بالريال بخانتين عشريتين مع مجموع الكشف.

#### Scenario: Exporting a paid statement

- **WHEN** يصدّر `partner_admin` كشفاً من 41 مهمة معتمدة مجموعه 328,000 هللة
- **THEN** يحوي الملف 41 سطر مهمة والمجموع 3,280.00
- **AND** يُفتح النص العربي سليماً في برنامج الجداول

#### Scenario: Exporting another partner's statement

- **WHEN** يطلب `partner_admin` تصدير كشف يخص شريكاً آخر
- **THEN** لا يُنتَج أي ملف

### Requirement: A partner never sees the host's price or FoumN's margin

يجب (SHALL) أن يعرض النظام للشريك في كل سطر من الكشف نصيبه وحده، وألّا يكشف سعر المضيف ولا مبلغ الضريبة ولا نسبة النصيب ولا أساس الحساب ولا هامش FoumN في أي كشف أو تصدير أو شاشة مخزون.

#### Scenario: A statement line for a 7,000-halala task

- **WHEN** يعرض `partner_admin` سطر مهمة دفع المضيف عنها 7,000 هللة
- **THEN** يعرض السطر النصيب 5,174 هللة
- **AND** لا يظهر في الشاشة ولا في الملف المصدَّر 7,000 ولا 6,087 ولا 913 ولا النسبة

## MODIFIED Requirements

### Requirement: Kit inventory is tracked as a ledger that matches deliveries against consumption

يجب (SHALL) أن يحتفظ النظام بدفتر مخزون حقائب لكل شريك يسجّل التسليمات الداخلة واستهلاك المهام الخارج، وأن يعرض رصيد كل حقيبة ومعدل استهلاكها الأسبوعي المعتاد وعلامة مخزون منخفض، وأن ينبّه حين ينزل مخزون الشريك المتبقي تحت استهلاك أسبوع معتاد، وأن يتيح لمدير الشريك رؤية رصيده الحالي مطابقاً للدفتر.

#### Scenario: Kit is consumed on a completed task

- **WHEN** يؤكد عامل استخدام حقيبة بصورة على مهمة (وفق `task-execution`)
- **THEN** يسجّل دفتر مخزون الشريك خصماً يشير إلى تلك المهمة

#### Scenario: Stock drops below a week's consumption

- **WHEN** ينزل مخزون الحقائب المتبقي لشريك تحت معدل استهلاكه الأسبوعي المعتاد
- **THEN** يُنبَّه مدير الشريك و `ops` معاً

#### Scenario: Balance always matches the ledger

- **WHEN** يعرض مدير الشريك رصيده الحالي من الحقائب
- **THEN** يساوي مجموع كل قيود الدفتر (التسليمات الداخلة واستهلاك المهام الخارج والتعديلات اليدوية) لذلك الشريك — لا رقماً يحتاج إلى تسوية

#### Scenario: The inventory screen on a low balance

- **WHEN** يفتح `partner_admin` شاشة المخزون ورصيد الحقيبة الأساسية 14 وهو تحت الاستهلاك الأسبوعي 18
- **THEN** تعرض الحقيبة الأساسية علامة «مخزون منخفض» نصاً بجوار الرصيد
- **AND** لا تعرض الحقيبة الموسّعة برصيد 22 مقابل استهلاك أسبوعي 9 أي علامة

#### Scenario: The inventory movement list

- **WHEN** يفتح `partner_admin` قائمة حركات حقيبة
- **THEN** يعرض كل قيد تاريخه وسببه (تسليم أو مهمة أو تعديل) ومقداره بإشارته والرصيد بعده
- **AND** يعرض التعديل نص سببه

### Requirement: The weekly statement matches verified tasks exactly

يجب (SHALL) أن ينتج النظام لكل شريك كشف تحويل أسبوعياً يسرد المهام المعتمدة (القابلة للفوترة) في تلك الفترة بالضبط، ومعها أي إضافات إعادة التنظيف وخصوماتها والمبالغ المرحَّلة وأنصبة الملاءات والانتظار والإلغاء أسطراً مستقلة معنونة، بمبلغ يطابق تلك الأسطر ولا شيء سواها.

#### Scenario: Partner reviews their weekly statement

- **WHEN** يفتح مدير الشريك كشف الأسبوع الحالي
- **THEN** يقابل كل سطر مهمة بلغت حالة `verified` ضمن تلك الفترة
- **AND** يطابق المجموع مجموع مبالغ أنصبة تلك المهام دون أي مهمة ما زالت `disputed` أو لم تبلغ `verified`

#### Scenario: A statement with a re-clean deduction

- **WHEN** يفتح مدير الشريك كشفاً فيه خصم سالب 5,174 هللة عن إعادة تنظيف
- **THEN** يظهر الخصم تحت عنوان مستقل يسمّي الوحدة وتاريخ إعادة التنظيف
- **AND** يشمل مجموع الكشف هذا الخصم

#### Scenario: A disputed task from the week

- **WHEN** تُنازَع مهمة اعتُمدت مبكراً في الأسبوع قبل إغلاق الكشف
- **THEN** لا تكون ضمن أسطر الكشف
- **AND** تعرضها الشاشة تحت عنوان «مرحَّلة» مستقل دون احتساب مبلغ منها في المجموع

#### Scenario: A statement with a cancellation share

- **WHEN** يتضمن الكشف نصيباً من رسم إلغاء متأخر
- **THEN** يظهر في سطر مستقل معنون «نصيب رسم إلغاء» باسم الوحدة والتاريخ
