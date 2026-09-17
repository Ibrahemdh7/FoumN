import type { HTMLAttributes } from "react";
import { cn } from "../lib/cn";

export type CardProps = HTMLAttributes<HTMLDivElement>;

/** Surface container — the base every task/worker/summary card sits on. */
export function Card({ className, ...props }: CardProps) {
  return (
    <div
      className={cn("rounded-lg border border-line bg-surface text-ink shadow-sm", className)}
      {...props}
    />
  );
}

/** Card header row — title/status area, `gap-` not `space-x-` (RTL-safe). */
export function CardHeader({ className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 border-b border-line p-4",
        className,
      )}
      {...props}
    />
  );
}

/** Card body — main content area. */
export function CardBody({ className, ...props }: CardProps) {
  return <div className={cn("p-4", className)} {...props} />;
}
