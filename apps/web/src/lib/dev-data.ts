import type { KitTier, TaskStatus } from "@foumn/ui";

/**
 * TODO(M1): every function in this file is a typed stand-in for a real
 * `withRole()` query against `@foumn/db` (packages/db/src/client.ts). They
 * exist so every screen in this app renders end-to-end before the schema
 * is migrated/seeded — swap each function's body for the matching Drizzle
 * query, keep its return type, and the pages using it need no changes.
 *
 * Sample content below is drawn directly from FOUMN-SPEC.txt's "نماذج
 * الشاشات" wireframe examples (unit FN-2418 / شقة 3 العزيزية, etc.) so the
 * dev build reads like the product, not lorem ipsum.
 */

// ---------------------------------------------------------------------------
// Shared shapes
// ---------------------------------------------------------------------------

export interface DevWorkerRef {
  name: string;
  partnerName: string;
  photoUrl?: string;
  verified?: boolean;
}

export interface DevTaskSummary {
  id: string;
  propertyLabel: string;
  district: string;
  status: TaskStatus;
  windowLabel: string;
  worker?: DevWorkerRef | null;
  checklist?: { done: number; total: number } | null;
  kitTier?: KitTier;
  priceHalalas?: number;
}

// ---------------------------------------------------------------------------
// Host portal — "اليوم", الوحدات, التقويم, المهمة/التقرير, الفواتير
// ---------------------------------------------------------------------------

export interface DevHostToday {
  dateLabel: string;
  propertiesCount: number;
  departuresCount: number;
  arrivalsCount: number;
  allCovered: boolean;
  tasks: DevTaskSummary[];
}

export async function getHostToday(orgId: string): Promise<DevHostToday> {
  void orgId;
  return {
    dateLabel: "الخميس 10 سبتمبر",
    propertiesCount: 4,
    departuresCount: 3,
    arrivalsCount: 2,
    allCovered: true,
    tasks: [
      {
        id: "FN-2418",
        propertyLabel: "شقة 3 — العزيزية",
        district: "العزيزية",
        status: "in_progress",
        windowLabel: "12:00 – 4:00 م",
        worker: { name: "رشيد", partnerName: "شركة نقاء", verified: true },
        checklist: { done: 7, total: 12 },
        kitTier: "basic",
      },
      {
        id: "FN-2401",
        propertyLabel: "استوديو 7 — قربان",
        district: "قربان",
        status: "scheduled",
        windowLabel: "2:00 – 6:00 م",
        worker: null,
        kitTier: "none",
      },
      {
        id: "FN-2390",
        propertyLabel: "شقة 1 — العزيزية",
        district: "العزيزية",
        status: "completed",
        windowLabel: "مكتملة 11:40",
        worker: { name: "كريم", partnerName: "شركة نقاء", verified: true },
        checklist: { done: 16, total: 16 },
        kitTier: "extended",
      },
    ],
  };
}

export interface DevProperty {
  id: string;
  label: string;
  district: string;
  unitType: "studio" | "1br" | "2br" | "3br";
  checkoutTime: string;
  checkinTime: string;
  accessMode: "reception" | "lockbox" | "smart_lock" | "handover";
  linenMode: "host_stock" | "partner_laundry" | "none";
  linenSetsOnSite: number;
  kitTier: KitTier;
  primaryPartnerName: string;
  backupPartnerName?: string;
  nextTaskLabel: string;
}

export async function getHostProperties(orgId: string): Promise<DevProperty[]> {
  void orgId;
  return [
    {
      id: "prop-3",
      label: "شقة 3",
      district: "العزيزية",
      unitType: "2br",
      checkoutTime: "12:00",
      checkinTime: "16:00",
      accessMode: "smart_lock",
      linenMode: "host_stock",
      linenSetsOnSite: 3,
      kitTier: "basic",
      primaryPartnerName: "شركة نقاء",
      backupPartnerName: "شركة الوفاء",
      nextTaskLabel: "القدوم التالي 4:00 م — هامش ضيق",
    },
    {
      id: "prop-7",
      label: "استوديو 7",
      district: "قربان",
      unitType: "studio",
      checkoutTime: "12:00",
      checkinTime: "18:00",
      accessMode: "lockbox",
      linenMode: "none",
      linenSetsOnSite: 0,
      kitTier: "none",
      primaryPartnerName: "أبو سالم (شريك خاص)",
      nextTaskLabel: "النافذة 2:00 – 6:00 م",
    },
    {
      id: "prop-1",
      label: "شقة 1",
      district: "العزيزية",
      unitType: "1br",
      checkoutTime: "12:00",
      checkinTime: "15:00",
      accessMode: "reception",
      linenMode: "partner_laundry",
      linenSetsOnSite: 2,
      kitTier: "extended",
      primaryPartnerName: "شركة نقاء",
      nextTaskLabel: "لا مغادرة اليوم",
    },
    {
      id: "prop-2",
      label: "شقة 2",
      district: "العزيزية",
      unitType: "2br",
      checkoutTime: "12:00",
      checkinTime: "16:00",
      accessMode: "smart_lock",
      linenMode: "host_stock",
      linenSetsOnSite: 3,
      kitTier: "basic",
      primaryPartnerName: "شركة نقاء",
      nextTaskLabel: "المغادرة القادمة السبت 12:00",
    },
  ];
}

