import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  integer,
  numeric,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

import { partnerTypeEnum } from "./enums";
import { organizations } from "./org";

/**
 * partners — a cleaning company, network-wide or private to one host.
 * Spec: "partners: type (network | private), org_id?, cr_number, districts[], score"
 */
export const partners = pgTable(
  "partners",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: partnerTypeEnum("type").notNull(),
    /** Set only for `private` partners exclusive to one host organization. */
    orgId: uuid("org_id").references(() => organizations.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    /** Commercial registration number — required for the service contract. */
    crNumber: text("cr_number"),
    districts: text("districts").array().notNull().default(sql`'{}'::text[]`),
    /** Rolling reliability score (0-100), used for dispatch ordering. */
    score: numeric("score", { precision: 5, scale: 2 }).notNull().default("100"),
    phone: text("phone"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("partners_org_id_idx").on(t.orgId),
    check(
      "partners_private_requires_org",
      sql`(type = 'network' AND org_id IS NULL) OR (type = 'private' AND org_id IS NOT NULL)`,
    ),
  ],
);

/**
 * partner_slots — capacity per partner per date per time slice (e.g.
 * 12:00-16:00), not per full day. Dispatch checks remaining capacity here
 * before offering a task sequentially or by broadcast.
 */
export const partnerSlots = pgTable(
  "partner_slots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    partnerId: uuid("partner_id")
      .notNull()
      .references(() => partners.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    /** Slot label, e.g. "12:00-16:00" — free text, validated in app code against the SLA calendar. */
    slot: text("slot").notNull(),
    capacity: integer("capacity").notNull().default(0),
    bookedCount: integer("booked_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("partner_slots_partner_date_slot_uq").on(t.partnerId, t.date, t.slot),
    index("partner_slots_partner_date_idx").on(t.partnerId, t.date),
    check("partner_slots_capacity_nonneg", sql`capacity >= 0 AND booked_count >= 0`),
  ],
);

/**
 * workers — a partner's cleaning staff. `userId` is populated once the
 * worker accepts their invite and creates a better-auth session; it stays
 * null for invited-but-not-yet-onboarded workers.
 */
export const workers = pgTable(
  "workers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    partnerId: uuid("partner_id")
      .notNull()
      .references(() => partners.id, { onDelete: "cascade" }),
    /** better-auth user id once the worker has activated their account. */
    userId: text("user_id"),
    phone: text("phone").notNull(),
    lang: text("lang").notNull().default("ar"), // 'ar' | 'ur' | 'en' — validated in app code / zod
    displayName: text("display_name").notNull(),
    photoUrl: text("photo_url"),
    /** WhatsApp/notification consent timestamp (PDPL). */
    consentAt: timestamp("consent_at", { withTimezone: true }),
    active: smallint("active").notNull().default(1), // 1 = active, 0 = deactivated
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("workers_partner_id_idx").on(t.partnerId),
    unique("workers_partner_phone_uq").on(t.partnerId, t.phone),
    index("workers_user_id_idx").on(t.userId),
  ],
);

export type Partner = typeof partners.$inferSelect;
export type NewPartner = typeof partners.$inferInsert;
export type PartnerSlot = typeof partnerSlots.$inferSelect;
export type NewPartnerSlot = typeof partnerSlots.$inferInsert;
export type Worker = typeof workers.$inferSelect;
export type NewWorker = typeof workers.$inferInsert;
