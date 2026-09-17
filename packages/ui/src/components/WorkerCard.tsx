import type { HTMLAttributes } from "react";
import { ShieldCheck, UserRound } from "lucide-react";
import { cn } from "../lib/cn";

export interface WorkerCardProps extends HTMLAttributes<HTMLDivElement> {
  name: string;
  /** Cleaning partner company name, e.g. "شركة نقاء". */
  partnerName: string;
  photoUrl?: string | null;
  /**
   * Partner-verified badge. This is the "trust-before-the-door" signal
   * (spec: "الثقة قبل الباب": the host sees the worker's card — name,
   * photo, partner, "موثّق من الشريك" — before their unit's door code is
   * ever revealed to anyone).
   */
  verified?: boolean;
}

/** WorkerCard — trust-before-the-door: who is about to enter the unit. */
export function WorkerCard({
  name,
  partnerName,
  photoUrl,
  verified = false,
  className,
  ...props
}: WorkerCardProps) {
  return (
    <div
      className={cn("flex items-center gap-3 rounded-lg border border-line bg-surface p-3", className)}
      {...props}
    >
      <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-2 text-muted">
        {photoUrl ? (
          // Plain <img>, not next/image: @foumn/ui is framework-agnostic
          // and has no Next.js dependency.
          <img src={photoUrl} alt="" className="size-full object-cover" />
        ) : (
          <UserRound aria-hidden="true" className="size-6" />
        )}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium text-ink">{name}</span>
        <span className="truncate text-xs text-muted">{partnerName}</span>
        {verified ? (
          <span className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-accent-text">
            <ShieldCheck aria-hidden="true" className="size-3.5" />
            موثّق من الشريك
          </span>
        ) : null}
      </span>
    </div>
  );
}
