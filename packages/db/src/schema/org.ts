import { sql } from "drizzle-orm";
import { check, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { appRoleEnum, billingModeEnum } from "./enums";

/**
 * organizations — a host account (individual or management office).
 * Spec: "organizations · حساب المضيف (فرد أو مكتب)"
 */
export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  vatNumber: text("vat_number"),
  billingMode: billingModeEnum("billing_mode").notNull().default("per_task"),
  /** Tokenized reference to a saved card at the payment provider — never a raw PAN. */
  paymentToken: text("payment_token"),
  whatsappOptInAt: timestamp("whatsapp_opt_in_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * memberships — role a given (better-auth) user holds inside a given
 * organization. Users themselves are owned by @foumn's auth layer
 * (better-auth) and are referenced here only by their opaque text id;
 * this package never creates a `users` table.
 *
 * Only `host_owner` and `ops` memberships are org-scoped this way — a
 * person can be a host on one org and, separately, a partner admin or
 * worker via packages/db/src/schema/partner.ts (partners/workers own
 * their own operator linkage so this file never has to import partner.ts
 * and risk a circular schema import).
 */
export const memberships = pgTable(
  "memberships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").references(() => organizations.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    role: appRoleEnum("role").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("memberships_org_id_idx").on(t.orgId),
    index("memberships_user_id_idx").on(t.userId),
    // host_owner and ops memberships recorded here must carry a matching
    // org_id/null shape; partner_admin and worker roles live in partner.ts.
    check(
      "memberships_role_org_shape",
      sql`(role = 'host_owner' AND org_id IS NOT NULL) OR (role = 'ops' AND org_id IS NULL)`,
    ),
  ],
);

export type Organization = typeof organizations.$inferSelect;
export type NewOrganization = typeof organizations.$inferInsert;
export type Membership = typeof memberships.$inferSelect;
export type NewMembership = typeof memberships.$inferInsert;
