/**
 * Turnover Engine — task kind decision.
 *
 * Spec: "تنظيف عميق (بعد إقامة ≥7 ليالٍ، مجموعات، أو بطلب)" and "الإقامة
 * ≥7 ليالٍ تولّد deep تلقائياً" — a stay of 7+ nights auto-generates a
 * `deep` task; hosts/ops can also explicitly request `deep`, `reclean`
 * (spec: "إعادة تنظيف على حساب الشريك" — a dispute-driven child task
 * billed to the partner) or `manual` (spec: "طلب تنظيف يدوي" — a host
 * request not tied to any checkout).
 */
import type { TaskKind } from "../types";

export const DEEP_CLEAN_MIN_NIGHTS = 7;

export interface DecideKindInput {
  /** Nights of the completed stay driving this turnover (0/irrelevant for a `manual` request). */
  nights: number;
  /**
   * An explicit override from a host or ops action. `"reclean"` and
   * `"manual"` always win (they're never auto-derived from `nights`);
   * an explicit `"deep"` request short-circuits the nights check too
   * (spec: deep also triggers "بطلب" — on request, e.g. heavy soiling).
   */
  requested?: TaskKind | null;
}

export function decideKind({ nights, requested }: DecideKindInput): TaskKind {
  if (requested === "manual" || requested === "reclean" || requested === "deep") {
    return requested;
  }
  return nights >= DEEP_CLEAN_MIN_NIGHTS ? "deep" : "turnover";
}
