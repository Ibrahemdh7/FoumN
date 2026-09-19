/**
 * FoumN landing page — Arabic (ar) copy.
 *
 * Every user-facing string on the page lives here, not inside the section
 * components, so a copy change never touches layout/markup and a future
 * `en.ts` (same shape) can be added without restructuring anything — see
 * src/content/index.ts and README.md "Where to change copy".
 *
 * Icons are referenced by *name* (`icon: "CalendarCheck"`) and resolved
 * through src/content/icons.ts (Phosphor, duotone). landing-content.test.ts
 * asserts every name here exists there, and that no string uses
 * Arabic-Indic digits (Saudi convention: Western 0-9).
 *
 * Sourced from FOUMN-SPEC.txt v0.3 (sections "وجع المضيف", "وجع شركة
 * التنظيف", "كيف يعمل", "الأطراف الأربعة", "نموذج الإيراد", "الضمانات وسلم
 * الإلغاء") and CONTRACT.md's 2026-09-17 stack-change note. Trust-strip and
 * FAQ copy about data residency deliberately do NOT claim data stays inside
 * Saudi Arabia — that became an open risk once CONTRACT.md superseded
 * Kranal-managed Postgres/S3 with Supabase (no KSA region yet); see README.md
 * for the full note.
 *
 * Strings inside `mockup` objects are illustrative sample data drawn inside
 * product mockups (unit names, times, amounts) — not marketing claims.
 */

import type { IconName } from "./icons";

export const meta = {
  title: "فوم ان FoumN — شقتك جاهزة قبل كل ضيف",
  description:
    "فوم ان يربط تقويم حجوزاتك في جاذر إن وAirbnb بشريك تنظيف مرخّص وثابت لكل وحدة، فيحوّل كل مغادرة إلى مهمة موثّقة بالصور — بدون مكالمة واحدة. تجربة مبدئية في المدينة المنورة.",
  ogAlt: "فوم ان — طبقة تشغيل الدوران لشقق التأجير اليومي",
};

export const common = {
  skipToContent: "تخطَّ إلى المحتوى",
  menuOpen: "افتح القائمة",
  menuClose: "أغلق القائمة",
  navAria: "روابط الصفحة",
  navMobileAria: "روابط الصفحة (جوال)",
  decorativeAria: "زخرفة",
};

export const nav = {
  wordmarkAr: "فوم ان",
  wordmarkEn: "FoumN",
  links: [
    { href: "#how-it-works", label: "كيف يعمل", icon: "FlowArrow" as IconName },
    { href: "#pricing", label: "التسعير", icon: "Tag" as IconName },
    { href: "#partners", label: "للشركاء", icon: "Handshake" as IconName },
    { href: "#faq", label: "الأسئلة", icon: "Question" as IconName },
  ],
  cta: "ابدأ التجربة",
};

