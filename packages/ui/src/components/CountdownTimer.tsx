import { cn } from "../lib/cn";

export interface CountdownParts {
  /** Remaining whole seconds, clamped to >= 0. */
  totalSeconds: number;
  minutes: number;
  seconds: number;
  expired: boolean;
  /** "mm:ss" for a live countdown, or "٠٠:٠٠"-style text once expired. */
  display: string;
}

function toMs(value: Date | number | string): number {
  return value instanceof Date ? value.getTime() : new Date(value).getTime();
}

function pad2(n: number): string {
  return n.toString().padStart(2, "0");
}

/**
 * Pure formatting: given an expiry and "now", returns the remaining
 * time broken down and pre-formatted. No `Date.now()`/timers inside —
 * callers (e.g. a client wrapper with `setInterval`) own re-rendering,
 * which keeps this deterministic and trivially unit-testable.
 */
export function formatCountdown(
  expiresAt: Date | number | string,
  now: Date | number | string,
): CountdownParts {
  const remainingMs = Math.max(0, toMs(expiresAt) - toMs(now));
  const totalSeconds = Math.floor(remainingMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const expired = totalSeconds <= 0;
  return {
    totalSeconds,
    minutes,
    seconds,
    expired,
    display: expired ? "انتهى العرض" : `${pad2(minutes)}:${pad2(seconds)}`,
  };
}

export interface CountdownTimerProps {
  /** Offer expiry timestamp. */
  expiresAt: Date | number | string;
  /** Caller-supplied "current time", so this stays a pure/deterministic render. */
  now: Date | number | string;
  className?: string;
}

/**
 * CountdownTimer — offer expiry countdown (spec: "عروض جديدة (عدّاد
 * المهلة)"). Pure by design: takes `expiresAt` + `now` as props instead
 * of reading the clock itself, so it renders identically given the same
 * inputs and needs no client-only timer API to be unit-tested.
 */
export function CountdownTimer({ expiresAt, now, className }: CountdownTimerProps) {
  const parts = formatCountdown(expiresAt, now);
  return (
    <span
      role="timer"
      aria-live="polite"
      className={cn(
        "font-mono text-sm tabular-nums",
        parts.expired ? "text-status-failed" : "text-ink",
        className,
      )}
    >
      {parts.display}
    </span>
  );
}
