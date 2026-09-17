import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  time,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { accessModeEnum, bookingSourceEnum, linenModeEnum, unitTypeEnum } from "./enums";
import { kits } from "./kit";
import { organizations } from "./org";
import { partners } from "./partner";

/**
 * properties — the rented unit. Spec: "properties · الوحدة المؤجَّرة".
 * `checkoutTime`/`checkinTime` are wall-clock times in Asia/Riyadh (the
 * timezone for every window computation, see sql/030_triggers_turnover_engine.sql);
 * iCal feeds carry dates without times, so these defaults fill the gap.
 */
export const properties = pgTable(
  "properties",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    district: text("district"),
    unitType: unitTypeEnum("unit_type").notNull(),
    checkoutTime: time("checkout_time").notNull().default("12:00:00"),
    checkinTime: time("checkin_time").notNull().default("16:00:00"),
    accessMode: accessModeEnum("access_mode").notNull(),
    /**
     * Ciphertext only — encrypted application-side with a key held outside
     * the database (a Coolify-managed secret), never in cleartext here.
     * Read back exclusively through fn_reveal_access_code() (SECURITY
     * DEFINER), see sql/021_function_reveal_access_code.sql.
     */
    accessSecretEncrypted: text("access_secret_encrypted"),
    linenMode: linenModeEnum("linen_mode").notNull().default("host_stock"),
    linenSetsOnSite: integer("linen_sets_on_site").notNull().default(0),
    defaultKitId: uuid("default_kit_id").references(() => kits.id, { onDelete: "set null" }),
    primaryPartnerId: uuid("primary_partner_id")
      .notNull()
      .references(() => partners.id, { onDelete: "restrict" }),
    backupPartnerId: uuid("backup_partner_id").references(() => partners.id, {
      onDelete: "set null",
    }),
    /** Per-unit overrides layered onto the unit-type checklist template. */
    checklistOverrides: jsonb("checklist_overrides").notNull().default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("properties_org_id_idx").on(t.orgId),
    index("properties_primary_partner_id_idx").on(t.primaryPartnerId),
    index("properties_backup_partner_id_idx").on(t.backupPartnerId),
    check(
      "properties_backup_partner_differs",
      sql`backup_partner_id IS NULL OR backup_partner_id <> primary_partner_id`,
    ),
    check("properties_linen_sets_nonneg", sql`linen_sets_on_site >= 0`),
  ],
);

/**
 * channel_connections — one iCal link per platform per unit.
 * Spec: "channel_connections · رابط iCal لكل منصة لكل وحدة".
 */
export const channelConnections = pgTable(
  "channel_connections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    source: bookingSourceEnum("source").notNull(),
    icalUrl: text("ical_url").notNull(),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
    consecutiveFailures: integer("consecutive_failures").notNull().default(0),
    active: integer("active").notNull().default(1), // 1 = active, 0 = disabled
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("channel_connections_property_id_idx").on(t.propertyId),
    // "manual" is not a real feed; every non-manual source is unique per property.
    check(
      "channel_connections_failures_nonneg",
      sql`consecutive_failures >= 0`,
    ),
  ],
);

export type Property = typeof properties.$inferSelect;
export type NewProperty = typeof properties.$inferInsert;
export type ChannelConnection = typeof channelConnections.$inferSelect;
export type NewChannelConnection = typeof channelConnections.$inferInsert;
