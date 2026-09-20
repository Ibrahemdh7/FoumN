import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { invoiceStatusEnum, paymentStatusEnum, unitTypeEnum } from "./enums";
import { organizations } from "./org";
import { partners } from "./partner";
import { properties } from "./property";
import { turnoverTasks } from "./task";

/**
 * plans — the monthly subscription plans per unit type.
 * Spec: "plans: unit_type, monthly_gross, included_turnovers, overage_price, payg_price, deep_price, partner_share_pct".
 */
export const plans = pgTable(
  "plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    unitType: unitTypeEnum("unit_type").notNull(),
    monthlyGrossHalalas: integer("monthly_gross_halalas").notNull(),
    includedTurnovers: integer("included_turnovers").notNull().default(0),
    overagePriceHalalas: integer("overage_price_halalas").notNull(),
    paygPriceHalalas: integer("payg_price_halalas").notNull(),
    deepPriceHalalas: integer("deep_price_halalas").notNull(),
    partnerSharePct: integer("partner_share_pct").notNull(),
    active: integer("active").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  () => [
    check(
      "plans_prices_nonneg",
      sql`monthly_gross_halalas >= 0 AND overage_price_halalas >= 0 AND payg_price_halalas >= 0 AND deep_price_halalas >= 0`,
    ),
    check("plans_partner_share_range", sql`partner_share_pct >= 0 AND partner_share_pct <= 100`),
  ],
);

/** subscriptions — a property's active plan for a billing period (calendar month). */
export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plans.id, { onDelete: "restrict" }),
    /** First day of the billing month, e.g. 2026-09-01. */
    period: date("period").notNull(),
    turnoversUsed: integer("turnovers_used").notNull().default(0),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("subscriptions_property_period_uq").on(t.propertyId, t.period),
    index("subscriptions_property_id_idx").on(t.propertyId),
    check("subscriptions_turnovers_used_nonneg", sql`turnovers_used >= 0`),
  ],
);

/**
 * price_book — versioned pricing inputs (pay-as-you-go base price, kit
 * price, urgent fee, seasonal multiplier, cancellation ladder) that
 * turnover_tasks pins from at creation time. Spec: "price_book: kit
 * prices, urgent_fee, season_pct, cancellation ladder, valid_from".
 *
 * ⟨price-01⟩ Until 0003-runtime-integrity this table carried **no base
 * price at all**: a single `unit_type is null` row with a kit price and an
 * urgent fee. `fn_price_turnover_task` (sql/030) therefore used
 * `urgent_fee_halalas` as the base, so every unpriced unit type billed the
 * same 30.00 SAR and a short-notice task paid that surcharge twice
 * (30.00 base + 30.00 urgent + 25.00 kit = 85.00 instead of 125.00).
 * `payg_price_halalas` is that missing source.
 */
export const priceBook = pgTable(
  "price_book",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /**
     * Null = the default book row: fees only (kit, urgent, season,
     * cancellation ladder), applying to every unit type that has no row of
     * its own. A base price may never live on it — see
     * `price_book_payg_requires_unit_type`.
     */
    unitType: unitTypeEnum("unit_type"),
    /**
     * Pay-as-you-go base price of one turnover for this unit type, in
     * VAT-inclusive halalas — the price a unit with no active monthly plan
     * is charged before the kit and the urgency surcharge.
     *
     * Nullable on purpose, for two reasons:
     *   1. `price_book` already holds rows on the live instance, so a
     *      NOT NULL column without a default could not be added at all;
     *      and inventing a default here would silently price every unit
     *      type the same — the very bug this column exists to end.
     *   2. The `unit_type is null` default row genuinely has no base
     *      price: a base price is per unit type by definition.
     *
     * A null (or missing) row is never treated as 0 — `fn_price_turnover_task`
     * raises and names the unit type instead (spec billing-and-vat:
     * "Pricing fails loudly when no published rate matches").
     */
    paygPriceHalalas: integer("payg_price_halalas"),
    kitPriceHalalas: integer("kit_price_halalas").notNull().default(0),
    urgentFeeHalalas: integer("urgent_fee_halalas").notNull().default(0),
    /** Seasonal multiplier as a percent added on top of base, e.g. 20.00 = +20%. */
    seasonPct: numeric("season_pct", { precision: 5, scale: 2 }).notNull().default("0"),
    /** Array of { hoursBefore, feePct | feeHalalas } cancellation tiers. */
    cancellationLadder: jsonb("cancellation_ladder").notNull().default(sql`'[]'::jsonb`),
    validFrom: timestamp("valid_from", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("price_book_unit_type_valid_from_idx").on(t.unitType, t.validFrom),
    check("price_book_prices_nonneg", sql`kit_price_halalas >= 0 AND urgent_fee_halalas >= 0`),
    /**
     * 0 is not a price. A zero base would bill a real turnover for free and
     * pass every "is it set?" check — louder to reject it at the column.
     */
    check(
      "price_book_payg_price_positive",
      sql`payg_price_halalas is null or payg_price_halalas > 0`,
    ),
    /**
     * A base price only means something attached to a unit type. Allowing
     * one on the `unit_type is null` default row would recreate the old
     * "one price for all four unit types" behaviour through the back door.
     */
    check(
      "price_book_payg_requires_unit_type",
      sql`payg_price_halalas is null or unit_type is not null`,
    ),
  ],
);

