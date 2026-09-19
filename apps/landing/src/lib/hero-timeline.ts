import { STATUS_BADGE_MAP, type StatusBadgeEntry, type TaskStatus } from "@foumn/ui";
import { hero } from "@/content";
import type { IconName } from "@/content/icons";

/**
 * The hero's "لوحة اليوم" mockup walks one task through the real state
 * machine so the marketing page shows the product's actual vocabulary
 * (CONTRACT.md happy path, up to `completed`). Labels and tones are read
 * from `@foumn/ui`'s STATUS_BADGE_MAP — the single source the product
 * renders — so this can never drift from what a host sees after signup.
 *
 * Pure data + one pure function; the client component only owns the clock.
 */
export type HeroStatus = Extract<
  TaskStatus,
  "scheduled" | "offered" | "accepted" | "en_route" | "in_progress" | "completed"
>;

export interface HeroStep {
  status: HeroStatus;
  /** Arabic label, identical to StatusBadge's. */
  label: string;
  tone: StatusBadgeEntry["tone"];
  /** Phosphor icon for the stepper chip under the mockup. */
  icon: IconName;
  /** The worker card ("trust before the door") appears once a partner accepts. */
  showWorker: boolean;
  checklistDone: number;
  checklistTotal: number;
  /** The WhatsApp "اكتملت" notification fires only at completion. */
  notify: boolean;
}

const CHECKLIST_TOTAL = 4;

const ORDER: readonly HeroStatus[] = [
  "scheduled",
  "offered",
  "accepted",
  "en_route",
  "in_progress",
  "completed",
];

function iconFor(status: HeroStatus): IconName {
  return hero.mockup.steps.find((step) => step.status === status)?.icon ?? "Clock";
}

export const HERO_SEQUENCE: readonly HeroStep[] = ORDER.map((status, index) => {
  const entry = STATUS_BADGE_MAP[status];
  const showWorker = index >= ORDER.indexOf("accepted");
  const checklistDone =
    status === "completed" ? CHECKLIST_TOTAL : status === "in_progress" ? 2 : 0;
  return {
    status,
    label: entry.label,
    tone: entry.tone,
    icon: iconFor(status),
    showWorker,
    checklistDone,
    checklistTotal: CHECKLIST_TOTAL,
    notify: status === "completed",
  };
});

/** Dwell time per step. */
export const HERO_STEP_MS = 1600;
/** Extra dwell on the final (`completed`) step so the notification can be read. */
export const HERO_HOLD_MS = 3600;

/**
 * Index of the step to show at `elapsedMs` since the loop started. Steps
 * advance every `stepMs`; the last step holds for `holdMs` before the loop
 * restarts. Always returns a valid index into HERO_SEQUENCE.
 */
export function heroStepAt(
  elapsedMs: number,
  stepMs: number = HERO_STEP_MS,
  holdMs: number = HERO_HOLD_MS,
): number {
  const last = HERO_SEQUENCE.length - 1;
  const cycle = stepMs * last + holdMs;
  const t = ((elapsedMs % cycle) + cycle) % cycle;
  return Math.min(last, Math.floor(t / stepMs));
}
