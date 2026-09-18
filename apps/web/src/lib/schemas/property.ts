import { z } from "zod";

/**
 * Zod mirror of `properties`' editable columns (packages/db/src/schema/property.ts).
 * Lives outside src/lib/actions/property-actions.ts (a "use server" file)
 * because Next.js Server Action modules may only export async functions —
 * a `z.object(...)` value export there fails the build. Both the server
 * action and its client form (src/components/host/PropertySettingsForm.tsx)
 * import this shared schema so client/server validation never drift.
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