/**
 * invoices — VAT invoice to the host. `seq` is a strictly increasing,
 * never-deleted sequence number, required by the simplified e-invoicing
 * rules (QR, no retroactive edits since day one; see spec "الفوترة الضريبية").
 */
export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    seq: serial("seq").notNull(),
    periodStart: date("period_start").notNull(),
    periodEnd: date("period_end").notNull(),
    subtotalHalalas: integer("subtotal_halalas").notNull().default(0),
    vatAmountHalalas: integer("vat_amount_halalas").notNull().default(0),
    totalHalalas: integer("total_halalas").notNull().default(0),
    /** Simplified-invoice QR payload (ZATCA phase 1). */
    qr: text("qr"),
    status: invoiceStatusEnum("status").notNull().default("draft"),
    issuedAt: timestamp("issued_at", { withTimezone: true }),
    dueAt: timestamp("due_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("invoices_seq_uq").on(t.seq),
    index("invoices_org_id_idx").on(t.orgId),
    /**
     * ⟨bill-02⟩ ⟨w3-01⟩ ⟨w3-04⟩ One **effective** invoice per (org, period).
     *
     * Declared here as well as in `sql/040_triggers_inventory_and_billing.sql`,
     * and that duplication is the point: 040 is the migration path that runs
     * against the live instance, but an index the Drizzle schema cannot see is
     * an index the next `drizzle-kit push`/`generate` **drops**, because it
     * reads the schema as the whole truth and treats anything else as drift to
     * be removed. Leaving it out of here was a silent countdown to the double
     * billing this index exists to stop. Any change to one is a change to both
     * in the same commit — same name, same columns, same predicate.
     *
     * Why **partial** rather than a plain `unique(...)` constraint: a
     * unconditional key makes voiding an invoice and re-issuing one for the
     * same period structurally impossible forever. A voided invoice is never
     * deleted — its `seq` is part of the unbroken tax-document sequence — so
     * it would sit on the key and block every replacement, and void-then-
     * re-issue is an ordinary business path (wrong period, wrong host, a fix
     * before payment), not an edge case.
     *
     * The six `invoice_status` values (see `./enums.ts`) answer one question:
     * does this row represent a live monetary claim on the host for this
     * period? `draft` (the open container the week's lines accumulate in),
     * `issued`, `partially_paid`, `paid` and `overdue` all do — payment state
     * describes settlement, not existence, so a second invoice beside any of
     * them is a second claim for one turnover. Only `void` does not: voiding
     * negates the claim entirely and leaves the row as record alone.
     *
     * Hence `status <> 'void'` — written as an exclusion rather than a list of
     * the five, so that any status added later defaults to **reserving** the
     * period (the safe direction for money) while 040's enum guard halts the
     * migration until that choice is made explicitly.
     *
     * A drizzle-kit constraint note: `unique()` emits a UNIQUE CONSTRAINT,
     * which Postgres cannot make partial. `uniqueIndex().where()` emits a
     * partial UNIQUE INDEX, which is what 040 creates and what the live
     * instance carries.
     */
    uniqueIndex("invoices_org_period_uq")
      .on(t.orgId, t.periodStart, t.periodEnd)
      .where(sql`status <> 'void'`),
    check("invoices_period_order", sql`period_end >= period_start`),
    check(
      "invoices_amounts_nonneg",
      sql`subtotal_halalas >= 0 AND vat_amount_halalas >= 0 AND total_halalas >= 0`,
    ),
  ],
);

