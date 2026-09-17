import { sql } from "drizzle-orm";
import { check, index, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { partners } from "./partner";
import { turnoverTasks } from "./task";

/**
 * audit_log — every manual override by ops (status jumps, price edits,
 * booking confirmations, inventory adjustments...), always with a reason.
 * Written by the SECURITY DEFINER functions themselves, not by app code,
 * so it cannot be bypassed. Spec: "audit_log · كل تعديل يدوي من العمليات".
 */
export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: text("actor_id").notNull(),
    table: text("table").notNull(),
    rowId: uuid("row_id").notNull(),
    before: jsonb("before"),
    after: jsonb("after"),
    reason: text("reason").notNull(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("audit_log_table_row_id_idx").on(t.table, t.rowId),
    index("audit_log_actor_id_idx").on(t.actorId),
    index("audit_log_at_idx").on(t.at),
  ],
);

/**
 * ratings — host rating of a completed task/partner, "تقييم بالاستثناء"
 * (rating only surfaced to the host on exception, not after every task).
 */
export const ratings = pgTable(
  "ratings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => turnoverTasks.id, { onDelete: "cascade" }),
    partnerId: uuid("partner_id")
      .notNull()
      .references(() => partners.id, { onDelete: "cascade" }),
    score: integer("score").notNull(),
    comment: text("comment"),
    actorId: text("actor_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("ratings_task_id_idx").on(t.taskId),
    index("ratings_partner_id_idx").on(t.partnerId),
    check("ratings_score_range", sql`score >= 1 AND score <= 5`),
  ],
);

export type AuditLogRow = typeof auditLog.$inferSelect;
export type NewAuditLogRow = typeof auditLog.$inferInsert;
export type Rating = typeof ratings.$inferSelect;
export type NewRating = typeof ratings.$inferInsert;
