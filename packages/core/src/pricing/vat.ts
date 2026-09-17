/**
 * VAT (KSA, 15%) helpers. All money is integer halalas (1 SAR = 100
 * halalas) — never floats, never SAR with decimals — and every price is
 * stored VAT-inclusive, per CONTRACT.md: "prices stored VAT-inclusive in
 * halalas (integer)".
 */

export const VAT_RATE = 0.15;

export function sarToHalalas(sar: number): number {
  return Math.round(sar * 100);
}

export function halalasToSar(halalas: number): number {
  return halalas / 100;
}

export interface VatSplit {
  /** VAT-exclusive amount, in halalas. */
  net: number;
  /** VAT amount, in halalas. */
  vat: number;
}

/**
 * Split a VAT-inclusive gross amount (halalas) into net + VAT.
 * `net = round(gross / 1.15)`, `vat = gross - net` — computing `vat` as
 * the remainder (not independently rounded) guarantees `net + vat ===
 * gross` exactly, so no halala is ever lost or invented to rounding.
 */
export function splitVatInclusive(grossHalalas: number): VatSplit {
  if (!Number.isInteger(grossHalalas)) {
    throw new Error(`grossHalalas must be an integer number of halalas, got ${grossHalalas}`);
  }
  const net = Math.round(grossHalalas / (1 + VAT_RATE));
  const vat = grossHalalas - net;
  return { net, vat };
}

/** Reverse of {@link splitVatInclusive}: build the VAT-inclusive gross from a net amount. */
export function addVat(netHalalas: number): number {
  return Math.round(netHalalas * (1 + VAT_RATE));
}

/** Format halalas as a localized SAR currency string, e.g. `formatSar(34_900)` -> "‎349.00 ر.س.‏" (locale-dependent). */
export function formatSar(halalas: number, locale = "ar-SA"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "SAR",
    currencyDisplay: "symbol",
  }).format(halalasToSar(halalas));
}
