import { describe, expect, it } from "vitest";
import type { UnitType } from "../types";
import {
  DEEP_CLEAN_GROSS_HALALAS,
  KIT_GROSS_HALALAS,
  LINEN_WASH_GROSS_HALALAS,
  OVERAGE_TURNOVER_GROSS_HALALAS,
  PAYG_TURNOVER_GROSS_HALALAS,
  SEASON_SURCHARGE_RATE,
  URGENT_SURCHARGE_GROSS_HALALAS,
} from "./price-book";
import { quoteTask, type QuoteTaskInput } from "./quote";

const UNIT_TYPES: UnitType[] = ["studio", "1br", "2br", "3br"];

function baseInput(overrides: Partial<QuoteTaskInput> = {}): QuoteTaskInput {
  return {
    unitType: "studio",
    hasPlan: false,
    includedRemaining: 0,
    kit: "none",
    linenMode: "host_stock",
    isUrgent: false,
    isSeason: false,
    ...overrides,
  };
}

/** Every line item's net+vat sums to its gross, and partnerShare+margin sums to its net (no lost halala). */
function expectLossless(result: ReturnType<typeof quoteTask>) {
  for (const li of result.lineItems) {
    expect(li.netHalalas + li.vatHalalas).toBe(li.grossHalalas);
    expect(li.partnerShareHalalas + li.foumnMarginHalalas).toBe(li.netHalalas);
  }
  expect(result.lineItems.reduce((s, li) => s + li.grossHalalas, 0)).toBe(result.totalGrossHalalas);
  expect(result.lineItems.reduce((s, li) => s + li.partnerShareHalalas, 0)).toBe(result.totalPartnerShareHalalas);
  expect(result.lineItems.reduce((s, li) => s + li.foumnMarginHalalas, 0)).toBe(result.totalFoumnMarginHalalas);
}

describe("quoteTask — pay-as-you-go, every unit type", () => {
  it.each(UNIT_TYPES)("prices %s at the PAYG rate with a single turnover line", (unitType: UnitType) => {
    const result = quoteTask(baseInput({ unitType }));
    expect(result.lineItems).toHaveLength(1);
    const [line] = result.lineItems;
    expect(line?.key).toBe("turnover");
    expect(line?.grossHalalas).toBe(PAYG_TURNOVER_GROSS_HALALAS[unitType]);
    expect(result.totalGrossHalalas).toBe(PAYG_TURNOVER_GROSS_HALALAS[unitType]);
    expectLossless(result);
  });
});

describe("quoteTask — monthly package", () => {
  it("charges nothing for the turnover line when the package still has included turnovers left", () => {
    const result = quoteTask(baseInput({ unitType: "2br", hasPlan: true, includedRemaining: 3 }));
    expect(result.lineItems[0]).toMatchObject({ key: "turnover", grossHalalas: 0, netHalalas: 0, vatHalalas: 0, partnerShareHalalas: 0, foumnMarginHalalas: 0 });
    expect(result.totalGrossHalalas).toBe(0);
  });

  it.each(UNIT_TYPES)("charges the overage rate for %s once the included allowance is used up", (unitType: UnitType) => {
    const result = quoteTask(baseInput({ unitType, hasPlan: true, includedRemaining: 0 }));
    const [line] = result.lineItems;
    expect(line?.grossHalalas).toBe(OVERAGE_TURNOVER_GROSS_HALALAS[unitType]);
    expectLossless(result);
  });
});

describe("quoteTask — deep clean", () => {
  it.each(UNIT_TYPES)("prices %s from the deep-clean table under its own line item key", (unitType: UnitType) => {
    const result = quoteTask(baseInput({ unitType, isDeepClean: true }));
    expect(result.lineItems).toHaveLength(1);
    const [line] = result.lineItems;
    expect(line?.key).toBe("deep_clean");
    expect(line?.grossHalalas).toBe(DEEP_CLEAN_GROSS_HALALAS[unitType]);
  });

  it("prices deep clean even when a plan with remaining allowance exists (deep is never plan-included)", () => {
    const result = quoteTask(baseInput({ unitType: "studio", hasPlan: true, includedRemaining: 5, isDeepClean: true }));
    expect(result.lineItems[0]?.grossHalalas).toBe(DEEP_CLEAN_GROSS_HALALAS.studio);
  });
});

