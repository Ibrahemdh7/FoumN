import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { ledgerReasonEnum, unitTypeEnum } from "./enums";
import { partners } from "./partner";
// Lazy cross-file reference only (see note on turnoverTasks below) — task.ts
// also references kits.id, so this import pair is intentionally circular;
// every FK here uses the `() => table.column` callback form so it resolves
// after both modules have finished loading.
import { turnoverTasks } from "./task";

/**
 * kits — consumables kit template and its contents by unit type.
 * Spec: "kits / kit_items / inventory_ledger / kit_deliveries · الحقائب ومخزونها عند الشركاء".
 */
export const kits = pgTable(
  "kits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    unitType: unitTypeEnum("unit_type"),
    /** VAT-inclusive halalas charged to the host when this kit is used. */
    priceHalalas: integer("price_halalas").notNull().default(0),
    active: integer("active").notNull().default(1), // 1 = active, 0 = retired
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("kits_price_nonneg", sql`price_halalas >= 0`)],
);

export const kitItems = pgTable(
  "kit_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kitId: uuid("kit_id")
      .notNull()
      .references(() => kits.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    quantity: integer("quantity").notNull().default(1),
    unit: text("unit").notNull().default("piece"),
  },
  (t) => [
    index("kit_items_kit_id_idx").on(t.kitId),
    check("kit_items_quantity_positive", sql`quantity > 0`),
  ],
);

/**
 * inventory_ledger — append-only stock movement per partner per kit.
 * Positive delta = stock in (delivery, adjustment up), negative = stock
 * out (task consumption, adjustment down).
 */
export const inventoryLedger = pgTable(
  "inventory_ledger",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    partnerId: uuid("partner_id")
      .notNull()
      .references(() => partners.id, { onDelete: "cascade" }),
    kitId: uuid("kit_id")
      .notNull()
      .references(() => kits.id, { onDelete: "restrict" }),
    delta: integer("delta").notNull(),
    reason: ledgerReasonEnum("reason").notNull(),
    taskId: uuid("task_id").references(() => turnoverTasks.id, { onDelete: "set null" }),
    note: text("note"),
    /** Set for manual `adjustment` rows — the ops actor's better-auth user id. */
    actorId: text("actor_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("inventory_ledger_partner_kit_idx").on(t.partnerId, t.kitId),
    index("inventory_ledger_task_id_idx").on(t.taskId),
    check(
      "inventory_ledger_delta_nonzero",
      sql`delta <> 0`,
    ),
    check(
      "inventory_ledger_reason_shape",
      sql`(reason = 'task' AND task_id IS NOT NULL) OR (reason <> 'task')`,
    ),
  ],
);

/** kit_deliveries — a physical drop-off of kits to a partner's stock. */
export const kitDeliveries = pgTable(
  "kit_deliveries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    partnerId: uuid("partner_id")
      .notNull()
      .references(() => partners.id, { onDelete: "cascade" }),
    kitId: uuid("kit_id")
      .notNull()
      .references(() => kits.id, { onDelete: "restrict" }),
    quantity: integer("quantity").notNull(),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }).notNull().defaultNow(),
    note: text("note"),
    actorId: text("actor_id"),
  },
  (t) => [
    index("kit_deliveries_partner_id_idx").on(t.partnerId),
    check("kit_deliveries_quantity_positive", sql`quantity > 0`),
  ],
);

/** task_kit_usage — kit(s) consumed by a specific turnover task. */
export const taskKitUsage = pgTable(
  "task_kit_usage",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => turnoverTasks.id, { onDelete: "cascade" }),
    kitId: uuid("kit_id")
      .notNull()
      .references(() => kits.id, { onDelete: "restrict" }),
    quantity: integer("quantity").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("task_kit_usage_task_id_idx").on(t.taskId),
    check("task_kit_usage_quantity_positive", sql`quantity > 0`),
  ],
);

export type Kit = typeof kits.$inferSelect;
export type NewKit = typeof kits.$inferInsert;
export type KitItem = typeof kitItems.$inferSelect;
export type NewKitItem = typeof kitItems.$inferInsert;
export type InventoryLedgerRow = typeof inventoryLedger.$inferSelect;
export type NewInventoryLedgerRow = typeof inventoryLedger.$inferInsert;
export type KitDelivery = typeof kitDeliveries.$inferSelect;
export type NewKitDelivery = typeof kitDeliveries.$inferInsert;
export type TaskKitUsage = typeof taskKitUsage.$inferSelect;
export type NewTaskKitUsage = typeof taskKitUsage.$inferInsert;
