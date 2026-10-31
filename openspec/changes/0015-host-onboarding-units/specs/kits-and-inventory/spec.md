## ADDED Requirements

### Requirement: A host chooses a unit's default kit from the catalog entries that fit the unit's type, and the choice affects future tasks only

يجب (SHALL) أن يتيح النظام لـ`host_owner` اختيار حقيبة افتراضية واحدة اختيارياً لوحدته من عناصر الكتالوج الفعّالة المناسبة لنوعها، مع عرض محتويات كل حقيبة وسعرها بالهللات شاملاً الضريبة قبل الاختيار، وألّا يطبّق الاختيار إلا على المهام المنشأة بعد حفظه.

#### Scenario: Host browses kits for a two-bedroom unit

- **WHEN** يفتح `host_owner` اختيار الحقيبة لوحدة من نوع `2br`
- **THEN** لا تُسرد إلا الحقائب الفعّالة المعرَّفة لـ`2br` أو لأي نوع وحدة
- **AND** تُظهر كل حقيبة بنودها وسعرها، مثلاً 1500 هللة تُعرض 15.00 ر.س شاملة الضريبة

#### Scenario: No kit is the default choice

- **WHEN** ينشئ `host_owner` وحدة دون أن يلمس اختيار الحقيبة
- **THEN** لا تكون للوحدة حقيبة افتراضية
- **AND** تذكر الشاشة أن المهام ستُنشأ بلا حقيبة وأن إضافتها ممكنة في أي وقت

#### Scenario: Choosing a kit after tasks exist

- **WHEN** يختار `host_owner` حقيبة افتراضية لوحدة فيها مهام قادمة
- **THEN** تذكر الشاشة أن الحقيبة تسري على المهام المنشأة من الآن فصاعداً وأن المهام القائمة تحتفظ بإعداد حقيبتها الحالي
- **AND** بعد الحفظ لا تتغير المهام القائمة

#### Scenario: Unit type changes after a kit was chosen

- **WHEN** يغيّر `host_owner` نوع الوحدة إلى نوع لا تناسبه الحقيبة المختارة
- **THEN** ينبّه النموذج ويمسح اختيار الحقيبة ما لم يختر المضيف حقيبة مناسبة
- **AND** لا يُحفظ شيء بحقيبة غير مناسبة

#### Scenario: A kit is retired from the catalog

- **WHEN** تُسحب الحقيبة الافتراضية لوحدة من الكتالوج بواسطة `ops`
- **THEN** تعرض شاشة الوحدة أن حقيبتها لم تعد متاحة وتطلب بديلاً
- **AND** لا تتأثر المهام المنشأة سابقاً بتلك الحقيبة
