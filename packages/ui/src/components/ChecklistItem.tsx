"use client";

import { Camera, Check } from "lucide-react";
import { cn } from "../lib/cn";

export interface ChecklistItemProps {
  id: string;
  label: string;
  checked: boolean;
  /** Item requires a photo before it can be marked done (camera badge). */
  requiresPhoto?: boolean;
  onToggle: (id: string, checked: boolean) => void;
  className?: string;
}

/**
 * ChecklistItem — the worker app's core interaction unit: one tap to
 * toggle, >= 48px touch target (spec: "أهداف لمس كبيرة: 48px حداً أدنى
 * في تطبيق العامل"), and a camera-required marker for items whose
 * completion needs photo evidence. A native `<button>` so it is
 * keyboard-reachable (Enter/Space) with no extra key handling.
 */
export function ChecklistItem({
  id,
  label,
  checked,
  requiresPhoto = false,
  onToggle,
  className,
}: ChecklistItemProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onToggle(id, !checked)}
      className={cn(
        "flex min-h-touch w-full items-center gap-3 rounded-md border border-line bg-surface px-3 py-2 text-start",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
        checked && "border-status-done bg-status-done-soft",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-full border-2",
          checked ? "border-status-done bg-status-done text-accent-ink" : "border-line-strong",
        )}
      >
        {checked ? <Check className="size-4" /> : null}
      </span>
      <span className={cn("flex-1 text-sm text-ink", checked && "text-status-done-text")}>
        {label}
      </span>
      {requiresPhoto ? (
        <Camera aria-label="يتطلب صورة" className="size-4 shrink-0 text-muted" />
      ) : null}
    </button>
  );
}
