import type { ReactNode } from "react";
import { cn } from "@foumn/ui";

/**
 * A phone bezel drawn in CSS (no image assets) for product mockups. Below
 * `sm` the bezel is dropped — a phone drawn inside a phone is visual noise
 * — and the same screen renders as a plain bordered card. The bezel uses
 * the ink token: a dark phone on light backgrounds, a pale one in dark mode.
 */
export function DeviceFrame({
  children,
  className,
  label,
}: {
  children: ReactNode;
  className?: string;
  /** Accessible description of what the mockup shows. */
  label: string;
}) {
  return (
    <figure
      role="img"
      aria-label={label}
      className={cn(
        "relative mx-auto w-full max-w-[22rem] rounded-2xl border border-line bg-bg shadow-lg sm:max-w-[320px] sm:rounded-[2.25rem] sm:border-0 sm:bg-ink sm:p-2.5",
        className,
      )}
    >
      {/* Speaker / camera notch (bezel only) */}
      <span
        aria-hidden
        className="absolute start-1/2 top-2.5 z-10 hidden h-5 w-24 -translate-x-1/2 rounded-b-2xl bg-ink sm:block rtl:translate-x-1/2"
      />
      <div className="relative overflow-hidden rounded-2xl bg-bg sm:rounded-[1.75rem]">
        {children}
      </div>
    </figure>
  );
}
