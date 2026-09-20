import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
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

import {
  offerModeEnum,
  offerResponseEnum,
  photoPhaseEnum,
  taskKindEnum,
  taskStatusEnum,
  unitTypeEnum,
} from "./enums";
import { kits } from "./kit";
import { partners, workers } from "./partner";
import { properties } from "./property";
// `kits` above is a circular schema import (kit.ts references turnoverTasks
// back) — safe because every FK uses the `() => table.column` callback
// form. See the note in kit.ts.
import { bookings } from "./booking";

/**
 * turnover_tasks — the center of the system. Every state change happens
 * through a SECURITY DEFINER PL/pgSQL function (see
 * sql/020_functions_task_transitions.sql), never a client UPDATE — RLS
 * denies direct writes to `status` and the `price_*` columns for every
 * non-ops role (see sql/010_rls_policies.sql). Prices are pinned at
 * creation time from price_book and never recomputed retroactively.
 */
export const turnoverTasks = pgTable(
  "turnover_tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id").references(() => bookings.id, { onDelete: "set null" }),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    kind: taskKindEnum("kind").notNull().default("turnover"),
    /** Set for `reclean` tasks spawned from a disputed parent (ops decision, on the partner). */
    parentTaskId: uuid("parent_task_id").references((): AnyPgColumn => turnoverTasks.id, {
      onDelete: "set null",
    }),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    windowEnd: timestamp("window_end", { withTimezone: true }).notNull(),
    slackMinutes: integer("slack_minutes").notNull(),
    status: taskStatusEnum("status").notNull().default("scheduled"),
    partnerId: uuid("partner_id").references(() => partners.id, { onDelete: "set null" }),
    assignedWorkerId: uuid("assigned_worker_id").references(() => workers.id, {
      onDelete: "set null",
    }),
    kitId: uuid("kit_id").references(() => kits.id, { onDelete: "set null" }),
    linenSetsUsed: integer("linen_sets_used").notNull().default(0),
    /** Pinned at creation from price_book — VAT-inclusive integer halalas. */
    priceBaseHalalas: integer("price_base_halalas").notNull().default(0),
    priceKitHalalas: integer("price_kit_halalas").notNull().default(0),
    priceUrgentFeeHalalas: integer("price_urgent_fee_halalas").notNull().default(0),
    priceTotalHalalas: integer("price_total_halalas").notNull().default(0),
    /** Partner payout share pinned at creation (percent, 0-100), from price_book. */
    partnerSharePct: integer("partner_share_pct").notNull().default(0),
    /** True once execution finished but photo upload from the worker's offline queue has not landed. */
    pendingUpload: boolean("pending_upload").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("turnover_tasks_property_id_idx").on(t.propertyId),
    index("turnover_tasks_booking_id_idx").on(t.bookingId),
    index("turnover_tasks_partner_id_idx").on(t.partnerId),
    index("turnover_tasks_assigned_worker_id_idx").on(t.assignedWorkerId),
    index("turnover_tasks_status_idx").on(t.status),
    index("turnover_tasks_window_start_idx").on(t.windowStart),
    // ⟨task-01⟩ One LIVE ROOT task per booking — a real unique constraint,
    // not a name that claims to be one.
    //
    // The predecessor here was `turnover_tasks_booking_unique_live_idx`: a
    // plain `index()` despite "unique" in its name, while
    // `fn_recompute_task_for_booking` (sql/030) leans on it as a guarantee.
    // That function's check —
    //   select ... from turnover_tasks
    //    where booking_id = $1 and status <> 'cancelled' limit 1
    // — is a read that takes no lock and precedes the insert, so two
    // concurrent iCal syncs of the same booking both see "no task yet" and
    // both insert. Only the index can serialize them.
    //
    // Predicate, term by term:
    //   • `status <> 'cancelled'` — the *exact* liveness test
    //     fn_recompute_task_for_booking already applies, so the index and
    //     the code agree by construction. `cancelled` is the only member of
    //     task_status that unwinds a task (CLAUDE.md state machine); every
    //     other one — the terminal `verified`/`billed` just as much as the
    //     side states `escalated`/`disputed` — still stands for a real task
    //     for that checkout, and a second one would be a second charge.
    //     Narrowing this further would reopen the gap between the code's
    //     check and the constraint that is being closed here.
    //   • `parent_task_id IS NULL` — uniqueness is over ROOT tasks.
    //     fn_resolve_dispute (sql/020, 'reclean' branch) spawns a child
    //     task carrying its PARENT's booking_id while the parent sits at
    //     `verified`, i.e. live. Without this term the unique index would
    //     reject the spec's own re-clean path ("a task of kind `reclean` is
    //     created as a child of the disputed task (`parent_task_id` set)",
    //     openspec/specs/turnover-generation/spec.md). So: one
    //     turnover-engine task per booking, plus any number of child
    //     re-cleans hanging off it.
    //   • `booking_id IS NOT NULL` — `manual` tasks carry no booking. NULLs
    //     never collide in a unique index anyway, so this term only keeps
    //     the index small; it changes no guarantee.
    //
    // Migration: deliberately NOT `.concurrently()` — drizzle-kit push runs
    // its DDL inside a transaction and `CREATE INDEX CONCURRENTLY` is
    // rejected there (SQLSTATE 25001). Creation fails outright if a booking
    // already carries two live root tasks, so check first:
    //   select booking_id from turnover_tasks
    //    where booking_id is not null and parent_task_id is null
    //      and status <> 'cancelled'
    //    group by booking_id having count(*) > 1;
    // tests/pgtap/042_booking_uniqueness.sql asserts that set is empty.
    uniqueIndex("turnover_tasks_booking_live_uq")
      .on(t.bookingId)
      .where(sql`booking_id IS NOT NULL AND parent_task_id IS NULL AND status <> 'cancelled'`),
    check("turnover_tasks_window_order", sql`window_end > window_start`),
    check("turnover_tasks_prices_nonneg", sql`price_base_halalas >= 0 AND price_kit_halalas >= 0 AND price_urgent_fee_halalas >= 0 AND price_total_halalas >= 0`),
    check("turnover_tasks_partner_share_range", sql`partner_share_pct >= 0 AND partner_share_pct <= 100`),
    check("turnover_tasks_linen_sets_nonneg", sql`linen_sets_used >= 0`),
  ],
);

