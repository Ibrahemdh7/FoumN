import type { HTMLAttributes } from "react";
import { cn } from "../lib/cn";

export type SkeletonProps = HTMLAttributes<HTMLDivElement>;

/**
 * Skeleton — loading placeholder. Pulses via `animate-pulse`, disabled
 * under `prefers-reduced-motion` (spec: motion is state-transitions-only
 * and must respect `prefers-reduced-motion`).
 */
export function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-md bg-surface-2 motion-reduce:animate-none", className)}
      {...props}
    />
  );
}
