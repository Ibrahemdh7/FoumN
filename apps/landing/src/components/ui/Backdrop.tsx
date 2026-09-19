import { cn } from "@foumn/ui";

/**
 * Decorative section backdrops. All purely visual, always `aria-hidden`,
 * always positioned with logical insets so they mirror under `dir="rtl"`.
 * Colours come from the tokens (accent / line) so dark mode needs no
 * separate treatment.
 *
 * Rhythm (visual-direction.md §2.0): glow only at the two ends of the page
 * (Hero, Waitlist); dots behind "explain" sections; a grid behind the
 * mechanism; nothing behind pricing/FAQ so the numbers and text stay
 * the loudest thing on screen.
 */

/** Soft radial turquoise glow. Place inside a `relative overflow-hidden` parent. */
export function Glow({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("fn-glow pointer-events-none absolute rounded-full blur-2xl", className)}
    />
  );
}

/** Faint dot field fading out towards the edges. */
export function Dots({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "fn-dots pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_72%)]",
        className,
      )}
    />
  );
}

/** Thin blueprint grid fading out top and bottom. */
export function GridLines({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "fn-grid pointer-events-none absolute inset-0 opacity-70 [mask-image:linear-gradient(to_bottom,transparent,black_20%,black_80%,transparent)]",
        className,
      )}
    />
  );
}

/**
 * Conic highlight sweeping around a card edge (featured pricing plan).
 * Rendered as a full rounded layer *under* the card body; the body sits on
 * top with a radius 1px smaller, so only a 1px ring of the beam shows.
 * (A mask-composite ring was tried first and painted as a solid wedge in
 * Chromium — see LESSONS.md.) Pair with `BeamCardBody`.
 */
export function BorderBeam({ className }: { className?: string }) {
  return (
    <>
      <span
        aria-hidden
        className={cn(
          "fn-border-beam pointer-events-none absolute inset-0 animate-border-beam rounded-[inherit]",
          className,
        )}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[inherit] border border-accent/35"
      />
    </>
  );
}

/** Card body that leaves a 1px ring of the BorderBeam visible around it. */
export function BeamCardBody({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative flex h-full flex-col rounded-[calc(var(--radius-2xl)-1px)] bg-surface",
        className,
      )}
    >
      {children}
    </div>
  );
}
