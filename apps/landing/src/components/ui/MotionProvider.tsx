"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

/**
 * Root Motion configuration for the landing page.
 *
 * `reducedMotion="user"` makes every Motion animation honour the visitor's
 * `prefers-reduced-motion` setting (transform/layout animations are skipped,
 * opacity still fades). tokens.css already neutralises CSS animations for the
 * same preference; this covers the JS-driven half, which CSS cannot reach.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
