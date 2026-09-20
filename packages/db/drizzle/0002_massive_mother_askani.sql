CREATE TYPE "public"."waitlist_role" AS ENUM('host', 'partner');--> statement-breakpoint
CREATE TABLE "waitlist_signups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"phone" text NOT NULL,
	"city" text NOT NULL,
	"units" integer NOT NULL,
	"role" "waitlist_role" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "waitlist_signups_units_range" CHECK (units between 1 and 999)
);
--> statement-breakpoint
CREATE UNIQUE INDEX "waitlist_signups_phone_uq_idx" ON "waitlist_signups" USING btree ("phone");