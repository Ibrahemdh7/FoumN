/**
 * FoumN price book — numbers transcribed from FOUMN-SPEC.txt "نموذج
 * الإيراد: باقات شهرية لا رسوماً لكل دوران" (v0.3), the revenue model
 * table.
 *
 * TODO(W0): every amount here is a pre-launch estimate — the spec itself
 * says "الأرقام تُثبَّت بعد مقابلة 10 مضيفين عن ما يدفعونه اليوم ومقابلة
 * الشركاء عن كلفتهم" (numbers get finalized after interviewing 10 hosts
 * about what they pay today, and partners about their costs). Update
 * ONLY this file when W0 interviews land new numbers — nothing else in
 * `@foumn/core` should hardcode a price.
 *
 * All amounts are VAT-inclusive halalas (integer). The monthly package
 * table only lists three size tiers ("استوديو / غرفة", "غرفتين", "ثلاث
 * غرف") against the 4-member `UnitType` union — "غرفة" (a single room)
 * is read here as covering both `studio` and `1br`; TODO(W0): confirm
 * this mapping explicitly, the spec doesn't disambiguate studio vs. a
 * one-bedroom unit.
 */
import type { UnitType } from "../types";

/** Partner's share of the VAT-exclusive (net) amount on every priced line item. FoumN keeps the rest as margin. */
export const PARTNER_SHARE_RATE = 0.85;

/** Monthly package price, VAT-inclusive halalas — covers up to 10 turnovers/month. */
export const MONTHLY_PACKAGE_GROSS_HALALAS: Record<UnitType, number> = {
  studio: 34_900,
  "1br": 34_900,
  "2br": 44_900,
  "3br": 56_900,
};

/** Included turnovers per month under the package, before overage pricing kicks in. */
export const MONTHLY_PACKAGE_INCLUDED_TURNOVERS = 10;

/** Price for a turnover beyond the package's included count, VAT-inclusive halalas. */
export const OVERAGE_TURNOVER_GROSS_HALALAS: Record<UnitType, number> = {
  studio: 3_900,
  "1br": 3_900,
  "2br": 4_900,
  "3br": 6_200,
};

/** Pay-as-you-go turnover price (no monthly package), VAT-inclusive halalas. */
export const PAYG_TURNOVER_GROSS_HALALAS: Record<UnitType, number> = {
  studio: 4_900,
  "1br": 4_900,
  "2br": 5_900,
  "3br": 7_500,
};

/** Deep clean price (≥7-night stay, group stays, or on request), VAT-inclusive halalas. */
export const DEEP_CLEAN_GROSS_HALALAS: Record<UnitType, number> = {
  studio: 9_900,
  "1br": 9_900,
  "2br": 12_900,
  "3br": 16_900,
};

export const KIT_GROSS_HALALAS = {
  basic: 1_500,
  extended: 2_300,
} as const;

export const LINEN_WASH_GROSS_HALALAS = 1_500;

/** Flat urgent surcharge (task created under 24h before its window), VAT-inclusive halalas. */
export const URGENT_SURCHARGE_GROSS_HALALAS = 1_500;

/** Season/holiday surcharge, as a fraction added to the turnover line's gross amount. */
export const SEASON_SURCHARGE_RATE = 0.2;

/**
 * Split a net (VAT-exclusive) amount between the partner and FoumN.
 * `foumnMargin = net - partnerShare` (remainder, not independently
 * rounded) so the two always sum back to `net` exactly — same
 * no-lost-halala invariant as `splitVatInclusive`.
 */
export function splitPartnerShare(netHalalas: number): { partnerShareHalalas: number; foumnMarginHalalas: number } {
  const partnerShareHalalas = Math.round(netHalalas * PARTNER_SHARE_RATE);
  return { partnerShareHalalas, foumnMarginHalalas: netHalalas - partnerShareHalalas };
}
