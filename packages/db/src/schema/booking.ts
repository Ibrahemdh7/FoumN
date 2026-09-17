import { sql } from "drizzle-orm";
import { check, date, index, integer, jsonb, pgTable, timestamp, uuid } from "drizzle-orm/pg-core";

import { bookingStatusEnum } from "./enums";
import { properties } from "./property";

/**
 * bookings — a booking merged from one or more calendar sources for the
 * same unit (same-dates overlap across Gathern/Airbnb collapses to one
 * row). Spec: "bookings · حجز مدمج من مصدر أو أكثر".
 *
 * `sources` is a JSON array of `{ connectionId, uid, summaryHash }` — the
 * iCal description is never stored raw, only its hash (PDPL data
 * minimization; Airbnb's description carries a booking link + last 4
 * phone digits).
 */
export const bookings = pgTable(
  "bookings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    checkinDate: date("checkin_date").notNull(),
    checkoutDate: date("checkout_date").notNull(),
    status: bookingStatusEnum("status").notNull().default("confirmed"),
    sources: jsonb("sources").notNull().default(sql`'[]'::jsonb`),
    /** Consecutive successful syncs in which this booking was absent from its feed(s). */
    missingSyncs: integer("missing_syncs").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("bookings_property_id_idx").on(t.propertyId),
    index("bookings_property_checkout_idx").on(t.propertyId, t.checkoutDate),
    check("bookings_dates_order", sql`checkout_date > checkin_date`),
    check("bookings_missing_syncs_nonneg", sql`missing_syncs >= 0`),
  ],
);

export type Booking = typeof bookings.$inferSelect;
export type NewBooking = typeof bookings.$inferInsert;
