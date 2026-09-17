"use client";

import type { HTMLAttributes } from "react";
import { Camera, Plus } from "lucide-react";
import { cn } from "../lib/cn";

export interface PhotoSlot {
  id: string;
  /** Populated slot's photo URL; omitted/undefined = "needs photo". */
  url?: string;
  /** Slot caption, e.g. "الصالة" or "بعد". */
  label: string;
}

export interface PhotoGridProps extends Omit<HTMLAttributes<HTMLDivElement>, "onSelect"> {
  slots: PhotoSlot[];
  /** Called with a slot's id when its empty/add tile is activated. */
  onAddPhoto?: (slotId: string) => void;
}

/**
 * PhotoGrid — before/after evidence grid. Empty slots render a dashed
 * "بحاجة لصورة" tile so missing evidence is visible at a glance (spec:
 * "الدليل قبل الرأي" — the task report opens on before/after photos
 * before anything else).
 */
export function PhotoGrid({ slots, onAddPhoto, className, ...props }: PhotoGridProps) {
  return (
    <div
      className={cn("grid grid-cols-2 gap-2 sm:grid-cols-3", className)}
      role="list"
      {...props}
    >
      {slots.map((slot) => {
        const filled = Boolean(slot.url);
        return (
          <div key={slot.id} role="listitem" className="flex flex-col gap-1">
            {filled ? (
              <span className="block aspect-square overflow-hidden rounded-md border border-line bg-surface-2">
                {/* Plain <img>: @foumn/ui has no Next.js dependency. */}
                <img src={slot.url} alt={slot.label} className="size-full object-cover" />
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onAddPhoto?.(slot.id)}
                aria-label={`أضف صورة: ${slot.label}`}
                className={cn(
                  "flex aspect-square flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-line-strong bg-surface-2 text-muted",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
                )}
              >
                {onAddPhoto ? (
                  <Plus aria-hidden="true" className="size-5" />
                ) : (
                  <Camera aria-hidden="true" className="size-5" />
                )}
                <span className="text-xs">بحاجة لصورة</span>
              </button>
            )}
            <span className="truncate text-center text-xs text-muted">{slot.label}</span>
          </div>
        );
      })}
    </div>
  );
}