describe("quoteTask — add-ons", () => {
  it("adds a kit line item at the basic/extended price", () => {
    const basic = quoteTask(baseInput({ kit: "basic" }));
    const extended = quoteTask(baseInput({ kit: "extended" }));
    expect(basic.lineItems.find((li) => li.key === "kit")?.grossHalalas).toBe(KIT_GROSS_HALALAS.basic);
    expect(extended.lineItems.find((li) => li.key === "kit")?.grossHalalas).toBe(KIT_GROSS_HALALAS.extended);
  });

  it("adds no kit line item when kit is none", () => {
    const result = quoteTask(baseInput({ kit: "none" }));
    expect(result.lineItems.some((li) => li.key === "kit")).toBe(false);
  });

  it("adds a linen_wash line only when linenMode is partner_laundry", () => {
    const withWash = quoteTask(baseInput({ linenMode: "partner_laundry" }));
    const withoutWash = quoteTask(baseInput({ linenMode: "host_stock" }));
    const none = quoteTask(baseInput({ linenMode: "none" }));
    expect(withWash.lineItems.find((li) => li.key === "linen_wash")?.grossHalalas).toBe(LINEN_WASH_GROSS_HALALAS);
    expect(withoutWash.lineItems.some((li) => li.key === "linen_wash")).toBe(false);
    expect(none.lineItems.some((li) => li.key === "linen_wash")).toBe(false);
  });

  it("adds a flat urgent_surcharge regardless of the base charge", () => {
    const onPayg = quoteTask(baseInput({ isUrgent: true }));
    const onIncluded = quoteTask(baseInput({ hasPlan: true, includedRemaining: 5, isUrgent: true }));
    expect(onPayg.lineItems.find((li) => li.key === "urgent_surcharge")?.grossHalalas).toBe(URGENT_SURCHARGE_GROSS_HALALAS);
    expect(onIncluded.lineItems.find((li) => li.key === "urgent_surcharge")?.grossHalalas).toBe(URGENT_SURCHARGE_GROSS_HALALAS);
  });

  it("prices season_surcharge as 20% of the turnover charge", () => {
    const result = quoteTask(baseInput({ unitType: "studio", isSeason: true }));
    const expected = Math.round(PAYG_TURNOVER_GROSS_HALALAS.studio * SEASON_SURCHARGE_RATE);
    expect(result.lineItems.find((li) => li.key === "season_surcharge")?.grossHalalas).toBe(expected);
  });

  it("itemizes a zero-value season_surcharge when the base turnover was plan-included (still transparent)", () => {
    const result = quoteTask(baseInput({ hasPlan: true, includedRemaining: 5, isSeason: true }));
    const season = result.lineItems.find((li) => li.key === "season_surcharge");
    expect(season).toBeDefined();
    expect(season?.grossHalalas).toBe(0);
  });
});

describe("quoteTask — input validation", () => {
  it("throws on a malformed unitType instead of silently pricing undefined/NaN", () => {
    // @ts-expect-error deliberately invalid input, simulating untrusted wire data
    expect(() => quoteTask(baseInput({ unitType: "penthouse" }))).toThrow();
  });

  it("throws on a malformed kit tier", () => {
    // @ts-expect-error deliberately invalid input
    expect(() => quoteTask(baseInput({ kit: "deluxe" }))).toThrow();
  });
});

describe("quoteTask — combined line items", () => {
  it("sums overage + kit + linen_wash + urgent + season into the total, all lossless", () => {
    const result = quoteTask(
      baseInput({
        unitType: "2br",
        hasPlan: true,
        includedRemaining: 0,
        kit: "extended",
        linenMode: "partner_laundry",
        isUrgent: true,
        isSeason: true,
      }),
    );
    expect(result.lineItems.map((li) => li.key).sort()).toEqual(
      ["kit", "linen_wash", "season_surcharge", "turnover", "urgent_surcharge"].sort(),
    );
    const expectedTotal =
      OVERAGE_TURNOVER_GROSS_HALALAS["2br"] +
      KIT_GROSS_HALALAS.extended +
      LINEN_WASH_GROSS_HALALAS +
      URGENT_SURCHARGE_GROSS_HALALAS +
      Math.round(OVERAGE_TURNOVER_GROSS_HALALAS["2br"] * SEASON_SURCHARGE_RATE);
    expect(result.totalGrossHalalas).toBe(expectedTotal);
    expectLossless(result);
  });
});