export const hero = {
  eyebrow: "تجربة مبدئية · المدينة المنورة",
  eyebrowIcon: "MapPin" as IconName,
  headlineLead: "شقتك جاهزة قبل كل ضيف",
  headlineHighlight: "بدون مكالمة واحدة",
  subline:
    "نقرأ تقويم حجوزاتك في جاذر إن وAirbnb، ونحوّل كل مغادرة تلقائياً إلى مهمة تنظيف موثّقة بالصور، وننفّذها عبر شريك مرخّص ثابت يعرف شقتك — أو عاملك الخاص إن كان عندك واحد.",
  ctaPrimary: "انضم لقائمة الانتظار",
  ctaSecondary: "أنا شركة تنظيف",
  ctaSecondaryIcon: "Broom" as IconName,
  trustStrip: [
    { label: "الامتثال لأنظمة حماية البيانات الشخصية (PDPL)", icon: "ShieldCheck" as IconName },
    { label: "فواتير ضريبية معتمدة", icon: "Receipt" as IconName },
    { label: "شركاء تنظيف مرخّصون", icon: "Certificate" as IconName },
  ],
  /** Illustrative "today board" mockup — sample data, not a claim. */
  mockup: {
    ariaLabel:
      "نموذج توضيحي للوحة اليوم: مهمة دوران تنتقل من مجدولة إلى معروضة فمقبولة ففي الطريق فجارية فمكتملة، ثم يصل إشعار واتساب بالتقرير المصوّر",
    boardTitle: "لوحة اليوم",
    dateLabel: "الثلاثاء 22 سبتمبر",
    departures: "3 مغادرات اليوم",
    calendarAria: "شريط الأسبوع",
    week: [
      { day: "20", weekday: "س" },
      { day: "21", weekday: "ح" },
      { day: "22", weekday: "ن", today: true, departure: true },
      { day: "23", weekday: "ث" },
      { day: "24", weekday: "ر", departure: true },
      { day: "25", weekday: "خ" },
      { day: "26", weekday: "ج", departure: true },
    ],
    task: {
      propertyLabel: "استوديو 3 — برج النخيل",
      district: "حي العزيزية · المدينة المنورة",
      window: "مغادرة 12:00 ظ · قدوم 4:00 م",
      worker: { name: "محمد يوسف", partnerName: "شركة نقاء للتنظيف" },
    },
    stepsAria: "مسار المهمة",
    steps: [
      { status: "scheduled", icon: "Clock" as IconName },
      { status: "offered", icon: "Broadcast" as IconName },
      { status: "accepted", icon: "ThumbsUp" as IconName },
      { status: "en_route", icon: "NavigationArrow" as IconName },
      { status: "in_progress", icon: "Sparkle" as IconName },
      { status: "completed", icon: "CheckCircle" as IconName },
    ],
    notification: {
      app: "واتساب",
      icon: "WhatsappLogo" as IconName,
      title: "اكتملت مهمة استوديو 3",
      body: "التقرير المصوّر جاهز — 14 صورة قبل/بعد",
      time: "3:42 م",
    },
    partnerChip: { icon: "UserCheck" as IconName, label: "شريك ثابت لهذه الوحدة" },
    invoiceChip: { icon: "Receipt" as IconName, label: "فاتورة أسبوعية واحدة", sub: "شاملة الضريبة 15%" },
  },
};

export const integrations = {
  label: "يعمل مع",
  items: [
    { name: "جاذر إن", icon: "CalendarBlank" as IconName },
    { name: "Airbnb", icon: "House" as IconName },
    { name: "iCal", icon: "LinkSimple" as IconName },
    { name: "واتساب", icon: "WhatsappLogo" as IconName },
  ],
};

export const problem = {
  eyebrow: "المشكلة",
  heading: "وجع المضيف اليوم",
  subheading: "كل حجز ينتهي بدوران، وكل دوران يديره المضيف بنفسه",
  cards: [
    {
      icon: "ChatCircleDots" as IconName,
      title: "التنسيق اليدوي",
      body: "رسالة أو مكالمة لكل مغادرة، ثم «وصلت؟ خلصت؟». النسيان والازدواج والتأخير صاروا جزءاً من الروتين، وكثير من الملّاك يديرون شققهم من مدينة أخرى.",
      sceneAria: "رسائل واتساب متراكمة ومكالمة فائتة",
    },
    {
      icon: "Timer" as IconName,
      title: "ضيق النافذة",
      body: "أي تأخير يعني ضيفاً ينتظر أمام الباب. النظافة سبب تعويض صريح في شروط جاذر إن، وأول ما يُذكر في التقييمات السلبية.",
      sceneAria: "ساعة تُظهر نافذة ضيقة بين المغادرة والقدوم وضيف ينتظر بحقيبته",
    },
    {
      icon: "ImageBroken" as IconName,
      title: "غياب الدليل",
      body: "لا صور قبل وبعد، ولا قائمة تحقق. أي خلاف مع الشركة أو مع الضيف حول ضرر أو نقص ينتهي بكلمة مقابل كلمة.",
      sceneAria: "إطار صورة فارغ بين علامتي استفهام متقابلتين",
    },
  ],
};

