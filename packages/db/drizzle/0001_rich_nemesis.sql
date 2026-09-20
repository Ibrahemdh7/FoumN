DROP INDEX "turnover_tasks_booking_unique_live_idx";--> statement-breakpoint
ALTER TABLE "price_book" ADD COLUMN "payg_price_halalas" integer;--> statement-breakpoint
CREATE UNIQUE INDEX "turnover_tasks_booking_live_uq" ON "turnover_tasks" USING btree ("booking_id") WHERE booking_id IS NOT NULL AND parent_task_id IS NULL AND status <> 'cancelled';--> statement-breakpoint
CREATE UNIQUE INDEX "invoice_lines_task_uq" ON "invoice_lines" USING btree ("task_id");--> statement-breakpoint
CREATE UNIQUE INDEX "invoices_org_period_uq" ON "invoices" USING btree ("org_id","period_start","period_end") WHERE status <> 'void';--> statement-breakpoint
ALTER TABLE "price_book" ADD CONSTRAINT "price_book_payg_price_positive" CHECK (payg_price_halalas is null or payg_price_halalas > 0);--> statement-breakpoint
ALTER TABLE "price_book" ADD CONSTRAINT "price_book_payg_requires_unit_type" CHECK (payg_price_halalas is null or unit_type is not null);