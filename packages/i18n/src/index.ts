export { locales, defaultLocale, dirFor, localeNames, isLocale, type Locale } from "./locales";
export { formatSar, formatDateTime, formatTimeWindow, RIYADH_TZ } from "./format";

import type { Locale } from "./locales";

/**
 * A message catalog as loaded from `messages/<locale>.json` — an
 * arbitrarily-nested tree of string leaves (next-intl's own `Messages`
 * shape). Kept as a structural type here rather than a literal type
 * generated from `ar.json`, so this package has no build step and no
 * codegen dependency; `apps/web`'s `src/i18n/request.ts` is where a
 * stricter, app-specific `Messages` augmentation (if any) belongs.
 */
export type MessageTree = { [key: string]: string | MessageTree };

/**
 * Loads one locale's full message catalog. Used by next-intl's
 * `getRequestConfig` (see `apps/web/src/i18n/request.ts`) and by
 * `messages.test.ts` in this package.
 *
 * The `with { type: "json" }` import attribute is required at runtime
 * by Node 22's ESM loader for a dynamic JSON import; bundlers (webpack/
 * Turbopack, used by Next.js) and Vite/Vitest both accept it too.
 */
export async function getMessages(locale: Locale): Promise<MessageTree> {
  const messages = await import(`../messages/${locale}.json`, { with: { type: "json" } });
  return (messages.default ?? {}) as MessageTree;
}