export const howItWorks = {
  eyebrow: "الآلية",
  heading: "كيف يعمل",
  subheading: "ست خطوات من التقويم إلى الفاتورة، بلا تدخل يدوي",
  stepLabel: "الخطوة",
  steps: [
    {
      icon: "CalendarPlus" as IconName,
      title: "ربط التقويم",
      body: "تلصق رابط iCal من جاذر إن أو Airbnb، وتحدد وقت المغادرة والقدوم ونوع الوحدة ووضع الدخول والملاءات والحقيبة.",
    },
    {
      icon: "ClipboardText" as IconName,
      title: "توليد المهمة",
      body: "كل حجز جديد ينتج مهمة بنافذة زمنية محسوبة من وقت المغادرة إلى القدوم التالي، مع هامش وقت يحدد الأولوية.",
    },
    {
      icon: "Handshake" as IconName,
      title: "الشريك الثابت",
      body: "المهمة تذهب لشريكك الأساسي الثابت لهذه الوحدة، فإن لم يقبل خلال المهلة تنتقل تلقائياً للشريك الاحتياطي.",
    },
    {
      icon: "Camera" as IconName,
      title: "التنفيذ الموثّق",
      body: "«في الطريق» قبل النافذة بثلاثين دقيقة، صور قبل وبعد إلزامية، قائمة تحقق غرفة غرفة، وتبديل الملاءات ووضع الحقيبة.",
    },
    {
      icon: "WhatsappLogo" as IconName,
      title: "التقرير والاعتماد",
      body: "رسالة واتساب «اكتملت» مع رابط التقرير المصوّر. تعترض خلال 24 ساعة إن لزم، وإلا تُعتمد المهمة تلقائياً.",
    },
    {
      icon: "Receipt" as IconName,
      title: "المحاسبة",
      body: "الدوران يُخصم من باقتك الشهرية، والإضافي والحقائب تُفوتر أسبوعياً بفاتورة واحدة تحمل الضريبة، ونصيب الشريك يُحوَّل أسبوعياً.",
    },
  ],
};

export const evidence = {
  eyebrow: "الدليل",
  heading: "ما يصلك بعد كل دوران",
  subheading: "دليل مصوّر كامل، لا كلمة مقابل كلمة",
  phoneAria: "نموذج توضيحي لتقرير الدوران المصوّر على الجوال",
  reportLabel: "تقرير الدوران #482",
  reportUnit: "استوديو 3 — برج النخيل",
  photosLabel: "الصور",
  before: "قبل",
  after: "بعد",
  beforeAlt: "توضيح غرفة قبل التنظيف: سرير غير مرتّب وأغراض متناثرة",
  afterAlt: "توضيح غرفة بعد التنظيف: سرير مرتّب وملاءات نظيفة",
  checklistLabel: "قائمة التحقق",
  checklist: [
    { icon: "Broom" as IconName, label: "الغرف — مرتّبة ونظيفة" },
    { icon: "Bed" as IconName, label: "الملاءات — بدّلت بطقم كامل" },
    { icon: "Bathtub" as IconName, label: "الحمام — معقّم ومجهّز" },
    { icon: "Package" as IconName, label: "الحقيبة — موضوعة ومصوّرة" },
  ],
  kitIcon: "Package" as IconName,
  kitLabel: "حقيبة فوم ان",
  kitSub: "أساسية · موضوعة 3:31 م",
  invoiceIcon: "QrCode" as IconName,
  qrAria: "رمز QR توضيحي (غير قابل للمسح)",
  invoiceLabel: "فاتورة ضريبية",
  invoiceLine: "دوران استوديو · شامل الضريبة",
  invoiceAmount: "35.65 ر.س",
  notification: {
    icon: "WhatsappLogo" as IconName,
    title: "واتساب · فوم ان",
    body: "اكتملت مهمة استوديو 3 — افتح التقرير المصوّر",
    time: "3:42 م",
  },
  benefits: [
    {
      icon: "Camera" as IconName,
      title: "صور قبل وبعد إلزامية",
      body: "لا تُغلق المهمة بدون صور لكل غرفة، ولكل حقيبة، ولكل طقم ملاءات.",
    },
    {
      icon: "ClockCountdown" as IconName,
      title: "نافذة اعتراض 24 ساعة",
      body: "تعترض من التقرير نفسه فتتوقف الفوترة حتى تُحسم — وإلا تُعتمد تلقائياً.",
    },
    {
      icon: "QrCode" as IconName,
      title: "فاتورة ضريبية برمز QR",
      body: "فاتورة أسبوعية واحدة تحمل الضريبة والتسلسل، لا إيصالات متفرقة.",
    },
  ],
};

