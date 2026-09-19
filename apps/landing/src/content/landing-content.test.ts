import { describe, expect, it } from "vitest";
import * as content from "./ar";
import { ICONS, type IconName } from "./icons";

type Entry = [path: string, value: string];

/** Collect every string leaf in the content module (functions are skipped —
 * `footer.rights` is a template function, not copy). */
function collectStrings(value: unknown, path: string, out: Entry[]): Entry[] {
  if (typeof value === "string") {
    out.push([path, value]);
  } else if (Array.isArray(value)) {
    value.forEach((item, index) => collectStrings(item, `${path}[${index}]`, out));
  } else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      collectStrings(child, path ? `${path}.${key}` : key, out);
    }
  }
  return out;
}

/** Collect every `{ icon: "..." }` reference so we can assert each one
 * resolves to a registered Phosphor icon (a typo here would otherwise only
 * surface as a blank tile at runtime). */
function collectIconRefs(value: unknown, path: string, out: Entry[]): Entry[] {
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectIconRefs(item, `${path}[${index}]`, out));
  } else if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (typeof record.icon === "string") out.push([`${path}.icon`, record.icon]);
    for (const [key, child] of Object.entries(record)) {
      if (key === "icon") continue;
      collectIconRefs(child, path ? `${path}.${key}` : key, out);
    }
  }
  return out;
}

describe("landing content (ar)", () => {
  const strings = collectStrings(content, "", []);
  const iconRefs = collectIconRefs(content, "", []);

  it("has copy to check", () => {
    expect(strings.length).toBeGreaterThan(100);
  });

  it("uses Western digits only — no Arabic-Indic or Persian numerals in any string", () => {
    // foumn-arabic-ui: Saudi convention is Western 0-9 even inside Arabic text.
    const offenders = strings.filter(([, text]) => /[٠-٩۰-۹]/u.test(text));
    expect(offenders).toEqual([]);
  });

  it("references at least one icon per content section that renders a tile", () => {
    expect(iconRefs.length).toBeGreaterThanOrEqual(30);
  });

  it("every icon reference resolves to a registered Phosphor icon", () => {
    for (const [path, name] of iconRefs) {
      expect(ICONS[name as IconName], `${path} → "${name}" is not in ICONS`).toBeDefined();
    }
  });

  it("every hero timeline step carries its own icon", () => {
    expect(content.hero.mockup.steps.every((step) => step.icon in ICONS)).toBe(true);
  });

  it("prices always show the riyal unit and VAT-inclusive wording", () => {
    for (const plan of content.pricing.plans) {
      expect(plan.unit).toContain("ر.س");
      expect(plan.extra).toContain("ر.س");
    }
    expect(content.pricing.kit.basic.price).toContain("ر.س");
    expect(content.pricing.kit.extended.price).toContain("ر.س");
    expect(content.evidence.invoiceAmount).toContain("ر.س");
    expect(content.pricing.footnote).toContain("15%");
  });

  it("keeps the trust strip free of an in-Kingdom data-residency promise (README note)", () => {
    // CONTRACT.md's stack change superseded the "بيانات داخل السعودية" claim;
    // the copy must reference PDPL compliance instead until Week 0 decides.
    const joined = content.hero.trustStrip.map((item) => item.label).join(" ");
    expect(joined).not.toMatch(/داخل السعودية|داخل المملكة/);
    expect(joined).toContain("PDPL");
  });
});
