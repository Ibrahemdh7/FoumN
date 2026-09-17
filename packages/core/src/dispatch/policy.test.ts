import { describe, expect, it } from "vitest";
import { BROADCAST_SLACK_THRESHOLD_MINUTES, offerDeadline, nextRecipient, shouldBroadcast } from "./policy";

describe("offerDeadline", () => {
  it("is a third of the slack when that is under 30 minutes", () => {
    expect(offerDeadline(60)).toBe(20);
    expect(offerDeadline(15)).toBe(5);
  });

  it("is capped at 30 minutes once a third of the slack exceeds it", () => {
    expect(offerDeadline(90)).toBe(30);
    expect(offerDeadline(1000)).toBe(30);
  });

  it("never goes negative for negative (already-missed) slack", () => {
    expect(offerDeadline(-30)).toBe(0);
  });
});

describe("shouldBroadcast", () => {
  it("is true once slack drops under the 24h threshold", () => {
    expect(shouldBroadcast(BROADCAST_SLACK_THRESHOLD_MINUTES - 1)).toBe(true);
    expect(shouldBroadcast(0)).toBe(true);
    expect(shouldBroadcast(-100)).toBe(true);
  });

  it("is false at or above the 24h threshold", () => {
    expect(shouldBroadcast(BROADCAST_SLACK_THRESHOLD_MINUTES)).toBe(false);
    expect(shouldBroadcast(BROADCAST_SLACK_THRESHOLD_MINUTES + 1)).toBe(false);
  });
});

describe("nextRecipient", () => {
  it("walks primary -> backup -> ops as each is exhausted", () => {
    expect(nextRecipient({ primaryDeclinedOrExpired: false, backupDeclinedOrExpired: false })).toBe("primary");
    expect(nextRecipient({ primaryDeclinedOrExpired: true, backupDeclinedOrExpired: false })).toBe("backup");
    expect(nextRecipient({ primaryDeclinedOrExpired: true, backupDeclinedOrExpired: true })).toBe("ops");
  });

  it("stays on primary even if backup is somehow already marked exhausted (primary offered first)", () => {
    expect(nextRecipient({ primaryDeclinedOrExpired: false, backupDeclinedOrExpired: true })).toBe("primary");
  });
});