export const audiences = {
  eyebrow: "لمن هذا",
  heading: "للمضيف وللشريك",
  subheading: "الطرفان يُجنَّدان من نفس الصفحة — ولكلٍّ ما يريد",
  host: {
    icon: "Buildings" as IconName,
    illustrationAria: "مبانٍ سكنية بنوافذ مضاءة ترمز لوحدات المضيف",
    title: "للمضيف",
    wants: "تريد",
    wantsList: [
      { icon: "DoorOpen" as IconName, label: "شقة جاهزة قبل كل قدوم بلا متابعة" },
      { icon: "Camera" as IconName, label: "دليل مصوّر لكل دوران" },
      { icon: "Receipt" as IconName, label: "فاتورة واحدة واضحة" },
    ],
    gets: "تحصل على",
    getsList: [
      { icon: "CalendarCheck" as IconName, label: "مهام تلقائية من تقويمك" },
      { icon: "IdentificationBadge" as IconName, label: "شريك ثابت أو عاملك الخاص" },
      { icon: "Images" as IconName, label: "تقرير بالصور بعد كل دوران" },
      { icon: "ClockCountdown" as IconName, label: "نافذة اعتراض حتى 24 ساعة" },
      { icon: "Files" as IconName, label: "فواتير ضريبية مجمّعة" },
      { icon: "ShieldCheck" as IconName, label: "ضمان عدم الحضور" },
    ],
  },
  partner: {
    icon: "Van" as IconName,
    illustrationAria: "سيارة شركة تنظيف في طريقها إلى مبنى قريب",
    title: "للشركة الشريكة",
    wants: "تريد",
    wantsList: [
      { icon: "MapTrifold" as IconName, label: "طلباً منتظماً ومركّزاً جغرافياً" },
      { icon: "CalendarBlank" as IconName, label: "جدولة مسبقة لا مكالمة أخيرة" },
      { icon: "HandCoins" as IconName, label: "تحصيل مضمون" },
    ],
    gets: "تحصل على",
    getsList: [
      { icon: "Buildings" as IconName, label: "وحدات ثابتة بجدول معروف مسبقاً" },
      { icon: "SquaresFour" as IconName, label: "لوحة عمل يومية" },
      { icon: "Wallet" as IconName, label: "تحويل مالي أسبوعي" },
      { icon: "Package" as IconName, label: "مخزون الحقائب مُدار" },
      { icon: "Stairs" as IconName, label: "سلم إلغاء واضح يحميها" },
    ],
  },
};

export const pricing = {
  eyebrow: "التسعير",
  heading: "التسعير",
  subheading: "باقة شهرية للوحدة، لا رسوماً لكل دوران",
  badge: "الأكثر طلباً",
  badgeIcon: "Star" as IconName,
  cta: "ابدأ التجربة",
  plans: [
    {
      icon: "Bed" as IconName,
      rooms: 1,
      name: "استوديو / غرفة",
      price: "349",
      unit: "ر.س / شهرياً",
      turnovers: "حتى 10 دورانات شهرياً",
      extra: "39 ر.س للدوران الإضافي",
    },
    {
      icon: "HouseSimple" as IconName,
      rooms: 2,
      name: "غرفتين",
      price: "449",
      unit: "ر.س / شهرياً",
      turnovers: "حتى 10 دورانات شهرياً",
      extra: "49 ر.س للدوران الإضافي",
      highlight: true,
    },
    {
      icon: "BuildingApartment" as IconName,
      rooms: 3,
      name: "ثلاث غرف",
      price: "569",
      unit: "ر.س / شهرياً",
      turnovers: "حتى 10 دورانات شهرياً",
      extra: "62 ر.س للدوران الإضافي",
    },
  ],
  planIncludes: "تشمل الباقة",
  planFeatures: [
    { icon: "ArrowsClockwise" as IconName, label: "مهام تلقائية من التقويم" },
    { icon: "Camera" as IconName, label: "تقرير مصوّر لكل دوران" },
    { icon: "ShieldCheck" as IconName, label: "ضمان عدم الحضور" },
  ],
  freeTier: {
    icon: "Gift" as IconName,
    badge: "مجاناً",
    title: "شريكك الخاص — مجاناً",
    body: "شغّل عاملك أو شركتك الحالية عبر فوم ان بلا اشتراك: نفس تطبيق العامل، نفس المهام التلقائية من تقويمك. تشتري من شبكتنا أو الحقيبة فقط عند الحاجة.",
  },
  kit: {
    icon: "Basket" as IconName,
    illustrationAria: "حقيبة مستهلكات فوم ان بمناشف وزجاجات صغيرة",
    title: "حقيبة فوم ان (اختيارية لكل دوران)",
    basic: { icon: "Drop" as IconName, name: "أساسية", price: "15 ر.س" },
    extended: { icon: "Coffee" as IconName, name: "موسّعة", price: "23 ر.س" },
    body: "منشفتا حمام ومنشفتا يد، صابون، شامبو، طقم أسنان، ورق تواليت وكيسا نفايات — والموسّعة تضيف الماء والقهوة والشاي والمناديل.",
  },
  footnote:
    "جميع الأسعار شاملة ضريبة القيمة المضافة (15%). هذا تسعير تجربة الإطلاق في المدينة المنورة وقد يتغيّر بعد التجربة.",
};

