import type { HTMLAttributes } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Navigation,
  Receipt,
  Send,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { cn } from "../lib/cn";
import type { TaskStatus } from "../lib/types";

/** Visual tone — the five status colours from FOUMN-SPEC.txt §08. Never used alone (see `label`/`Icon`). */
type StatusTone = "scheduled" | "active" | "done" | "needsAttention" | "failed";

export interface StatusBadgeEntry {
  /** Arabic label — the primary signal; colour/icon reinforce it, never replace it. */
  label: string;
  tone: StatusTone;
  icon: LucideIcon;
}

/**
 * Every `TaskStatus` mapped to its Arabic label, colour tone and icon.
 * Exported (not just used internally) so it is unit-testable without
 * rendering React, and so other packages/tests can assert exhaustiveness
 * against `TaskStatus` at the type level.
 *
 * Tone grouping follows FOUMN-SPEC.txt §08's five-colour status system
 * (مجدولة grey / في الطريق-جارية turquoise / مكتملة green / تحتاج تدخل
 * amber / متعثرة red); the 11 canonical statuses are grouped onto those
 * five tones, each keeping its own precise Arabic label.
 */
export const STATUS_BADGE_MAP: Record<TaskStatus, StatusBadgeEntry> = {
  scheduled: { label: "مجدولة", tone: "scheduled", icon: Clock },
  offered: { label: "معروضة", tone: "scheduled", icon: Send },
  accepted: { label: "مقبولة", tone: "scheduled", icon: ThumbsUp },
  en_route: { label: "في الطريق", tone: "active", icon: Navigation },
  in_progress: { label: "جارية", tone: "active", icon: Sparkles },
  completed: { label: "مكتملة", tone: "done", icon: CheckCircle2 },
  verified: { label: "معتمدة", tone: "done", icon: ShieldCheck },
  billed: { label: "مفوترة", tone: "done", icon: Receipt },
  escalated: { label: "متعثرة", tone: "failed", icon: AlertTriangle },
  disputed: { label: "معترض عليها", tone: "needsAttention", icon: AlertCircle },
  cancelled: { label: "ملغاة", tone: "scheduled", icon: XCircle },
};

const TONE_CLASSES: Record<StatusTone, string> = {
  scheduled: "bg-status-scheduled-soft text-status-scheduled-text",
  active: "bg-status-active-soft text-status-active-text",
  done: "bg-status-done-soft text-status-done-text",
  needsAttention: "bg-status-needs-attention-soft text-status-needs-attention-text",
  failed: "bg-status-failed-soft text-status-failed-text",
};

export interface StatusBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  status: TaskStatus;
}

/**
 * StatusBadge — colour + Arabic label + icon together, so status is
 * never conveyed by colour alone (WCAG SC 1.4.1, and FOUMN-SPEC.txt §08:
 * "كل حالة لها نص إضافة للون").
 */
export function StatusBadge({ status, className, ...props }: StatusBadgeProps) {
  const entry = STATUS_BADGE_MAP[status];
  const Icon = entry.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
        TONE_CLASSES[entry.tone],
        className,
      )}
      {...props}
    >
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {entry.label}
    </span>
  );
}
