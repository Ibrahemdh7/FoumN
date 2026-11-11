## ADDED Requirements

### Requirement: Ops sees every partner's kit stock with shortages first

يجب (SHALL) أن يعرض النظام لـ `ops` صفاً لكل شريك وحقيبة برصيدها ومعدل استهلاكها الأسبوعي المعتاد وتقدير الأيام المتبقية من المخزون، مرتَّباً بحيث يظهر الأقرب إلى النفاد أولاً.

#### Scenario: Two partners, one short

- **WHEN** تفتح `ops` شاشة الحقائب وللشريك A فيها 14 حقيبة أساسية مقابل استهلاك أسبوعي 18 وللشريك B 30 حقيبة موسّعة مقابل 6
- **THEN** يظهر صف الشريك A فوق صف الشريك B بعلامة مخزون منخفض
- **AND** يكون تقدير مخزون الشريك A نحو خمسة أيام

#### Scenario: A partner with no consumption history

- **WHEN** يملك شريك مخزوناً ولم يستهلك حقيبة قط
- **THEN** يعرض الصف الرصيد دون تقدير للأيام المتبقية بدل ناتج قسمة

### Requirement: Ops records kit deliveries and adjustments from the kits screen

يجب (SHALL) أن يتيح النظام لـ `ops` تسجيل تسليم حقيبة محدّدة بكمية لشريك، وتعديل بسبب إلزامي، من شاشة الحقائب، وأن يعرض الرصيد الناتج للشريك فوراً.

#### Scenario: Ops records a delivery

- **WHEN** تسجّل `ops` تسليم 50 حقيبة أساسية لشريك رصيده 14
- **THEN** يكون الرصيد المعروض 64
- **AND** يظهر التسليم بانتظار تأكيد مدير الشريك

#### Scenario: Ops submits an adjustment without a reason

- **WHEN** ترسل `ops` تعديلاً وحقل السبب فارغ
- **THEN** تمنع الشاشة الإرسال وتذكر أن السبب مطلوب
- **AND** لا يُسجَّل شيء

#### Scenario: Ops submits an adjustment larger than the balance

- **WHEN** ترسل `ops` تعديلاً سالب 12 لشريك رصيده 9
- **THEN** ترفضه الشاشة وتذكر أن الرصيد 9

### Requirement: Ops sees contested and unconfirmed deliveries and tasks completed without a kit

يجب (SHALL) أن يسرد النظام لـ `ops` كل تسليم نازعه مدير الشريك أو تُرك دون تأكيد 72 ساعة، وكل مهمة وُسمت «لا حقيبة» في آخر سبعة أيام، ومع كل منها الشريك والحقيبة المعنيّان.

#### Scenario: A contested delivery

- **WHEN** يبلّغ مدير شريك أنه استلم 42 من 50 سُجّلت
- **THEN** يظهر التسليم في قائمة متابعة `ops` بالكميتين
- **AND** يخرج من القائمة حين تسجّل `ops` تعديلاً أو تغلقه بسبب

#### Scenario: A task completed without a kit

- **WHEN** تُوسم مهمة «لا حقيبة» لأن الشريك بلا مخزون
- **THEN** تظهر في قائمة `ops` بالشريك والحقيبة والتاريخ

### Requirement: Ops sees held and failed partner transfers and can re-attempt them

يجب (SHALL) أن يسرد النظام لـ `ops` في قسم «تحويلات متعثرة» ضمن شاشة الشركاء كل كشف تحويله محجوز أو فاشل بسببه وشريكه ومبلغه، وأن يتيح لها إعادة محاولة التحويل الفاشل بسبب منسوب إلى مستخدم `ops` الفاعل، وأن يتيح تسجيل حساب التحويل في بيانات الشريك للإفراج عن التحويل المحجوز.

#### Scenario: A transfer failed overnight

- **WHEN** يرفض المزوّد تحويل شريك بعد إغلاق الاثنين
- **THEN** يظهر الكشف في قائمة `ops` «فاشلاً» بسبب المزوّد
- **AND** تُنبَّه `ops` دون أن تفتح القائمة

#### Scenario: Ops re-attempts a failed transfer

- **WHEN** تعيد `ops` محاولة التحويل مع ذكر سبب
- **THEN** يعرض الكشف «قيد التحويل» ويُسجَّل الإجراء في سجل التدقيق بالمستخدم الفاعل والسبب

#### Scenario: Ops re-attempts a statement that is already paid

- **WHEN** تحاول `ops` إعادة محاولة كشف أكّد المزوّد دفعه
- **THEN** يُرفض الإجراء ولا يُطلب أي تحويل