export const guarantee = {
  eyebrow: "الضمان",
  eyebrowIcon: "ShieldCheck" as IconName,
  ladderIcon: "Stairs" as IconName,
  heading: "الضمانات وسلم الإلغاء",
  subheading: "المضيف والشريك محميان معاً",
  noShow: {
    icon: "ShieldCheck" as IconName,
    illustrationAria: "درع بعلامة صح يرمز لضمان عدم الحضور",
    title: "ضمان عدم الحضور",
    body: "إن لم يحضر الشريك أو لم يبدأ في الوقت، يُستبدل من الاحتياطي خلال ساعتين — وإلا يحصل المضيف على رصيد بقيمة المهمة.",
    points: [
      { icon: "ArrowsClockwise" as IconName, label: "بديل من الشريك الاحتياطي خلال ساعتين" },
      { icon: "Wallet" as IconName, label: "أو رصيد بقيمة المهمة كاملة" },
    ],
  },
  table: {
    caption: "سلم إلغاء المضيف",
    columns: { when: "الحالة", fee: "الرسوم" },
    rows: [
      { icon: "HourglassHigh" as IconName, when: "قبل 24 ساعة من النافذة", fee: "مجاني", free: true },
      { icon: "HourglassMedium" as IconName, when: "خلال 24 ساعة من النافذة", fee: "رسوم 25 ر.س" },
      { icon: "HourglassLow" as IconName, when: "بعد «في الطريق» أو خلال ساعتين", fee: "سعر التنظيف كاملاً" },
    ],
  },
};

export const faq = {
  eyebrow: "الأسئلة",
  heading: "الأسئلة الشائعة",
  subheading: "ما يسأله المضيفون والشركاء قبل التسجيل",
  items: [
    {
      icon: "PlugsConnected" as IconName,
      question: "هل تدعمون جاذر إن؟",
      answer:
        "نعم، جاذر إن هو مصدر الحجوزات الأساسي عبر رابط تقويم iCal، إلى جانب Airbnb. إن كان لديك الاثنان مزامَنين معاً، فوم ان يدمج الحجز المكرر تلقائياً في مهمة واحدة.",
    },
    {
      icon: "Broom" as IconName,
      question: "من ينظّف؟",
      answer:
        "شركة تنظيف مرخّصة ثابتة لكل وحدة (شريك أساسي واحتياطي) من شبكتنا، أو عاملك الخاص إن اخترت «شريكك الخاص». فوم ان ليس طرفاً في علاقة العمل مع العامل نفسه.",
    },
    {
      icon: "IdentificationBadge" as IconName,
      question: "هل أحتفظ بعاملي؟",
      answer:
        "نعم. أضف عاملك أو شركتك الحالية كـ«شريك خاص» مجاناً — يدخل بنفس تطبيق العامل، وتُنشأ له المهام تلقائياً من تقويمك، وتشتري من شبكتنا أو الحقيبة فقط عند الحاجة.",
    },
    {
      icon: "Database" as IconName,
      question: "أين تُحفظ بياناتي؟",
      answer:
        "قرار منطقة استضافة قاعدة البيانات يُحسم قبل نهاية الأسبوع صفر. أي نقل للبيانات خارج المملكة يخضع لضوابط نظام حماية البيانات الشخصية (PDPL)، ولا نجمع بيانات الضيوف إطلاقاً.",
    },
    {
      icon: "CreditCard" as IconName,
      question: "متى أُفوتر؟",
      answer:
        "الباقة الشهرية تُدفع مقدماً أول كل شهر. الدورانات الإضافية والحقائب تُفوتر أسبوعياً من بطاقتك المحفوظة، بفاتورة ضريبية واحدة تحمل رمز QR.",
    },
    {
      icon: "MapPin" as IconName,
      question: "هل تعملون خارج المدينة المنورة؟",
      answer:
        "نبدأ بحيّين متجاورين في المدينة المنورة كتجربة مبدئية. التوسع لأحياء ومدن أخرى يأتي بعد نتائج هذه التجربة — انضم لقائمة الانتظار لتكون أول من نخبره.",
    },
  ],
};