/**
 * task_events — append-only audit trail every timestamp and the SLA board
 * are derived from (offered, accepted, en_route, arrived, photo, issue,
 * completed, verified, disputed, escalated, cancelled, access_code_read...).
 * `type` is intentionally free text (not an enum): the notification and SLA
 * jobs key off it, but the set of event types grows without a schema
 * migration (new photo issue icons, new SLA nudges, etc).
 */
export const taskEvents = pgTable(
  "task_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => turnoverTasks.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    actorId: text("actor_id"),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    /** Optional worker geolocation with recorded consent, and any other event payload. */
    meta: jsonb("meta").notNull().default(sql`'{}'::jsonb`),
  },
  (t) => [
    index("task_events_task_id_idx").on(t.taskId),
    index("task_events_task_id_at_idx").on(t.taskId, t.at),
    index("task_events_type_idx").on(t.type),
  ],
);

/** task_offers — a task offered to a partner, sequential or broadcast. */
export const taskOffers = pgTable(
  "task_offers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => turnoverTasks.id, { onDelete: "cascade" }),
    partnerId: uuid("partner_id")
      .notNull()
      .references(() => partners.id, { onDelete: "cascade" }),
    mode: offerModeEnum("mode").notNull().default("sequential"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    response: offerResponseEnum("response").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
  },
  (t) => [
    index("task_offers_task_id_idx").on(t.taskId),
    index("task_offers_partner_id_idx").on(t.partnerId),
    index("task_offers_task_partner_pending_idx")
      .on(t.taskId, t.partnerId)
      .where(sql`response = 'pending'`),
  ],
);

/**
 * checklist_templates — the checklist for a task kind × unit type. Actual
 * per-task results merge this with the property's `checklist_overrides`
 * (see properties.checklistOverrides) — the merge happens in application
 * code / fn_offer_task, not in SQL.
 */
export const checklistTemplates = pgTable(
  "checklist_templates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Null = applies to every unit type. */
    unitType: unitTypeEnum("unit_type"),
    kind: taskKindEnum("kind").notNull().default("turnover"),
    /** Array of { room, label, photoRequired, phase: 'before' | 'after' }. */
    items: jsonb("items").notNull().default(sql`'[]'::jsonb`),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("checklist_templates_unit_kind_idx").on(t.unitType, t.kind)],
);

/** checklist_results — the resolved, per-task checklist and its completion state. */
export const checklistResults = pgTable(
  "checklist_results",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => turnoverTasks.id, { onDelete: "cascade" }),
    templateId: uuid("template_id").references(() => checklistTemplates.id, {
      onDelete: "set null",
    }),
    /** Resolved items (template + property overrides) with a `completed`/`photoIds` per item. */
    items: jsonb("items").notNull().default(sql`'[]'::jsonb`),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("checklist_results_task_id_idx").on(t.taskId)],
);

/** task_photos — before/after/issue/kit/linen photos, uploaded via short-lived signed S3 URLs. */
export const taskPhotos = pgTable(
  "task_photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => turnoverTasks.id, { onDelete: "cascade" }),
    phase: photoPhaseEnum("phase").notNull(),
    room: text("room"),
    storagePath: text("storage_path").notNull(),
    takenAt: timestamp("taken_at", { withTimezone: true }),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }),
  },
  (t) => [
    index("task_photos_task_id_idx").on(t.taskId),
    index("task_photos_task_phase_idx").on(t.taskId, t.phase),
  ],
);

export type TurnoverTask = typeof turnoverTasks.$inferSelect;
export type NewTurnoverTask = typeof turnoverTasks.$inferInsert;
export type TaskEvent = typeof taskEvents.$inferSelect;
export type NewTaskEvent = typeof taskEvents.$inferInsert;
export type TaskOffer = typeof taskOffers.$inferSelect;
export type NewTaskOffer = typeof taskOffers.$inferInsert;
export type ChecklistTemplate = typeof checklistTemplates.$inferSelect;
export type NewChecklistTemplate = typeof checklistTemplates.$inferInsert;
export type ChecklistResult = typeof checklistResults.$inferSelect;
export type NewChecklistResult = typeof checklistResults.$inferInsert;
export type TaskPhoto = typeof taskPhotos.$inferSelect;
export type NewTaskPhoto = typeof taskPhotos.$inferInsert;
