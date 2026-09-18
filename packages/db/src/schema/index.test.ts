import { describe, expect, it } from "vitest";

import * as schema from "./index";

/**
 * A pure structural smoke test — no database connection. The real
 * correctness tests (RLS, transitions, triggers) live in
 * packages/db/tests/pgtap/*.sql and need a live Postgres; see that
 * directory's README. This file only guards against the class of bug a
 * DB test can't catch cheaply: a table/enum silently dropped from the
 * schema barrel export, or a table defined without a primary key.
 */
describe("schema barrel exports", () => {
  const expectedTables = [
    "organizations",
    "memberships",
    "partners",
    "partnerSlots",
    "workers",
    "kits",
    "kitItems",
    "inventoryLedger",
    "kitDeliveries",
    "taskKitUsage",
    "properties",
    "channelConnections",
    "bookings",
    "turnoverTasks",
    "taskEvents",
    "taskOffers",
    "checklistTemplates",
    "checklistResults",
    "taskPhotos",
    "plans",
    "subscriptions",
    "priceBook",
    "invoices",
    "invoiceLines",
    "priceAdjustments",
    "payments",
    "partnerPayouts",
    "notifications",
    "whatsappInbound",
    "auditLog",
    "ratings",
  ] as const;

  it.each(expectedTables)("exports table `%s`", (name) => {
    expect(schema[name]).toBeDefined();
  });

  it("every exported table has a primary key column named `id`", () => {
    for (const name of expectedTables) {
      const table = schema[name] as { id?: unknown };
      expect(table.id, `${name}.id should exist`).toBeDefined();
    }
  });

  const expectedEnums = [
    "taskStatusEnum",
    "taskKindEnum",
    "accessModeEnum",
    "linenModeEnum",
    "unitTypeEnum",
    "partnerTypeEnum",
    "appRoleEnum",
    "photoPhaseEnum",
    "bookingStatusEnum",
    "bookingSourceEnum",
    "offerModeEnum",
    "ledgerReasonEnum",
    "notificationChannelEnum",
    "invoiceStatusEnum",
    "paymentStatusEnum",
  ] as const;

  it.each(expectedEnums)("exports the canonical enum `%s`", (name) => {
    expect(schema[name]).toBeDefined();
  });

  it("taskStatusEnum carries every status from the spec's lifecycle diagram", () => {
    expect([...schema.taskStatusEnum.enumValues]).toEqual([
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
  });
});
