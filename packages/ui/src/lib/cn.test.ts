import { describe, expect, it } from "vitest";
import { cn } from "./cn";

describe("cn()", () => {
  it("joins plain class strings", () => {
    expect(cn("a", "b", "c")).toBe("a b c");
  });

  it("drops falsy values", () => {
    expect(cn("a", false, undefined, null, "", "b")).toBe("a b");
  });

  it("supports conditional object syntax", () => {
    expect(cn("base", { active: true, hidden: false })).toBe("base active");
  });

  it("resolves conflicting Tailwind utilities, last one wins", () => {
    expect(cn("p-2", "p-4")).toBe("p-4");
    expect(cn("text-ink", "text-muted")).toBe("text-muted");
  });

  it("keeps non-conflicting utilities from multiple sources", () => {
    expect(cn("flex items-center", "gap-2")).toBe("flex items-center gap-2");
  });
});
