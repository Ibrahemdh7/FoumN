/**
 * Task pricing — turns a task's attributes into VAT-inclusive line items
 * with the partner/FoumN split already computed, per the price book.
 *
 * Line item `key`s are stable English identifiers, not display text —
 * per CONTRACT.md rule 7 ("user-facing strings in Arabic via i18n
 * files"), `@foumn/core` never hardcodes UI copy; `apps/web` looks each
 * `key` up in `@foumn/i18n`.
 */
import { z } from "zod";
import type { KitTier, LinenMode, UnitType } from "../types";
import {
  DEEP_CLEAN_GROSS_HALALAS,
  KIT_GROSS_HALALAS,
  LINEN_WASH_GROSS_HALALAS,
  MONTHLY_PACKAGE_INCLUDED_TURNOVERS,
  OVERAGE_TURNOVER_GROSS_HALALAS,
  PAYG_TURNOVER_GROSS_HALALAS,
  SEASON_SURCHARGE_RATE,
  URGENT_SURCHARGE_GROSS_HALALAS,
  splitPartnerShare,
} from "./price-book";
import { splitVatInclusive } from "./vat";

export type QuoteLineItemKey =
  | "turnover"
  | "deep_clean"
  | "kit"
  | "linen_wash"
  | "urgent_surcharge"
  | "season_surcharge";

export interface QuoteLineItem {
  key: QuoteLineItemKey;
  grossHalalas: number;
  netHalalas: number;
  vatHalalas: number;
  partnerShareHalalas: number;
  foumnMarginHalalas: number;
}

export interface QuoteResult {
  lineItems: QuoteLineItem[];
  totalGrossHalalas: number;
  totalPartnerShareHalalas: number;
  totalFoumnMarginHalalas: number;
}

export interface QuoteTaskInput {
  unitType: UnitType;
  /** Is the host subscribed to a monthly package for this unit? */
  hasPlan: boolean;
  /** Turnovers left in the plan's monthly allowance before this one (ignored if `!hasPlan`). */
  includedRemaining: number;
  /** This is a `deep` clean, priced from the deep-clean table instead of turnover/overage/payg. */
  isDeepClean?: boolean;
  kit: KitTier;
  linenMode: LinenMode;
  /** Task created under 24h before its window — flat urgent surcharge. */
  isUrgent: boolean;
  /** Season/holiday period — proportional surcharge on the turnover line. */
  isSeason: boolean;
}

/**
 * Runtime validation for `quoteTask`'s input. This is a domain-boundary
 * function that pricing RPCs call with data coming off the wire — zod
 * catches a malformed/forged `unitType`, `kit`, etc. before it can ever
 * reach a price-table lookup (which would otherwise return `undefined`
 * and silently produce a `NaN`/`0` quote).
 */
export const quoteTaskInputSchema = z.object({
  unitType: z.enum(["studio", "1br", "2br", "3br"]),
  hasPlan: z.boolean(),
  includedRemaining: z.number().int(),
  isDeepClean: z.boolean().optional(),
  kit: z.enum(["none", "basic", "extended"]),
  linenMode: z.enum(["host_stock", "partner_laundry", "none"]),
  isUrgent: z.boolean(),
  isSeason: z.boolean(),
});

function buildLineItem(key: QuoteLineItemKey, grossHalalas: number): QuoteLineItem {
  const { net, vat } = splitVatInclusive(grossHalalas);
  const { partnerShareHalalas, foumnMarginHalalas } = splitPartnerShare(net);
  return { key, grossHalalas, netHalalas: net, vatHalalas: vat, partnerShareHalalas, foumnMarginHalalas };
}

/**
 * Price a task. The core cleaning charge is:
 *  - `deep_clean` table price, if `isDeepClean`;
 *  - otherwise `0` (covered by the plan) if `hasPlan && includedRemaining > 0`;
 *  - otherwise the `overage` price if `hasPlan` (allowance used up);
 *  - otherwise the `payg` (no plan) price.
 * `kit` and `linen_wash` (when `linenMode === "partner_laundry"`) are
 * added as their own line items. `urgent_surcharge` is a flat add-on;
 * `season_surcharge` is `SEASON_SURCHARGE_RATE` of the core cleaning
 * charge (so it is `0` — but still itemized — when that charge is
 * plan-covered). Every line item carries its own partner/FoumN split;
 * urgent and season surcharges are "distributed by the same ratio" per
 * spec, i.e. they go through the same `splitPartnerShare`.
 */
export function quoteTask(input: QuoteTaskInput): QuoteResult {
  quoteTaskInputSchema.parse(input);
  const lineItems: QuoteLineItem[] = [];

  let coreChargeGrossHalalas: number;
  if (input.isDeepClean) {
    coreChargeGrossHalalas = DEEP_CLEAN_GROSS_HALALAS[input.unitType];
    lineItems.push(buildLineItem("deep_clean", coreChargeGrossHalalas));
  } else {
    const isIncluded = input.hasPlan && input.includedRemaining > 0;
    coreChargeGrossHalalas = isIncluded
      ? 0
      : input.hasPlan
        ? OVERAGE_TURNOVER_GROSS_HALALAS[input.unitType]
        : PAYG_TURNOVER_GROSS_HALALAS[input.unitType];
    lineItems.push(buildLineItem("turnover", coreChargeGrossHalalas));
  }

  if (input.kit !== "none") {
    lineItems.push(buildLineItem("kit", KIT_GROSS_HALALAS[input.kit]));
  }
  if (input.linenMode === "partner_laundry") {
    lineItems.push(buildLineItem("linen_wash", LINEN_WASH_GROSS_HALALAS));
  }
  if (input.isUrgent) {
    lineItems.push(buildLineItem("urgent_surcharge", URGENT_SURCHARGE_GROSS_HALALAS));
  }
  if (input.isSeason) {
    const seasonGrossHalalas = Math.round(coreChargeGrossHalalas * SEASON_SURCHARGE_RATE);
    lineItems.push(buildLineItem("season_surcharge", seasonGrossHalalas));
  }

  const totalGrossHalalas = lineItems.reduce((sum, li) => sum + li.grossHalalas, 0);
  const totalPartnerShareHalalas = lineItems.reduce((sum, li) => sum + li.partnerShareHalalas, 0);
  const totalFoumnMarginHalalas = lineItems.reduce((sum, li) => sum + li.foumnMarginHalalas, 0);

  return { lineItems, totalGrossHalalas, totalPartnerShareHalalas, totalFoumnMarginHalalas };
}

/** `MONTHLY_PACKAGE_INCLUDED_TURNOVERS` re-exported for callers computing `includedRemaining`. */
export { MONTHLY_PACKAGE_INCLUDED_TURNOVERS };