export async function getHostProperty(id: string): Promise<DevProperty | null> {
  const all = await getHostProperties("dev-org");
  return all.find((p) => p.id === id) ?? null;
}

export interface DevChecklistGroup {
  room: string;
  done: number;
  total: number;
  items: { id: string; label: string; done: boolean; requiresPhoto: boolean }[];
}

export interface DevTaskReport {
  id: string;
  propertyLabel: string;
  district: string;
  status: TaskStatus;
  windowLabel: string;
  enRouteAt?: string;
  arrivedAt?: string;
  worker: DevWorkerRef;
  beforePhotos: { id: string; label: string; url?: string }[];
  afterPhotos: { id: string; label: string; url?: string }[];
  checklist: DevChecklistGroup[];
  linenSetsUsed: number;
  kitTier: KitTier;
  kitConfirmed: boolean;
  notes: string | null;
  disputeOpenUntil: string;
}

export async function getHostTask(id: string): Promise<DevTaskReport | null> {
  if (id !== "FN-2418") {
    return {
      id,
      propertyLabel: "شقة 1 — العزيزية",
      district: "العزيزية",
      status: "verified",
      windowLabel: "مكتملة 11:40",
      arrivedAt: "11:10",
      worker: { name: "كريم", partnerName: "شركة نقاء", verified: true },
      beforePhotos: [
        { id: "b1", label: "الصالة", url: undefined },
        { id: "b2", label: "المطبخ", url: undefined },
      ],
      afterPhotos: [
        { id: "a1", label: "الصالة", url: undefined },
        { id: "a2", label: "المطبخ", url: undefined },
      ],
      checklist: [
        {
          room: "الصالة",
          done: 3,
          total: 3,
          items: [{ id: "l1", label: "ترتيب وتنظيف عام", done: true, requiresPhoto: false }],
        },
      ],
      linenSetsUsed: 1,
      kitTier: "extended",
      kitConfirmed: true,
      notes: null,
      disputeOpenUntil: "اعتماد تلقائي بعد قدوم الضيف",
    };
  }

  return {
    id: "FN-2418",
    propertyLabel: "شقة 3 — العزيزية",
    district: "العزيزية",
    status: "in_progress",
    windowLabel: "12:00 – 4:00 م",
    enRouteAt: "11:32",
    arrivedAt: "11:58",
    worker: { name: "رشيد", partnerName: "شركة نقاء", verified: true },
    beforePhotos: [
      { id: "b1", label: "الصالة" },
      { id: "b2", label: "المطبخ" },
      { id: "b3", label: "الحمام" },
      { id: "b4", label: "غرفة النوم" },
    ],
    afterPhotos: [{ id: "a1", label: "الحمام" }],
    checklist: [
      {
        room: "الحمام",
        done: 3,
        total: 3,
        items: [
          { id: "c1", label: "تعقيم المرحاض والمغسلة", done: true, requiresPhoto: false },
          { id: "c2", label: "تبديل المناشف", done: true, requiresPhoto: false },
          { id: "c3", label: "صورة بعد", done: true, requiresPhoto: true },
        ],
      },
      {
        room: "غرفة النوم",
        done: 1,
        total: 3,
        items: [
          { id: "c4", label: "تغيير الملاءات · طقم 2 من 3", done: true, requiresPhoto: false },
          { id: "c5", label: "ترتيب السرير", done: false, requiresPhoto: false },
          { id: "c6", label: "صورة بعد إلزامية", done: false, requiresPhoto: true },
        ],
      },
    ],
    linenSetsUsed: 2,
    kitTier: "basic",
    kitConfirmed: false,
    notes: null,
    disputeOpenUntil: "خلال 24 ساعة بعد القدوم التالي",
  };
}

