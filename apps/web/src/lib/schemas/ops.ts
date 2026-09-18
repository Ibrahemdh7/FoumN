import { z } from "zod";

/**
 * Ops's dispute-resolution and block-confirmation inputs. Lives outside
 * src/lib/actions/ops-actions.ts (a "use server" file, which may only
 * export async functions) so src/components/ops/DisputeDecision.tsx and
 * BlockDecision.tsx can share the same validation as the server action.
 */
export const disputeDecisionSchema = z.object({
  disputeId: z.string().min(1),
  decision: z.enum(["approve", "partial_credit", "reclean"]),
  reason: z.string().min(3).max(500),
  creditAmountHalalas: z.coerce.number().int().min(0).optional(),
});
export type DisputeDecisionInput = z.infer<typeof disputeDecisionSchema>;

export const blockDecisionSchema = z.object({
  blockId: z.string().min(1),
  decision: z.enum(["confirm", "dismiss"]),
});
export type BlockDecisionInput = z.infer<typeof blockDecisionSchema>;
