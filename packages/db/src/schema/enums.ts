import { pgEnum } from "drizzle-orm/pg-core";

/**
 * Canonical domain enums — names and members match CONTRACT.md /
 * FOUMN-SPEC.txt "07 · System Design" exactly. Do not rename members;
 * app code, RLS policies and PL/pgSQL functions all match these strings
 * verbatim (see sql/010_rls_policies.sql, sql/020_functions_task_transitions.sql).
 */

/** Main happy-path states plus side states (escalated/cancelled/disputed). */
export const taskStatusEnum = pgEnum("task_status", [
  "scheduled",
  "offered",
  "accepted",
  "en_route",
  "in_progress",
  "completed",
  "verified",
  "billed",
  "escalated",
  "cancelled",
  "disputed",
]);

export const taskKindEnum = pgEnum("task_kind", ["turnover", "deep", "reclean", "manual"]);

export const accessModeEnum = pgEnum("access_mode", [
  "reception",
  "lockbox",
  "smart_lock",
  "handover",
]);

export const linenModeEnum = pgEnum("linen_mode", ["host_stock", "partner_laundry", "none"]);

export const unitTypeEnum = pgEnum("unit_type", ["studio", "1br", "2br", "3br"]);

export const partnerTypeEnum = pgEnum("partner_type", ["network", "private"]);

export const appRoleEnum = pgEnum("app_role", ["host_owner", "partner_admin", "worker", "ops"]);

export const photoPhaseEnum = pgEnum("photo_phase", ["before", "after", "issue", "kit", "linen"]);

export const bookingStatusEnum = pgEnum("booking_status", [
  "confirmed",
  "cancelled",
  "block_pending",
]);

export const bookingSourceEnum = pgEnum("booking_source", ["gathern", "airbnb", "manual"]);

export const offerModeEnum = pgEnum("offer_mode", ["sequential", "broadcast"]);

export const ledgerReasonEnum = pgEnum("ledger_reason", ["delivery", "task", "adjustment"]);

export const notificationChannelEnum = pgEnum("notification_channel", [
  "whatsapp",
  "sms",
  "in_app",
]);

export const invoiceStatusEnum = pgEnum("invoice_status", [
  "draft",
  "issued",
  "partially_paid",
  "paid",
  "overdue",
  "void",
]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "pending",
  "processing",
  "succeeded",
  "failed",
  "refunded",
]);

/**
 * Not in the CONTRACT.md canonical list but required by the spec's data
 * model table ("الجدول · الغرض · الحقول المهمة") — kept here rather than as
 * free text so illegal values are rejected at the schema level.
 */
export const billingModeEnum = pgEnum("billing_mode", ["per_task", "prepaid"]);

export const offerResponseEnum = pgEnum("offer_response", [
  "pending",
  "accepted",
  "declined",
  "expired",
]);

export const notificationStatusEnum = pgEnum("notification_status", [
  "pending",
  "sending",
  "sent",
  "failed",
]);