export const waitlist = {
  eyebrow: "قائمة الانتظار",
  heading: "انضم لقائمة الانتظار",
  subheading: "8 مضيفين وشريكان في التجربة الأولى — احجز مكانك",
  pinAria: "خريطة مجرّدة لحيّين متجاورين في المدينة المنورة، الحي الأول نشط بدبّوس نابض والثاني قريباً",
  pinLabel: "المدينة المنورة",
  nextSteps: {
    title: "ماذا يحدث بعد التسجيل؟",
    items: [
      {
        icon: "UserPlus" as IconName,
        title: "تسجيل في دقيقة",
        body: "اسمك، جوالك، مدينتك وعدد وحداتك — لا بطاقة ولا التزام.",
      },
      {
        icon: "PhoneCall" as IconName,
        title: "مكالمة تعريفية قصيرة",
        body: "نفهم وحداتك وحيّك ووضع الدخول والملاءات، ونجيب عن أسئلتك.",
      },
      {
        icon: "CalendarCheck" as IconName,
        title: "ربط التقويم وأول دوران",
        body: "عند فتح حيّك تربط تقويمك في دقائق ويتولّى شريكك الثابت أول مغادرة.",
      },
    ],
  },
  form: {
    name: { icon: "UserCircle" as IconName, label: "الاسم", placeholder: "اسمك الكامل" },
    phone: { icon: "Phone" as IconName, label: "رقم الجوال", placeholder: "05xxxxxxxx" },
    city: { icon: "MapPin" as IconName, label: "المدينة", placeholder: "المدينة المنورة" },
    units: { icon: "Buildings" as IconName, label: "عدد الوحدات", placeholder: "1" },
    role: {
      label: "أنت",
      host: { icon: "House" as IconName, label: "مضيف" },
      partner: { icon: "Broom" as IconName, label: "شركة تنظيف" },
    },
    submit: "انضم الآن",
    submitIcon: "PaperPlaneTilt" as IconName,
    submitting: "جارٍ الإرسال...",
    privacyNote: "لا نجمع بيانات الضيوف، ولا نشارك رقمك مع أحد.",
  },
  success: {
    icon: "SealCheck" as IconName,
    title: "تم! أنت على القائمة",
    body: "سنتواصل معك عبر الجوال عند فتح التسجيل في حيّك.",
  },
  error: {
    title: "لم نتمكن من إرسال طلبك",
    body: "تحقق من البيانات وحاول مرة أخرى، أو تواصل معنا مباشرة.",
  },
};

export const footer = {
  wordmark: "فوم ان FoumN",
  tagline: "طبقة تشغيل الدوران لشقق التأجير اليومي",
  pilotIcon: "MapPin" as IconName,
  pilotNote: "تجربة مبدئية في المدينة المنورة — التوسع يأتي لاحقاً.",
  domain: "foumn.sa",
  linkGroups: [
    {
      icon: "SquaresFour" as IconName,
      title: "المنتج",
      links: [
        { href: "#how-it-works", label: "كيف يعمل", icon: "FlowArrow" as IconName },
        { href: "#pricing", label: "التسعير", icon: "Tag" as IconName },
        { href: "#partners", label: "للشركاء", icon: "Handshake" as IconName },
      ],
    },
    {
      icon: "Question" as IconName,
      title: "الدعم",
      links: [
        { href: "#faq", label: "الأسئلة الشائعة", icon: "Question" as IconName },
        { href: "#waitlist", label: "قائمة الانتظار", icon: "UserPlus" as IconName },
      ],
    },
  ],
  rights: (year: number) => `© ${year} فوم ان FoumN. جميع الحقوق محفوظة.`,
};