export interface DevInvoice {
  id: string;
  seq: string;
  periodLabel: string;
  amountHalalas: number;
  vatHalalas: number;
  status: "draft" | "issued" | "partially_paid" | "paid" | "overdue" | "void";
}

export async function getHostInvoices(orgId: string): Promise<DevInvoice[]> {
  void orgId;
  return [
    { id: "inv-1", seq: "INV-2025-000142", periodLabel: "1–7 سبتمبر", amountHalalas: 45700, vatHalalas: 5961, status: "paid" },
    { id: "inv-2", seq: "INV-2025-000151", periodLabel: "8–14 سبتمبر", amountHalalas: 38900, vatHalalas: 5070, status: "issued" },
  ];
}

// ---------------------------------------------------------------------------
// Partner board — عروض جديدة, مقبولة, جارية, مكتملة, عمّال, مخزون, تحويلات
// ---------------------------------------------------------------------------

export interface DevOffer {
  id: string;
  propertyLabel: string;
  district: string;
  windowLabel: string;
  priceLabel: string;
  mode: "primary" | "backup";
  expiresAt: string; // ISO
}

export async function getPartnerOffers(partnerId: string): Promise<DevOffer[]> {
  void partnerId;
  const now = Date.now();
  return [
    {
      id: "off-1",
      propertyLabel: "استوديو 7 — قربان",
      district: "قربان",
      windowLabel: "اليوم 2:00 – 6:00 م",
      priceLabel: "90 ر.س",
      mode: "backup",
      expiresAt: new Date(now + 18 * 60 * 1000).toISOString(),
    },
    {
      id: "off-2",
      propertyLabel: "شقة 12 — المصانع",
      district: "المصانع",
      windowLabel: "غداً 12:00 – 4:00 م",
      priceLabel: "118 ر.س",
      mode: "primary",
      expiresAt: new Date(now + 3 * 60 * 60 * 1000).toISOString(),
    },
  ];
}

export interface DevBoardTask extends DevTaskSummary {
  predictedLate?: boolean;
  predictionNote?: string;
}

export interface DevPartnerBoard {
  accepted: DevBoardTask[];
  inProgress: DevBoardTask[];
  completed: DevBoardTask[];
}

export async function getPartnerBoard(partnerId: string): Promise<DevPartnerBoard> {
  void partnerId;
  return {
    accepted: [
      { id: "FN-2420", propertyLabel: "شقة 5 — العزيزية", district: "العزيزية", status: "accepted", windowLabel: "2:00 م", worker: null },
      { id: "FN-2421", propertyLabel: "شقة 9 — الخالدية", district: "الخالدية", status: "accepted", windowLabel: "12:00", worker: { name: "سليم", partnerName: "شركة نقاء" }, kitTier: "basic" },
      { id: "FN-2422", propertyLabel: "شقة 4 — العزيزية", district: "العزيزية", status: "accepted", windowLabel: "12:00", worker: { name: "كريم", partnerName: "شركة نقاء" }, kitTier: "extended" },
    ],
    inProgress: [
      { id: "FN-2418", propertyLabel: "شقة 3 — العزيزية", district: "العزيزية", status: "in_progress", windowLabel: "7 / 12", worker: { name: "رشيد", partnerName: "شركة نقاء" }, checklist: { done: 7, total: 12 } },
      {
        id: "FN-2409",
        propertyLabel: "شقة 8 — قربان",
        district: "قربان",
        status: "escalated",
        windowLabel: "النافذة بدأت 12:00",
        worker: { name: "سليم", partnerName: "شركة نقاء" },
        predictedLate: true,
        predictionNote: "لن يلحق · 12:55 — لم يقل «في الطريق»",
      },
    ],
    completed: [
      { id: "FN-2390", propertyLabel: "شقة 1 — العزيزية", district: "العزيزية", status: "completed", windowLabel: "11:40 · 16 صورة · بلا اعتراض", worker: { name: "كريم", partnerName: "شركة نقاء" } },
      { id: "FN-2377", propertyLabel: "شقة 6 — الخالدية", district: "الخالدية", status: "completed", windowLabel: "بانتظار الرفع 10 من 14 صورة", worker: { name: "بلال", partnerName: "شركة نقاء" } },
    ],
  };
}

export interface DevWorker {
  id: string;
  name: string;
  phone: string;
  lang: "ar" | "en" | "ur";
  photoUrl?: string;
  active: boolean;
}

