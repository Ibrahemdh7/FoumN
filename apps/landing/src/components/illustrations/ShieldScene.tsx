/** No-show guarantee: a turquoise shield with a check, inside soft rings. */
export function ShieldScene({ label, className }: { label: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 200 200"
      role="img"
      aria-label={label}
      className={`block h-full w-full ${className ?? ""}`.trim()}
    >
      <circle cx="100" cy="100" r="92" fill="none" stroke="var(--fn-accent)" strokeWidth="1.5" opacity="0.18" />
      <circle cx="100" cy="100" r="72" fill="var(--fn-accent-soft)" opacity="0.6" />
      <path
        d="M100 26 L156 46 V96 C156 138 130 166 100 176 C70 166 44 138 44 96 V46 Z"
        fill="var(--fn-accent)"
      />
      <path
        d="M100 26 L156 46 V96 C156 138 130 166 100 176 Z"
        fill="var(--fn-accent-ink)"
        opacity="0.1"
      />
      <path
        d="M74 102 L92 120 L128 82"
        fill="none"
        stroke="var(--fn-accent-ink)"
        strokeWidth="11"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M44 40 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 z" fill="var(--fn-accent)" opacity="0.7" />
      <path d="M160 150 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 z" fill="var(--fn-accent)" opacity="0.5" />
    </svg>
  );
}
