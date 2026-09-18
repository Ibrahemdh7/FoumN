/**
 * FoumN mark — a rounded door with a keyhole, plus a small sparkle standing
 * for "ready/clean". Deliberately simple and geometric (flat shapes, no
 * gradients) so it reads at favicon size and matches `app/icon.svg`, which
 * must stay a byte-for-byte-equivalent static copy of this same drawing
 * (Next's file-based icon convention can't render a React component).
 *
 * Uses only brand tokens: `--fn-accent` (never `--fn-kit`, which
 * CONTRACT.md reserves for the consumables kit).
 */
type LogoProps = {
  size?: number;
  className?: string;
  /** Pass a string to make the mark an accessible standalone image (e.g.
   * in the footer). Omit inside the nav, where adjacent text already
   * names the brand — the mark there is purely decorative. */
  title?: string;
};

export function Logo({ size = 32, className, title }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      className={className}
    >
      {title ? <title>{title}</title> : null}
      <rect width="40" height="40" rx="11" fill="var(--fn-accent)" />
      {/* Door: rounded-top arch, keyhole low on the leading edge. */}
      <path
        d="M14 29V17a6 6 0 0 1 12 0v12"
        fill="none"
        stroke="var(--fn-accent-ink)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <line
        x1="12.5"
        y1="29"
        x2="27.5"
        y2="29"
        stroke="var(--fn-accent-ink)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="20" cy="22.5" r="1.9" fill="var(--fn-accent-ink)" />
      {/* Sparkle: task done / freshly turned over. */}
      <path
        d="M30.5 9.5 L32 13 L35.5 14.5 L32 16 L30.5 19.5 L29 16 L25.5 14.5 L29 13 Z"
        fill="var(--fn-accent-ink)"
      />
    </svg>
  );
}