export async function getPartnerWorkers(partnerId: string): Promise<DevWorker[]> {
  void partnerId;
  return [
    { id: "wk-1", name: "رشيد", phone: "+966501112222", lang: "ur", active: true },
    { id: "wk-2", name: "سليم", phone: "+966503334444", lang: "ar", active: true },
    { id: "wk-3", name: "كريم", phone: "+966505556666", lang: "en", active: true },
  ];
}

export interface DevInventoryRow {
  kitLabel: string;
  onHand: number;
  weeklyConsumption: number;
  low: boolean;
}

export async function getPartnerInventory(partnerId: string): Promise<DevInventoryRow[]> {
  void partnerId;
  return [
    { kitLabel: "حقيبة أساسية", onHand: 14, weeklyConsumption: 18, low: true },
    { kitLabel: "حقيبة موسّعة", onHand: 22, weeklyConsumption: 9, low: false },
  ];
}

export interface DevPayout {
  id: string;
  periodLabel: string;
  tasksCount: number;
  amountHalalas: number;
  paidAt: string | null;
}

export async function getPartnerPayouts(partnerId: string): Promise<DevPayout[]> {
  void partnerId;
  return [
    { id: "po-1", periodLabel: "1–7 سبتمبر", tasksCount: 41, amountHalalas: 328000, paidAt: "2025-09-08" },
    { id: "po-2", periodLabel: "8–14 سبتمبر", tasksCount: 37, amountHalalas: 296000, paidAt: null },
  ];
}

// ---------------------------------------------------------------------------
// Worker app — مهامي, خطوة تنفيذ المهمة
// ---------------------------------------------------------------------------

export interface DevWorkerTask {
  id: string;
  propertyLabel: string;
  district: string;
  windowLabel: string;
  status: TaskStatus;
  dayLabel: "today" | "tomorrow";
}

export async function getWorkerTasks(workerId: string): Promise<DevWorkerTask[]> {
  void workerId;
  return [
    { id: "FN-2418", propertyLabel: "شقة 3 — العزيزية", district: "العزيزية", windowLabel: "12:00 – 4:00 م", status: "in_progress", dayLabel: "today" },
    { id: "FN-2430", propertyLabel: "شقة 9 — الخالدية", district: "الخالدية", windowLabel: "5:00 – 8:00 م", status: "accepted", dayLabel: "today" },
    { id: "FN-2441", propertyLabel: "شقة 4 — العزيزية", district: "العزيزية", windowLabel: "12:00 – 4:00 م", status: "scheduled", dayLabel: "tomorrow" },
  ];
}

export type WorkerStep =
  | "en_route"
  | "arrived"
  | "before_photos"
  | "checklist"
  | "linen"
  | "kit"
  | "issue"
  | "after_photos"
  | "finish";

export interface DevWorkerTaskDetail {
  id: string;
  propertyLabel: string;
  district: string;
  addressLabel: string;
  windowLabel: string;
  accessCodeRevealed: boolean;
  accessCode?: string;
  checklist: DevChecklistGroup[];
  linenSetsRequired: number;
  kitTier: KitTier;
  beforeCount: number;
  afterCount: number;
  requiredBefore: number;
  requiredAfter: number;
}

export async function getWorkerTask(id: string): Promise<DevWorkerTaskDetail | null> {
  return {
    id,
    propertyLabel: "شقة 3 — العزيزية",
    district: "العزيزية",
    addressLabel: "حي العزيزية، شارع 12، مبنى 4",
    windowLabel: "12:00 – 4:00 م",
    accessCodeRevealed: true,
    accessCode: "4471#",
    checklist: [
      {
        room: "الحمام",
        done: 3,
        total: 3,
        items: [
          { id: "c1", label: "تعقيم المرحاض والمغسلة", done: true, requiresPhoto: false },
          { id: "c2", label: "تبديل المناشف", done: true, requiresPhoto: false },
          { id: "c3", label: "صورة بعد", done: true, requiresPhoto: true },
        ],
      },
      {
        room: "غرفة النوم",
        done: 1,
        total: 3,
        items: [
          { id: "c4", label: "تغيير الملاءات · طقم 2 من 3", done: true, requiresPhoto: false },
          { id: "c5", label: "ترتيب السرير", done: false, requiresPhoto: false },
          { id: "c6", label: "صورة بعد إلزامية", done: false, requiresPhoto: true },
        ],
      },
    ],
    linenSetsRequired: 2,
    kitTier: "basic",
    beforeCount: 4,
    afterCount: 1,
    requiredBefore: 4,
    requiredAfter: 4,
  };
}

