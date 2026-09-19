CREATE TYPE "public"."access_mode" AS ENUM('reception', 'lockbox', 'smart_lock', 'handover');--> statement-breakpoint
CREATE TYPE "public"."app_role" AS ENUM('host_owner', 'partner_admin', 'worker', 'ops');--> statement-breakpoint
CREATE TYPE "public"."billing_mode" AS ENUM('per_task', 'prepaid');--> statement-breakpoint
CREATE TYPE "public"."booking_source" AS ENUM('gathern', 'airbnb', 'manual');--> statement-breakpoint
CREATE TYPE "public"."booking_status" AS ENUM('confirmed', 'cancelled', 'block_pending');--> statement-breakpoint
CREATE TYPE "public"."invoice_status" AS ENUM('draft', 'issued', 'partially_paid', 'paid', 'overdue', 'void');--> statement-breakpoint
CREATE TYPE "public"."ledger_reason" AS ENUM('delivery', 'task', 'adjustment');--> statement-breakpoint
CREATE TYPE "public"."linen_mode" AS ENUM('host_stock', 'partner_laundry', 'none');--> statement-breakpoint
CREATE TYPE "public"."notification_channel" AS ENUM('whatsapp', 'sms', 'in_app');--> statement-breakpoint
CREATE TYPE "public"."notification_status" AS ENUM('pending', 'sending', 'sent', 'failed');--> statement-breakpoint
CREATE TYPE "public"."offer_mode" AS ENUM('sequential', 'broadcast');--> statement-breakpoint
CREATE TYPE "public"."offer_response" AS ENUM('pending', 'accepted', 'declined', 'expired');--> statement-breakpoint
CREATE TYPE "public"."partner_type" AS ENUM('network', 'private');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('pending', 'processing', 'succeeded', 'failed', 'refunded');--> statement-breakpoint
CREATE TYPE "public"."photo_phase" AS ENUM('before', 'after', 'issue', 'kit', 'linen');--> statement-breakpoint
CREATE TYPE "public"."task_kind" AS ENUM('turnover', 'deep', 'reclean', 'manual');--> statement-breakpoint
CREATE TYPE "public"."task_status" AS ENUM('scheduled', 'offered', 'accepted', 'en_route', 'in_progress', 'completed', 'verified', 'billed', 'escalated', 'cancelled', 'disputed');--> statement-breakpoint
CREATE TYPE "public"."unit_type" AS ENUM('studio', '1br', '2br', '3br');--> statement-breakpoint
CREATE TABLE "memberships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid,
	"user_id" text NOT NULL,
	"role" "app_role" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "memberships_role_org_shape" CHECK ((role = 'host_owner' AND org_id IS NOT NULL) OR (role = 'ops' AND org_id IS NULL))
);
--> statement-breakpoint
CREATE TABLE "organizations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"vat_number" text,
	"billing_mode" "billing_mode" DEFAULT 'per_task' NOT NULL,
	"payment_token" text,
	"whatsapp_opt_in_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "partner_slots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"partner_id" uuid NOT NULL,
	"date" date NOT NULL,
	"slot" text NOT NULL,
	"capacity" integer DEFAULT 0 NOT NULL,
	"booked_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "partner_slots_partner_date_slot_uq" UNIQUE("partner_id","date","slot"),
	CONSTRAINT "partner_slots_capacity_nonneg" CHECK (capacity >= 0 AND booked_count >= 0)
);
--> statement-breakpoint
CREATE TABLE "partners" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "partner_type" NOT NULL,
	"org_id" uuid,
	"name" text NOT NULL,
	"cr_number" text,
	"districts" text[] DEFAULT '{}'::text[] NOT NULL,
	"score" numeric(5, 2) DEFAULT '100' NOT NULL,
	"phone" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "partners_private_requires_org" CHECK ((type = 'network' AND org_id IS NULL) OR (type = 'private' AND org_id IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "workers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"partner_id" uuid NOT NULL,
	"user_id" text,
	"phone" text NOT NULL,
	"lang" text DEFAULT 'ar' NOT NULL,
	"display_name" text NOT NULL,
	"photo_url" text,
	"consent_at" timestamp with time zone,
	"active" smallint DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workers_partner_phone_uq" UNIQUE("partner_id","phone")
);
--> statement-breakpoint
CREATE TABLE "inventory_ledger" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"partner_id" uuid NOT NULL,
	"kit_id" uuid NOT NULL,
	"delta" integer NOT NULL,
	"reason" "ledger_reason" NOT NULL,
	"task_id" uuid,
	"note" text,
	"actor_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_ledger_delta_nonzero" CHECK (delta <> 0),
	CONSTRAINT "inventory_ledger_reason_shape" CHECK ((reason = 'task' AND task_id IS NOT NULL) OR (reason <> 'task'))
);
--> statement-breakpoint
CREATE TABLE "kit_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"partner_id" uuid NOT NULL,
	"kit_id" uuid NOT NULL,
	"quantity" integer NOT NULL,
	"delivered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"note" text,
	"actor_id" text,
	CONSTRAINT "kit_deliveries_quantity_positive" CHECK (quantity > 0)
);
--> statement-breakpoint
CREATE TABLE "kit_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kit_id" uuid NOT NULL,
	"name" text NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"unit" text DEFAULT 'piece' NOT NULL,
	CONSTRAINT "kit_items_quantity_positive" CHECK (quantity > 0)
);
--> statement-breakpoint
CREATE TABLE "kits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"unit_type" "unit_type",
	"price_halalas" integer DEFAULT 0 NOT NULL,
	"active" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "kits_price_nonneg" CHECK (price_halalas >= 0)
);
--> statement-breakpoint
CREATE TABLE "task_kit_usage" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"task_id" uuid NOT NULL,
	"kit_id" uuid NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "task_kit_usage_quantity_positive" CHECK (quantity > 0)
);
--> statement-breakpoint
CREATE TABLE "channel_connections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"property_id" uuid NOT NULL,
	"source" "booking_source" NOT NULL,
	"ical_url" text NOT NULL,
	"last_synced_at" timestamp with time zone,
	"consecutive_failures" integer DEFAULT 0 NOT NULL,
	"active" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "channel_connections_failures_nonneg" CHECK (consecutive_failures >= 0)
);
--> statement-breakpoint
CREATE TABLE "properties" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"label" text NOT NULL,
	"district" text,
	"unit_type" "unit_type" NOT NULL,
	"checkout_time" time DEFAULT '12:00:00' NOT NULL,
	"checkin_time" time DEFAULT '16:00:00' NOT NULL,
	"access_mode" "access_mode" NOT NULL,
	"access_secret_encrypted" text,
	"linen_mode" "linen_mode" DEFAULT 'host_stock' NOT NULL,
	"linen_sets_on_site" integer DEFAULT 0 NOT NULL,
	"default_kit_id" uuid,
	"primary_partner_id" uuid NOT NULL,
	"backup_partner_id" uuid,
	"checklist_overrides" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "properties_backup_partner_differs" CHECK (backup_partner_id IS NULL OR backup_partner_id <> primary_partner_id),
	CONSTRAINT "properties_linen_sets_nonneg" CHECK (linen_sets_on_site >= 0)
);
--> statement-breakpoint
CREATE TABLE "bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"property_id" uuid NOT NULL,
	"checkin_date" date NOT NULL,
	"checkout_date" date NOT NULL,
	"status" "booking_status" DEFAULT 'confirmed' NOT NULL,
	"sources" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"missing_syncs" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bookings_dates_order" CHECK (checkout_date > checkin_date),
	CONSTRAINT "bookings_missing_syncs_nonneg" CHECK (missing_syncs >= 0)
);
--> statement-breakpoint
CREATE TABLE "checklist_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"task_id" uuid NOT NULL,
	"template_id" uuid,
	"items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "checklist_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"unit_type" "unit_type",
	"kind" "task_kind" DEFAULT 'turnover' NOT NULL,
	"items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "task_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"task_id" uuid NOT NULL,
	"type" text NOT NULL,
	"actor_id" text,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"meta" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "task_offers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"task_id" uuid NOT NULL,
	"partner_id" uuid NOT NULL,
	"mode" "offer_mode" DEFAULT 'sequential' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"response" "offer_response" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"responded_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "task_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"task_id" uuid NOT NULL,
	"phase" "photo_phase" NOT NULL,
	"room" text,
	"storage_path" text NOT NULL,
	"taken_at" timestamp with time zone,
	"uploaded_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "turnover_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"booking_id" uuid,
	"property_id" uuid NOT NULL,
	"kind" "task_kind" DEFAULT 'turnover' NOT NULL,
	"parent_task_id" uuid,
	"window_start" timestamp with time zone NOT NULL,
	"window_end" timestamp with time zone NOT NULL,
	"slack_minutes" integer NOT NULL,
	"status" "task_status" DEFAULT 'scheduled' NOT NULL,
	"partner_id" uuid,
	"assigned_worker_id" uuid,
	"kit_id" uuid,
	"linen_sets_used" integer DEFAULT 0 NOT NULL,
	"price_base_halalas" integer DEFAULT 0 NOT NULL,
	"price_kit_halalas" integer DEFAULT 0 NOT NULL,
	"price_urgent_fee_halalas" integer DEFAULT 0 NOT NULL,
	"price_total_halalas" integer DEFAULT 0 NOT NULL,
	"partner_share_pct" integer DEFAULT 0 NOT NULL,
	"pending_upload" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "turnover_tasks_window_order" CHECK (window_end > window_start),
	CONSTRAINT "turnover_tasks_prices_nonneg" CHECK (price_base_halalas >= 0 AND price_kit_halalas >= 0 AND price_urgent_fee_halalas >= 0 AND price_total_halalas >= 0),
	CONSTRAINT "turnover_tasks_partner_share_range" CHECK (partner_share_pct >= 0 AND partner_share_pct <= 100),
	CONSTRAINT "turnover_tasks_linen_sets_nonneg" CHECK (linen_sets_used >= 0)
);
--> statement-breakpoint
CREATE TABLE "invoice_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invoice_id" uuid NOT NULL,
	"task_id" uuid,
	"description" text NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"unit_price_halalas" integer NOT NULL,
	"amount_halalas" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "invoice_lines_quantity_positive" CHECK (quantity > 0)
);
--> statement-breakpoint
CREATE TABLE "invoices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"seq" serial NOT NULL,
	"period_start" date NOT NULL,
	"period_end" date NOT NULL,
	"subtotal_halalas" integer DEFAULT 0 NOT NULL,
	"vat_amount_halalas" integer DEFAULT 0 NOT NULL,
	"total_halalas" integer DEFAULT 0 NOT NULL,
	"qr" text,
	"status" "invoice_status" DEFAULT 'draft' NOT NULL,
	"issued_at" timestamp with time zone,
	"due_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "invoices_seq_uq" UNIQUE("seq"),
	CONSTRAINT "invoices_period_order" CHECK (period_end >= period_start),
	CONSTRAINT "invoices_amounts_nonneg" CHECK (subtotal_halalas >= 0 AND vat_amount_halalas >= 0 AND total_halalas >= 0)
);
--> statement-breakpoint
CREATE TABLE "partner_payouts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"partner_id" uuid NOT NULL,
	"period_start" date NOT NULL,
	"period_end" date NOT NULL,
	"tasks_count" integer DEFAULT 0 NOT NULL,
	"amount_halalas" integer DEFAULT 0 NOT NULL,
	"provider_ref" text,
	"status" "payment_status" DEFAULT 'pending' NOT NULL,
	"paid_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "partner_payouts_partner_period_uq" UNIQUE("partner_id","period_start","period_end"),
	CONSTRAINT "partner_payouts_period_order" CHECK (period_end >= period_start),
	CONSTRAINT "partner_payouts_amounts_nonneg" CHECK (tasks_count >= 0 AND amount_halalas >= 0)
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invoice_id" uuid,
	"org_id" uuid NOT NULL,
	"amount_halalas" integer NOT NULL,
	"provider_ref" text NOT NULL,
	"status" "payment_status" DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payments_provider_ref_uq" UNIQUE("provider_ref"),
	CONSTRAINT "payments_amount_nonneg" CHECK (amount_halalas >= 0),
	CONSTRAINT "payments_attempts_nonneg" CHECK (attempts >= 0)
);
--> statement-breakpoint
CREATE TABLE "plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"unit_type" "unit_type" NOT NULL,
	"monthly_gross_halalas" integer NOT NULL,
	"included_turnovers" integer DEFAULT 0 NOT NULL,
	"overage_price_halalas" integer NOT NULL,
	"payg_price_halalas" integer NOT NULL,
	"deep_price_halalas" integer NOT NULL,
	"partner_share_pct" integer NOT NULL,
	"active" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plans_prices_nonneg" CHECK (monthly_gross_halalas >= 0 AND overage_price_halalas >= 0 AND payg_price_halalas >= 0 AND deep_price_halalas >= 0),
	CONSTRAINT "plans_partner_share_range" CHECK (partner_share_pct >= 0 AND partner_share_pct <= 100)
);
--> statement-breakpoint
CREATE TABLE "price_adjustments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invoice_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"amount_halalas" integer NOT NULL,
	"credit_note_seq" serial NOT NULL,
	"actor_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "price_adjustments_credit_note_seq_uq" UNIQUE("credit_note_seq")
);
--> statement-breakpoint
CREATE TABLE "price_book" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"unit_type" "unit_type",
	"kit_price_halalas" integer DEFAULT 0 NOT NULL,
	"urgent_fee_halalas" integer DEFAULT 0 NOT NULL,
	"season_pct" numeric(5, 2) DEFAULT '0' NOT NULL,
	"cancellation_ladder" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"valid_from" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "price_book_prices_nonneg" CHECK (kit_price_halalas >= 0 AND urgent_fee_halalas >= 0)
);
--> statement-breakpoint
CREATE TABLE "subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"property_id" uuid NOT NULL,
	"plan_id" uuid NOT NULL,
	"period" date NOT NULL,
	"turnovers_used" integer DEFAULT 0 NOT NULL,
	"paid_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subscriptions_property_period_uq" UNIQUE("property_id","period"),
	CONSTRAINT "subscriptions_turnovers_used_nonneg" CHECK (turnovers_used >= 0)
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"channel" "notification_channel" NOT NULL,
	"to" text NOT NULL,
	"template" text NOT NULL,
	"lang" text DEFAULT 'ar' NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" "notification_status" DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"claimed_at" timestamp with time zone,
	"sent_at" timestamp with time zone,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notifications_attempts_nonneg" CHECK (attempts >= 0)
);
--> statement-breakpoint
CREATE TABLE "whatsapp_inbound" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"from" text NOT NULL,
	"text" text NOT NULL,
	"matched_offer_id" uuid,
	"provider_message_id" text,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_id" text NOT NULL,
	"table" text NOT NULL,
	"row_id" uuid NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"reason" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ratings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"task_id" uuid NOT NULL,
	"partner_id" uuid NOT NULL,
	"score" integer NOT NULL,
	"comment" text,
	"actor_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ratings_score_range" CHECK (score >= 1 AND score <= 5)
);
--> statement-breakpoint
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_slots" ADD CONSTRAINT "partner_slots_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partners" ADD CONSTRAINT "partners_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workers" ADD CONSTRAINT "workers_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_ledger" ADD CONSTRAINT "inventory_ledger_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_ledger" ADD CONSTRAINT "inventory_ledger_kit_id_kits_id_fk" FOREIGN KEY ("kit_id") REFERENCES "public"."kits"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_ledger" ADD CONSTRAINT "inventory_ledger_task_id_turnover_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."turnover_tasks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kit_deliveries" ADD CONSTRAINT "kit_deliveries_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kit_deliveries" ADD CONSTRAINT "kit_deliveries_kit_id_kits_id_fk" FOREIGN KEY ("kit_id") REFERENCES "public"."kits"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kit_items" ADD CONSTRAINT "kit_items_kit_id_kits_id_fk" FOREIGN KEY ("kit_id") REFERENCES "public"."kits"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_kit_usage" ADD CONSTRAINT "task_kit_usage_task_id_turnover_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."turnover_tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_kit_usage" ADD CONSTRAINT "task_kit_usage_kit_id_kits_id_fk" FOREIGN KEY ("kit_id") REFERENCES "public"."kits"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "channel_connections" ADD CONSTRAINT "channel_connections_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "properties" ADD CONSTRAINT "properties_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "properties" ADD CONSTRAINT "properties_default_kit_id_kits_id_fk" FOREIGN KEY ("default_kit_id") REFERENCES "public"."kits"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "properties" ADD CONSTRAINT "properties_primary_partner_id_partners_id_fk" FOREIGN KEY ("primary_partner_id") REFERENCES "public"."partners"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "properties" ADD CONSTRAINT "properties_backup_partner_id_partners_id_fk" FOREIGN KEY ("backup_partner_id") REFERENCES "public"."partners"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checklist_results" ADD CONSTRAINT "checklist_results_task_id_turnover_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."turnover_tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checklist_results" ADD CONSTRAINT "checklist_results_template_id_checklist_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."checklist_templates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_events" ADD CONSTRAINT "task_events_task_id_turnover_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."turnover_tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_offers" ADD CONSTRAINT "task_offers_task_id_turnover_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."turnover_tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_offers" ADD CONSTRAINT "task_offers_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_photos" ADD CONSTRAINT "task_photos_task_id_turnover_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."turnover_tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turnover_tasks" ADD CONSTRAINT "turnover_tasks_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turnover_tasks" ADD CONSTRAINT "turnover_tasks_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turnover_tasks" ADD CONSTRAINT "turnover_tasks_parent_task_id_turnover_tasks_id_fk" FOREIGN KEY ("parent_task_id") REFERENCES "public"."turnover_tasks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turnover_tasks" ADD CONSTRAINT "turnover_tasks_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turnover_tasks" ADD CONSTRAINT "turnover_tasks_assigned_worker_id_workers_id_fk" FOREIGN KEY ("assigned_worker_id") REFERENCES "public"."workers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turnover_tasks" ADD CONSTRAINT "turnover_tasks_kit_id_kits_id_fk" FOREIGN KEY ("kit_id") REFERENCES "public"."kits"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_lines" ADD CONSTRAINT "invoice_lines_invoice_id_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_lines" ADD CONSTRAINT "invoice_lines_task_id_turnover_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."turnover_tasks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_payouts" ADD CONSTRAINT "partner_payouts_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_invoice_id_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "price_adjustments" ADD CONSTRAINT "price_adjustments_invoice_id_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "whatsapp_inbound" ADD CONSTRAINT "whatsapp_inbound_matched_offer_id_task_offers_id_fk" FOREIGN KEY ("matched_offer_id") REFERENCES "public"."task_offers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_task_id_turnover_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."turnover_tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "memberships_org_id_idx" ON "memberships" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX "memberships_user_id_idx" ON "memberships" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "partner_slots_partner_date_idx" ON "partner_slots" USING btree ("partner_id","date");--> statement-breakpoint
CREATE INDEX "partners_org_id_idx" ON "partners" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX "workers_partner_id_idx" ON "workers" USING btree ("partner_id");--> statement-breakpoint
CREATE INDEX "workers_user_id_idx" ON "workers" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "inventory_ledger_partner_kit_idx" ON "inventory_ledger" USING btree ("partner_id","kit_id");--> statement-breakpoint
CREATE INDEX "inventory_ledger_task_id_idx" ON "inventory_ledger" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "kit_deliveries_partner_id_idx" ON "kit_deliveries" USING btree ("partner_id");--> statement-breakpoint
CREATE INDEX "kit_items_kit_id_idx" ON "kit_items" USING btree ("kit_id");--> statement-breakpoint
CREATE INDEX "task_kit_usage_task_id_idx" ON "task_kit_usage" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "channel_connections_property_id_idx" ON "channel_connections" USING btree ("property_id");--> statement-breakpoint
CREATE INDEX "properties_org_id_idx" ON "properties" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX "properties_primary_partner_id_idx" ON "properties" USING btree ("primary_partner_id");--> statement-breakpoint
CREATE INDEX "properties_backup_partner_id_idx" ON "properties" USING btree ("backup_partner_id");--> statement-breakpoint
CREATE INDEX "bookings_property_id_idx" ON "bookings" USING btree ("property_id");--> statement-breakpoint
CREATE INDEX "bookings_property_checkout_idx" ON "bookings" USING btree ("property_id","checkout_date");--> statement-breakpoint
CREATE INDEX "checklist_results_task_id_idx" ON "checklist_results" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "checklist_templates_unit_kind_idx" ON "checklist_templates" USING btree ("unit_type","kind");--> statement-breakpoint
CREATE INDEX "task_events_task_id_idx" ON "task_events" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "task_events_task_id_at_idx" ON "task_events" USING btree ("task_id","at");--> statement-breakpoint
CREATE INDEX "task_events_type_idx" ON "task_events" USING btree ("type");--> statement-breakpoint
CREATE INDEX "task_offers_task_id_idx" ON "task_offers" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "task_offers_partner_id_idx" ON "task_offers" USING btree ("partner_id");--> statement-breakpoint
CREATE INDEX "task_offers_task_partner_pending_idx" ON "task_offers" USING btree ("task_id","partner_id") WHERE response = 'pending';--> statement-breakpoint
CREATE INDEX "task_photos_task_id_idx" ON "task_photos" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "task_photos_task_phase_idx" ON "task_photos" USING btree ("task_id","phase");--> statement-breakpoint
CREATE INDEX "turnover_tasks_property_id_idx" ON "turnover_tasks" USING btree ("property_id");--> statement-breakpoint
CREATE INDEX "turnover_tasks_booking_id_idx" ON "turnover_tasks" USING btree ("booking_id");--> statement-breakpoint
CREATE INDEX "turnover_tasks_partner_id_idx" ON "turnover_tasks" USING btree ("partner_id");--> statement-breakpoint
CREATE INDEX "turnover_tasks_assigned_worker_id_idx" ON "turnover_tasks" USING btree ("assigned_worker_id");--> statement-breakpoint
CREATE INDEX "turnover_tasks_status_idx" ON "turnover_tasks" USING btree ("status");--> statement-breakpoint
CREATE INDEX "turnover_tasks_window_start_idx" ON "turnover_tasks" USING btree ("window_start");--> statement-breakpoint
CREATE INDEX "turnover_tasks_booking_unique_live_idx" ON "turnover_tasks" USING btree ("booking_id") WHERE booking_id IS NOT NULL AND status <> 'cancelled';--> statement-breakpoint
CREATE INDEX "invoice_lines_invoice_id_idx" ON "invoice_lines" USING btree ("invoice_id");--> statement-breakpoint
CREATE INDEX "invoice_lines_task_id_idx" ON "invoice_lines" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "invoices_org_id_idx" ON "invoices" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX "partner_payouts_partner_id_idx" ON "partner_payouts" USING btree ("partner_id");--> statement-breakpoint
CREATE INDEX "payments_invoice_id_idx" ON "payments" USING btree ("invoice_id");--> statement-breakpoint
CREATE INDEX "payments_org_id_idx" ON "payments" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX "price_adjustments_invoice_id_idx" ON "price_adjustments" USING btree ("invoice_id");--> statement-breakpoint
CREATE INDEX "price_book_unit_type_valid_from_idx" ON "price_book" USING btree ("unit_type","valid_from");--> statement-breakpoint
CREATE INDEX "subscriptions_property_id_idx" ON "subscriptions" USING btree ("property_id");--> statement-breakpoint
CREATE INDEX "notifications_status_idx" ON "notifications" USING btree ("status");--> statement-breakpoint
CREATE INDEX "notifications_status_created_at_idx" ON "notifications" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "whatsapp_inbound_from_idx" ON "whatsapp_inbound" USING btree ("from");--> statement-breakpoint
CREATE INDEX "whatsapp_inbound_matched_offer_id_idx" ON "whatsapp_inbound" USING btree ("matched_offer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "whatsapp_inbound_provider_message_id_uq_idx" ON "whatsapp_inbound" USING btree ("provider_message_id") WHERE provider_message_id IS NOT NULL;--> statement-breakpoint
CREATE INDEX "audit_log_table_row_id_idx" ON "audit_log" USING btree ("table","row_id");--> statement-breakpoint
CREATE INDEX "audit_log_actor_id_idx" ON "audit_log" USING btree ("actor_id");--> statement-breakpoint
CREATE INDEX "audit_log_at_idx" ON "audit_log" USING btree ("at");--> statement-breakpoint
CREATE INDEX "ratings_task_id_idx" ON "ratings" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "ratings_partner_id_idx" ON "ratings" USING btree ("partner_id");