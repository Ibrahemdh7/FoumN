"use client";

import { Droplets, DoorClosed, Hammer, PackageX, User, type LucideIcon } from "lucide-react";
import { cn } from "../lib/cn";
import type { IssueKind } from "../lib/types";

const ISSUE_CONFIG: Record<IssueKind, { label: string; icon: LucideIcon }> = {
  damage: { label: "ضرر", icon: Hammer },
  missing: { label: "نقص", icon: PackageX },
  heavy_soiling: { label: "اتساخ شديد", icon: Droplets },
  cannot_enter: { label: "لا أستطيع الدخول", icon: DoorClosed },
  guest_present: { label: "الضيف موجود", icon: User },
};

export interface IssueButtonProps {
  issue: IssueKind;
  /** Pressed/selected state, e.g. once chosen on the report-a-problem screen. */
  selected?: boolean;
  onSelect?: (issue: IssueKind) => void;
  className?: string;
}

/**
 * IssueButton — the worker app's icon-only problem reporter (damage /
 * missing / heavy soiling / cannot enter / guest present). Icon-only by
 * spec ("العامل لا يكتب: كل تفاعل لمسة أو صورة أو اختيار من أيقونات"),
 * but the Arabic label is always rendered (not just `aria-label`), so
 * meaning never depends on icon recognition alone.
 */
export function IssueButton({ issue, selected = false, onSelect, className }: IssueButtonProps) {
  const { label, icon: Icon } = ISSUE_CONFIG[issue];
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onSelect?.(issue)}
      className={cn(
        "flex min-h-touch min-w-touch flex-col items-center justify-center gap-1 rounded-md border px-2 py-2 text-center",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
        selected
          ? "border-accent bg-accent-soft text-accent-text"
          : "border-line bg-surface text-ink hover:bg-surface-2",
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-5" />
      <span className="text-xs leading-tight">{label}</span>
    </button>
  );
}
