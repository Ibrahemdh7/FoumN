import { z } from "zod";

/**
 * Spec U6: "الاعتراض بسبب وصورة اختيارية، مفتوح حتى 24 ساعة بعد القدوم
 * التالي، بعدها اعتماد تلقائي". Lives outside src/lib/actions/dispute-actions.ts
 * (a "use server" file, which may only export async functions) so
 * src/components/host/DisputeAction.tsx can share the same validation.
 */
export const openDisputeSchema = z.object({
  taskId: z.string().min(1),
  reason: z.string().min(3).max(500),
  photoUrl: z.string().min(1).optional(),
});

export type OpenDisputeInput = z.infer<typeof openDisputeSchema>;
