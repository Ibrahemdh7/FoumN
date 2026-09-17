import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { getMessages } from "@foumn/i18n";
import { routing } from "./routing";

/**
 * Per-request next-intl config: resolves the active locale (falling back to
 * `routing.defaultLocale` for an unrecognised/missing one) and loads its
 * message catalog from `@foumn/i18n` — the single source of truth for every
 * user-facing string across `apps/web` and `apps/landing` (CONTRACT.md:
 * "packages/i18n/ @foumn/i18n — ar / en / ur message catalogs").
 *
 * `@foumn/i18n`'s expected surface (documented here since the package did
 * not exist yet when this file was written — see this task's return value
 * for the full key list apps/web depends on):
 *   export function getMessages(locale: "ar" | "en" | "ur"): Promise<AbstractIntlMessages>;
 */
export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;

  return {
    locale,
    messages: await getMessages(locale),
  };
});
