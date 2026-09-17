import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { notificationChannelEnum, notificationStatusEnum } from "./enums";
import { taskOffers } from "./task";

/**
 * notifications — the outbox. A trigger inserts rows here (task offered,
 * assigned, en_route, completed, disputed, escalated, kit-low reminder,
 * ...); jobs/notify claims a batch every minute with
 * `fn_claim_notifications()` (FOR UPDATE SKIP LOCKED, status 'sending') so
 * two overlapping runs never double-send. See sql/050_notifications_outbox.sql.
 */
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    channel: notificationChannelEnum("channel").notNull(),
    to: text("to").notNull(),
    /** WhatsApp/SMS template name (Meta-approved template id for whatsapp). */
    template: text("template").notNull(),
    lang: text("lang").notNull().default("ar"), // 'ar' | 'en' | 'ur'
    payload: jsonb("payload").notNull().default(sql`'{}'::jsonb`),
    status: notificationStatusEnum("status").notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    lastError: text("last_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("notifications_status_idx").on(t.status),
    index("notifications_status_created_at_idx").on(t.status, t.createdAt),
    check("notifications_attempts_nonneg", sql`attempts >= 0`),
  ],
);

/**
 * whatsapp_inbound — incoming WhatsApp messages (worker reports, partner
 * "قبول"/"رفض" replies). `matchedOfferId` is set once the reply is parsed
 * against an open task_offer.
 */
export const whatsappInbound = pgTable(
  "whatsapp_inbound",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    from: text("from").notNull(),
    text: text("text").notNull(),
    matchedOfferId: uuid("matched_offer_id").references(() => taskOffers.id, {
      onDelete: "set null",
    }),
    /** WhatsApp Cloud API message id — used to drop duplicate webhook deliveries. */
    providerMessageId: text("provider_message_id"),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("whatsapp_inbound_from_idx").on(t.from),
    index("whatsapp_inbound_matched_offer_id_idx").on(t.matchedOfferId),
    // Dedupe repeated webhook deliveries of the same WhatsApp message.
    uniqueIndex("whatsapp_inbound_provider_message_id_uq_idx")
      .on(t.providerMessageId)
      .where(sql`provider_message_id IS NOT NULL`),
  ],
);

export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;
export type WhatsappInbound = typeof whatsappInbound.$inferSelect;
export type NewWhatsappInbound = typeof whatsappInbound.$inferInsert;
