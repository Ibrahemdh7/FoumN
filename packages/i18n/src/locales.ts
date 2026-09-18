/**
 * Locale constants for FoumN — the single source of truth for which
 * locales exist, which one is the default, and how each one flows.
 *
 * `ar` is the default and the only fully-native locale for the host and
 * partner UI in the MVP. The worker app is trilingual (spec §08: "عربي
 * وإنجليزي وأردو للعامل") — see `packages/i18n/messages/*.json`'s
 * "worker" namespace, which `messages.test.ts` enforces is complete in
 * all three locales.
 */
export const locales = ["ar", "en", "ur"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "ar";

/** Text direction per locale. Arabic and Urdu are both RTL scripts. */
export function dirFor(locale: Locale): "rtl" | "ltr" {
  return locale === "en" ? "ltr" : "rtl";
}

/** Each locale's own name, in its own script — for the language switcher. */
export const localeNames: Record<Locale, string> = {
  ar: "العربية",
  en: "English",
  ur: "اردو",
};

/** Type guard — narrows an arbitrary string (e.g. a URL segment) to `Locale`. */
export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}
