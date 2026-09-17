import { describe, expect, it } from "vitest";
import { addVat, formatSar, halalasToSar, sarToHalalas, splitVatInclusive, VAT_RATE } from "./vat";

describe("VAT_RATE", () => {
  it("is 15%", () => {
    expect(VAT_RATE).toBe(0.15);
  });
});

describe("sarToHalalas / halalasToSar", () => {
  it("round-trips exactly for whole-riyal amounts", () => {
    expect(sarToHalalas(349)).toBe(34_900);
    expect(halalasToSar(34_900)).toBe(349);
  });

  it("rounds fractional halalas", () => {
    expect(sarToHalalas(10.005)).toBe(1001); // 1000.5 rounds up
  });
});

describe("splitVatInclusive", () => {
  it("splits an amount that divides evenly", () => {
    // 11500 halalas = 115 SAR gross; net*1.15=115 exactly when net=100.
    expect(splitVatInclusive(11_500)).toEqual({ net: 10_000, vat: 1_500 });
  });

  it("never loses or invents a halala to rounding, across many gross amounts", () => {
    // Includes the actual price-book values plus every halala 1..3000, the
    // widest net of rounding-edge cases.
    const amounts = [1, 2, 3, 7, 15, 23, 39, 49, 62, 75, 99, 129, 169, 349_00, 449_00, 569_00];
    for (let h = 1; h <= 3000; h += 1) amounts.push(h);

    for (const gross of amounts) {
      const { net, vat } = splitVatInclusive(gross);
      expect(net + vat).toBe(gross);
      expect(net).toBeGreaterThanOrEqual(0);
      expect(vat).toBeGreaterThanOrEqual(0);
    }
  });

  it("rejects a non-integer halalas amount", () => {
    expect(() => splitVatInclusive(100.5)).toThrow();
  });

  it("handles zero", () => {
    expect(splitVatInclusive(0)).toEqual({ net: 0, vat: 0 });
  });
});

describe("addVat", () => {
  it("is the approximate inverse of splitVatInclusive's net", () => {
    expect(addVat(10_000)).toBe(11_500);
  });
});

describe("formatSar", () => {
  it("produces a non-empty, locale-formatted string containing the numeric amount", () => {
    const formatted = formatSar(34_900, "en-SA");
    expect(formatted.length).toBeGreaterThan(0);
    expect(formatted).toContain("349");
  });

  it("defaults to the ar-SA locale without throwing", () => {
    expect(() => formatSar(1_500)).not.toThrow();
  });
});