// ---------------------------------------------------------------------------
// Ops console — SLA, تصعيدات, اعتراضات, شركاء, حقائب, حجوبات, تدقيق
// ---------------------------------------------------------------------------

export interface DevSlaRow extends DevTaskSummary {
  risk: "on_track" | "at_risk" | "late";
  partnerName: string;
}

export async function getOpsSlaBoard(): Promise<DevSlaRow[]> {
  return [
    { id: "FN-2409", propertyLabel: "شقة 8 — قربان", district: "قربان", status: "escalated", windowLabel: "النافذة بدأت 12:00", risk: "late", partnerName: "شركة نقاء", worker: { name: "سليم", partnerName: "شركة نقاء" } },
    { id: "FN-2418", propertyLabel: "شقة 3 — العزيزية", district: "العزيزية", status: "in_progress", windowLabel: "7 / 12", risk: "at_risk", partnerName: "شركة نقاء", worker: { name: "رشيد", partnerName: "شركة نقاء" } },
    { id: "FN-2430", propertyLabel: "شقة 9 — الخالدية", district: "الخالدية", status: "accepted", windowLabel: "5:00 – 8:00 م", risk: "on_track", partnerName: "شركة نقاء", worker: null },
  ];
}

export interface DevEscalation {
  id: string;
  taskId: string;
  propertyLabel: string;
  reason: string;
  since: string;
}

export async function getOpsEscalations(): Promise<DevEscalation[]> {
  return [
    { id: "esc-1", taskId: "FN-2409", propertyLabel: "شقة 8 — قربان", reason: "لم يقل «في الطريق» قبل النافذة بـ30 دقيقة", since: "12:55" },
  ];
}

export interface DevDispute {
  id: string;
  taskId: string;
  propertyLabel: string;
  reasonLabel: string;
  openedAt: string;
  deadlineLabel: string;
}

export async function getOpsDisputes(): Promise<DevDispute[]> {
  return [
    { id: "dis-1", taskId: "FN-2377", propertyLabel: "شقة 6 — الخالدية", reasonLabel: "اتساخ متبقٍ في المطبخ", openedAt: "أمس 22:10", deadlineLabel: "الحسم خلال 24 ساعة" },
  ];
}

export interface DevOpsPartner {
  id: string;
  name: string;
  type: "network" | "private";
  districts: string[];
  score: number;
  activeWorkers: number;
}

export async function getOpsPartners(): Promise<DevOpsPartner[]> {
  return [
    { id: "prt-1", name: "شركة نقاء", type: "network", districts: ["العزيزية", "قربان", "الخالدية"], score: 96.5, activeWorkers: 6 },
    { id: "prt-2", name: "شركة الوفاء", type: "network", districts: ["المصانع"], score: 91.2, activeWorkers: 3 },
    { id: "prt-3", name: "أبو سالم", type: "private", districts: ["قربان"], score: 100, activeWorkers: 1 },
  ];
}

export interface DevOpsKitRow {
  partnerName: string;
  kitLabel: string;
  onHand: number;
  weeklyConsumption: number;
  low: boolean;
}

export async function getOpsKits(): Promise<DevOpsKitRow[]> {
  return [
    { partnerName: "شركة نقاء", kitLabel: "حقيبة أساسية", onHand: 14, weeklyConsumption: 18, low: true },
    { partnerName: "شركة الوفاء", kitLabel: "حقيبة موسّعة", onHand: 30, weeklyConsumption: 6, low: false },
  ];
}

export interface DevPendingBlock {
  id: string;
  propertyLabel: string;
  source: "gathern" | "airbnb" | "manual";
  dateRangeLabel: string;
}

export async function getOpsPendingBlocks(): Promise<DevPendingBlock[]> {
  return [{ id: "blk-1", propertyLabel: "شقة 2 — العزيزية", source: "airbnb", dateRangeLabel: "20–23 سبتمبر" }];
}

export interface DevAuditEntry {
  id: string;
  actorLabel: string;
  tableLabel: string;
  reason: string;
  at: string;
}

export async function getOpsAuditLog(): Promise<DevAuditEntry[]> {
  return [
    { id: "aud-1", actorLabel: "نورة (عمليات)", tableLabel: "turnover_tasks", reason: "إعادة توزيع بعد عدم حضور", at: "اليوم 13:02" },
    { id: "aud-2", actorLabel: "نورة (عمليات)", tableLabel: "invoices", reason: "خصم جزئي بإشعار دائن — اعتراض دي‌س-1", at: "أمس 18:40" },
  ];
}