/** invoice_lines — one line per billed task (usage) or per subscription charge. */
export const invoiceLines = pgTable(
  "invoice_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => invoices.id, { onDelete: "cascade" }),
    taskId: uuid("task_id").references(() => turnoverTasks.id, { onDelete: "set null" }),
    description: text("description").notNull(),
    quantity: integer("quantity").notNull().default(1),
    unitPriceHalalas: integer("unit_price_halalas").notNull(),
    amountHalalas: integer("amount_halalas").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("invoice_lines_invoice_id_idx").on(t.invoiceId),
    /**
     * Subsumed by `invoice_lines_task_uq` below (a unique index on the same
     * single column serves every lookup this one did). Kept because it exists
     * on the live instance and this file's job is to match reality exactly —
     * dropping it is a separate, deliberate change, not a side effect of
     * declaring the constraint.
     */
    index("invoice_lines_task_id_idx").on(t.taskId),
    /**
     * ⟨bill-01⟩ ⟨w3-04⟩ One invoice line per task, ever — enforced by the
     * database, not by code discipline. The supported `verified → disputed →
     * verified` path used to append a **second** line for the same task and
     * bill the host twice for one turnover.
     *
     * Declared here as well as in `sql/040_triggers_inventory_and_billing.sql`
     * for the same reason as `invoices_org_period_uq`: what the Drizzle schema
     * does not see, the next `drizzle-kit push`/`generate` drops.
     *
     * `task_id` is nullable (a subscription line has no task) and Postgres
     * treats every NULL as distinct, so subscription lines never collide.
     *
     * Deliberately **not** partial, unlike `invoices_org_period_uq`: "one
     * turnover, one charge" is a rule about the task, not about the document.
     * Re-issuing a voided invoice **moves** the task's existing line to the
     * new document rather than creating a second one, so this key stays
     * satisfied. Making it conditional on invoice status would re-open exactly
     * the double billing it closes — and could not be written anyway, since an
     * index predicate cannot read another table and the status lives on
     * `invoices`.
     */
    uniqueIndex("invoice_lines_task_uq").on(t.taskId),
    check("invoice_lines_quantity_positive", sql`quantity > 0`),
  ],
);

/** price_adjustments — credit notes / partial write-offs against an invoice. */
export const priceAdjustments = pgTable(
  "price_adjustments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => invoices.id, { onDelete: "cascade" }),
    reason: text("reason").notNull(),
    /** Negative = credit to the host. */
    amountHalalas: integer("amount_halalas").notNull(),
    creditNoteSeq: serial("credit_note_seq").notNull(),
    actorId: text("actor_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("price_adjustments_credit_note_seq_uq").on(t.creditNoteSeq),
    index("price_adjustments_invoice_id_idx").on(t.invoiceId),
  ],
);

/** payments — a charge attempt against the host's saved payment token. */
export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    invoiceId: uuid("invoice_id").references(() => invoices.id, { onDelete: "set null" }),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    amountHalalas: integer("amount_halalas").notNull(),
    /** Idempotency key: the payments row is created before the charge request and re-queried by this ref on retry. */
    providerRef: text("provider_ref").notNull(),
    status: paymentStatusEnum("status").notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("payments_provider_ref_uq").on(t.providerRef),
    index("payments_invoice_id_idx").on(t.invoiceId),
    index("payments_org_id_idx").on(t.orgId),
    check("payments_amount_nonneg", sql`amount_halalas >= 0`),
    check("payments_attempts_nonneg", sql`attempts >= 0`),
  ],
);

/** partner_payouts — the weekly settlement run to one partner. */
export const partnerPayouts = pgTable(
  "partner_payouts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    partnerId: uuid("partner_id")
      .notNull()
      .references(() => partners.id, { onDelete: "restrict" }),
    periodStart: date("period_start").notNull(),
    periodEnd: date("period_end").notNull(),
    tasksCount: integer("tasks_count").notNull().default(0),
    amountHalalas: integer("amount_halalas").notNull().default(0),
    providerRef: text("provider_ref"),
    status: paymentStatusEnum("status").notNull().default("pending"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("partner_payouts_partner_period_uq").on(t.partnerId, t.periodStart, t.periodEnd),
    index("partner_payouts_partner_id_idx").on(t.partnerId),
    check("partner_payouts_period_order", sql`period_end >= period_start`),
    check(
      "partner_payouts_amounts_nonneg",
      sql`tasks_count >= 0 AND amount_halalas >= 0`,
    ),
  ],
);

export type Plan = typeof plans.$inferSelect;
export type NewPlan = typeof plans.$inferInsert;
export type Subscription = typeof subscriptions.$inferSelect;
export type NewSubscription = typeof subscriptions.$inferInsert;
export type PriceBookRow = typeof priceBook.$inferSelect;
export type NewPriceBookRow = typeof priceBook.$inferInsert;
export type Invoice = typeof invoices.$inferSelect;
export type NewInvoice = typeof invoices.$inferInsert;
export type InvoiceLine = typeof invoiceLines.$inferSelect;
export type NewInvoiceLine = typeof invoiceLines.$inferInsert;
export type PriceAdjustment = typeof priceAdjustments.$inferSelect;
export type NewPriceAdjustment = typeof priceAdjustments.$inferInsert;
export type Payment = typeof payments.$inferSelect;
export type NewPayment = typeof payments.$inferInsert;
export type PartnerPayout = typeof partnerPayouts.$inferSelect;
export type NewPartnerPayout = typeof partnerPayouts.$inferInsert;
