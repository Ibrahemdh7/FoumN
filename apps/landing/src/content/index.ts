/**
 * Locale entry point for landing-page copy.
 *
 * TODO(M2): the landing page is Arabic-only for the pilot (CONTRACT.md /
 * this app's task scope). To add English: create `en.ts` with the exact
 * same exported shape as `ar.ts`, then swap this re-export for a lookup by
 * `params.locale` (e.g. moving pages under `app/[locale]/`) — no section
 * component needs to change, since every component only imports typed
 * values from this module.
 */
export * from "./ar";
