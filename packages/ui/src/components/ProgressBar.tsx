import { cn } from "../lib/cn";

export interface ProgressBarProps {
  /** Items done so far (e.g. checklist ticks, photos uploaded). */
  value: number;
  /** Items required in total. */
  max: number;
  /** Accessible label, e.g. "قائمة التحقق" or "رفع الصور". */
  label: string;
  /** Show the "7 / 12" count next to the label. Defaults to true. */
  showCount?: boolean;
  className?: string;
}

/**
 * ProgressBar — used for checklist completion and background photo
 * upload progress (spec: "الرفع يكمل في الخلفية... وشريط يوضح ما تبقى").
 */
export function ProgressBar({ value, max, label, showCount = true, className }: ProgressBarProps) {
  const safeMax = max > 0 ? max : 1;
  const clamped = Math.min(Math.max(value, 0), safeMax);
  const percent = Math.round((clamped / safeMax) * 100);

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <div className="flex items-center justify-between gap-2 text-xs text-muted">
        <span>{label}</span>
        {showCount ? (
          <span className="font-mono tabular-nums">
            {clamped} / {max}
          </span>
        ) : null}
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={max}
        className="h-2 w-full overflow-hidden rounded-full bg-surface-2"
      >
        <div
          className="h-full rounded-full bg-accent transition-[width] motion-reduce:transition-none"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
