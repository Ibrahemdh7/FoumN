// جذع مؤقت — يملؤه وكيل i18n-package (ar / en / ur).
export const locales = ["ar", "en", "ur"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ar";
export function dirFor(locale: Locale): "rtl" | "ltr" {
  return locale === "en" ? "ltr" : "rtl";
}

/**
 * جذع مؤقت — يستبدله وكيل i18n-package بالكتالوجات الحقيقية (ar/en/ur).
 * apps/web يعتمد عليها في src/i18n/request.ts.
 */
export async function getMessages(locale: Locale): Promise<Record<string, unknown>> {
  const messages = await import(`../messages/${locale}.json`, { with: { type: "json" } });
  return (messages.default ?? {}) as Record<string, unknown>;
}
