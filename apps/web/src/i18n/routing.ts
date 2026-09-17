import { defineRouting } from "next-intl/routing";

/**
 * FoumN locales, per CONTRACT.md: Arabic-first (`ar` default), English and
 * Urdu are the worker app's additional languages (spec §08:
 * "عربي وإنجليزي وأردو للعامل"; host/partner stay Arabic-only for the MVP
 * but the routing layer supports all three everywhere so nothing has to be
 * re-plumbed when that expands).
 *
 * `localePrefix: "as-needed"` — the default locale (`ar`) is served with no
 * `/ar` prefix (`/`, `/w`, `/partner`, ...), while `en`/`ur` get a prefix
 * (`/en/w`, `/ur/w`). This matches FOUMN-SPEC.txt's "الإنجليزية لواجهتي
 * المضيف والشريك (البنية جاهزة)" — the structure is ready without forcing a
 * prefixed URL on the Arabic-only majority of hosts/partners today.
 */
export const routing = defineRouting({
  locales: ["ar", "en", "ur"],
  defaultLocale: "ar",
  localePrefix: "as-needed",
});

export type AppLocale = (typeof routing.locales)[number];

/** Text direction for a given locale — `ur` is RTL too (Urdu script), not just `ar`. */
export function directionForLocale(locale: string): "rtl" | "ltr" {
  return locale === "ar" || locale === "ur" ? "rtl" : "ltr";
}
