import { describe, expect, it } from "vitest";
import { DEEP_CLEAN_MIN_NIGHTS, decideKind } from "./kind";

describe("decideKind", () => {
  it("defaults to turnover for a short stay with no override", () => {
    expect(decideKind({ nights: 1 })).toBe("turnover");
    expect(decideKind({ nights: DEEP_CLEAN_MIN_NIGHTS - 1 })).toBe("turnover");
  });

  it("auto-decides deep at exactly the minimum-nights threshold and beyond", () => {
    expect(decideKind({ nights: DEEP_CLEAN_MIN_NIGHTS })).toBe("deep");
    expect(decideKind({ nights: 30 })).toBe("deep");
  });

  it("an explicit manual/reclean request always wins, regardless of nights", () => {
    expect(decideKind({ nights: 1, requested: "manual" })).toBe("manual");
    expect(decideKind({ nights: 1, requested: "reclean" })).toBe("reclean");
    expect(decideKind({ nights: 30, requested: "manual" })).toBe("manual");
  });

  it("an explicit deep request wins even under the nights threshold (e.g. heavy soiling)", () => {
    expect(decideKind({ nights: 1, requested: "deep" })).toBe("deep");
  });

  it("an explicit turnover request does not override the deep-clean auto-rule (turnover isn't a valid override)", () => {
    expect(decideKind({ nights: DEEP_CLEAN_MIN_NIGHTS, requested: "turnover" })).toBe("deep");
  });
});
