import { describe, expect, it } from "vitest";
import { STATUS_BADGE_MAP } from "@foumn/ui";
import { HERO_SEQUENCE, HERO_STEP_MS, HERO_HOLD_MS, heroStepAt } from "./hero-timeline";

/**
 * The hero's "لوحة اليوم" mockup animates a task through the real state
 * machine. These tests pin it to the canonical happy path from CONTRACT.md
 * (`scheduled → offered → accepted → en_route → in_progress → completed`)
 * and to the shared StatusBadge labels/tones so the marketing page can never
 * drift from what the product actually shows.
 */
describe("HERO_SEQUENCE", () => {
  it("follows the canonical happy path, in order, up to completed", () => {
    expect(HERO_SEQUENCE.map((step) => step.status)).toEqual([
      "scheduled",
      "offered",
      "accepted",
      "en_route",
      "in_progress",
      "completed",
    ]);
  });

  it("uses the exact Arabic label and tone StatusBadge uses for each status", () => {
    for (const step of HERO_SEQUENCE) {
      const entry = STATUS_BADGE_MAP[step.status];
      expect(step.label, step.status).toBe(entry.label);
      expect(step.tone, step.status).toBe(entry.tone);
    }
  });

  it("reveals the worker card from `accepted` onward and never hides it again", () => {
    const firstShown = HERO_SEQUENCE.findIndex((step) => step.showWorker);
    expect(HERO_SEQUENCE[firstShown]?.status).toBe("accepted");
    expect(HERO_SEQUENCE.slice(firstShown).every((step) => step.showWorker)).toBe(true);
  });

  it("fills the checklist monotonically and completes it exactly at `completed`", () => {
    const done = HERO_SEQUENCE.map((step) => step.checklistDone);
    for (let i = 1; i < done.length; i += 1) {
      expect(done[i]).toBeGreaterThanOrEqual(done[i - 1]!);
    }
    const last = HERO_SEQUENCE.at(-1)!;
    expect(last.status).toBe("completed");
    expect(last.checklistDone).toBe(last.checklistTotal);
    expect(HERO_SEQUENCE.at(-2)!.checklistDone).toBeLessThan(last.checklistTotal);
  });

  it("sends the WhatsApp completion notification only at `completed`", () => {
    const notifying = HERO_SEQUENCE.filter((step) => step.notify).map((step) => step.status);
    expect(notifying).toEqual(["completed"]);
  });
});

describe("heroStepAt", () => {
  const n = HERO_SEQUENCE.length;

  it("starts at the first step", () => {
    expect(heroStepAt(0)).toBe(0);
    expect(heroStepAt(HERO_STEP_MS - 1)).toBe(0);
  });

  it("advances one step per HERO_STEP_MS", () => {
    expect(heroStepAt(HERO_STEP_MS)).toBe(1);
    expect(heroStepAt(HERO_STEP_MS * (n - 1))).toBe(n - 1);
  });

  it("holds on the last step for HERO_HOLD_MS before looping", () => {
    const lastStart = HERO_STEP_MS * (n - 1);
    expect(heroStepAt(lastStart + HERO_STEP_MS)).toBe(n - 1);
    expect(heroStepAt(lastStart + HERO_HOLD_MS - 1)).toBe(n - 1);
    expect(heroStepAt(lastStart + HERO_HOLD_MS)).toBe(0);
  });

  it("never returns an out-of-range index", () => {
    for (let t = 0; t < HERO_STEP_MS * 40; t += 137) {
      const index = heroStepAt(t);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(n);
    }
  });
});
