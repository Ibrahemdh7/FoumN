import type { Locale } from "./locales";

/** FoumN's only operating timezone (CONTRACT.md: "Timezone for all business-window math: Asia/Riyadh"). */
export const RIYADH_TZ = "Asia/Riyadh";

/** VAT-inclusive amounts are stored as integer halalas (CONTRACT.md). 100 halalas = 1 SAR. */
const HALALAS_PER_SAR = 100;

/**
 * BCP-47 tag per locale. Not just the two-letter code: `ar-SA` pins
 * Gregorian-calendar, Saudi-convention formatting (not `ar-EG`'s
 * differences), and `en`/`ur` are pinned to neutral regions since FoumN
 * has no separate en/ur market yet — only the worker app surface uses them.
 */
const LOCALE_TAG: Record<Locale, string> = {
  ar: "ar-SA",
  en: "en-US",
  ur: "ur",
};

/**
 * Appends a `-u-nu-*` Unicode extension to force a numbering system,
 * overriding the locale's own default (Arabic locales default to
 * Arabic-Indic digits otherwise, which is exactly what `formatSar`'s
 * `toArabicNumerals` flag controls).
 */
function tagWithNumbering(locale: Locale, arabicNumerals: boolean): string {
  return `${LOCALE_TAG[locale]}-u-nu-${arabicNumerals ? "arab" : "latn"}`;
}

/**
 * Formats an integer halalas amount as a SAR currency string.
 *
 * `toArabicNumerals` defaults to `false` — FoumN keeps **Latin digits**
 * for money and dates everywhere by default, even in the Arabic UI. This
 * is a deliberate legibility choice, not an oversight: mixed Arabic
 * text with Arabic-Indic digits inside dense tables (invoices, payout
 * statements, the SLA board) is materially harder to scan than Arabic
 * text with Latin digits — and Latin digits are what Saudi Arabic
 * financial/government UI conventionally uses (compare any Saudi bank
 * app or ZATCA invoice). The toggle exists for surfaces that want the
 * fully-native reading (e.g. a printed guest-facing note), not for
 * internal ops/host/partner screens.
 */
export function formatSar(
  halalas: number,
  locale: Locale,
  options?: { toArabicNumerals?: boolean },
): string {
  const amount = halalas / HALALAS_PER_SAR;
  const tag = tagWithNumbering(locale, options?.toArabicNumerals ?? false);
  return new Intl.NumberFormat(tag, {
    style: "currency",
    currency: "SAR",
    currencyDisplay: "symbol",
  }).format(amount);
}

/**
 * Formats a date/time in `Asia/Riyadh`, regardless of the server's or
 * the visitor's own timezone — every business-window timestamp in
 * FoumN is a moment ops/hosts/partners reason about in Saudi local time.
 */
export function formatDateTime(
  value: Date | number | string,
  locale: Locale,
  options?: Intl.DateTimeFormatOptions & { toArabicNumerals?: boolean },
): string {
  const { toArabicNumerals, ...intlOptions } = options ?? {};
  const date = value instanceof Date ? value : new Date(value);
  const tag = tagWithNumbering(locale, toArabicNumerals ?? false);
  // `dateStyle`/`timeStyle` cannot be combined with component options
  // (hour, minute, day, month, year, ...) per the Intl spec, so the
  // "medium date + short time" default only applies when the caller
  // specified nothing at all — any explicit option (component or style)
  // is trusted as-is and never mixed with a default we invent here.
  const hasAnyOption = Object.keys(intlOptions).length > 0;
  const defaults: Intl.DateTimeFormatOptions = hasAnyOption
    ? {}
    : { dateStyle: "medium", timeStyle: "short" };
  return new Intl.DateTimeFormat(tag, {
    timeZone: RIYADH_TZ,
    ...defaults,
    ...intlOptions,
  }).format(date);
}

/**
 * Formats a turnover task's time window ("12:00 – 4:00 م" style), both
 * ends in `Asia/Riyadh`, HH:MM only (no date — the window is always
 * same-day in the MVP; multi-day windows are a M2+ concern per spec §07).
 */
export function formatTimeWindow(start: Date | number | string, end: Date | number | string, locale: Locale): string {
  const timeOnly: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit" };
  const startLabel = formatDateTime(start, locale, timeOnly);
  const endLabel = formatDateTime(end, locale, timeOnly);
  // U+2013 EN DASH, spaced — matches the dash used throughout dev-data.ts's
  // windowLabel fixtures (e.g. "12:00 – 4:00 م"), kept consistent here so a
  // real implementation can replace the fixtures with this formatter as-is.
  return `${startLabel} – ${endLabel}`;
}
