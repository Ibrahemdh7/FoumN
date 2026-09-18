"use server";

import { z } from "zod";
import { requireRole } from "@/lib/require-role";

/**
 * Zod mirror of `properties`' editable columns (packages/db/src/schema/property.ts).
 * Server-validated independently of the client form (never trust client
 * validation alone for a write path).
 */
export const propertySettingsSchema = z.object({
  propertyId: z.string().min(1),
  checkoutTime: z.string().regex(/^\d{2}:\d{2}$/),
  checkinTime: z.string().regex(/^\d{2}:\d{2}$/),
  unitType: z.enum(["studio", "1br", "2br", "3br"]),
  accessMode: z.enum(["reception", "lockbox", "smart_lock", "handover"]),
  linenMode: z.enum(["host_stock", "partner_laundry", "none"]),
  linenSetsOnSite: z.coerce.number().int().min(0).max(50),
  kitTier: z.enum(["none", "basic", "extended"]),
  primaryPartnerId: z.string().min(1),
  backupPartnerId: z.string().optional(),
});

export type PropertySettingsInput = z.infer<typeof propertySettingsSchema>;
export type UpdatePropertyResult = { ok: true } | { ok: false; error: string };

/**
 * Server Action backing (host)/properties/[id]'s settings form. Per spec
 * U2 ("تغيير الوقت يعيد حساب نوافذ المهام غير المبدوءة فقط؛ تغيير الشريك
 * الأساسي يسري على العروض المستقبلية"), a real implementation must only
 * recompute *not-yet-started* task windows on a time change, and must
 * apply a primary-partner change to *future* offers only — never rewrite
 * history. That recompute belongs in `@foumn/core`'s turnover window
 * logic + the Turnover Engine trigger (packages/db/sql/030_*), not here.
 *
 * TODO(M1): replace the validated no-op below with
 * `withRole("host_owner", active.userId, active.scopeId, tx => tx.update(properties)...)`
 * once `packages/db` migrations/seed exist, keeping this function's
 * signature and validation unchanged.
 */
export async function updatePropertySettings(
  input: PropertySettingsInput,
): Promise<UpdatePropertyResult> {
  const active = await requireRole("host_owner");
  const parsed = propertySettingsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "invalid" };
  }

  void active; // scopes the write once persistence lands (TODO(M1) below)

  // TODO(M1): persist `parsed.data` — see doc comment above.
  return { ok: true };
}
