import { z } from "zod";

/**
 * Shared validation for the waitlist form (src/components/WaitlistForm.tsx)
 * and its route handler (app/api/waitlist/route.ts) — one schema so client
 * and server never drift on what "valid" means.
 *
 * Saudi mobile numbers only for the pilot (Al Madinah launch, per
 * CONTRACT.md / FOUMN-SPEC.txt A1/A7): `+9665XXXXXXXX` or a local
 * `05XXXXXXXX` form, digits only after normalising.
 */
const saudiMobilePattern = /^(?:\+?966|0)5\d{8}$/;

export const waitlistRoles = ["host", "partner"] as const;
export type WaitlistRole = (typeof waitlistRoles)[number];

export const waitlistSchema = z.object({
  name: z.string().trim().min(2, "الاسم قصير جداً").max(100, "الاسم طويل جداً"),
  phone: z.string().trim().regex(saudiMobilePattern, "أدخل رقم جوال سعودي صحيح، مثل 05xxxxxxxx"),
  city: z.string().trim().min(2, "أدخل اسم المدينة").max(80, "اسم المدينة طويل جداً"),
  units: z.coerce
    .number({ error: "أدخل عدد الوحدات" })
    .int("عدد الوحدات يجب أن يكون رقماً صحيحاً")
    .min(1, "عدد الوحدات يجب أن يكون 1 على الأقل")
    .max(999, "للأعداد الكبيرة تواصل معنا مباشرة"),
  role: z.enum(waitlistRoles, { error: "اختر نوع الحساب" }),
});

export type WaitlistInput = z.infer<typeof waitlistSchema>;
