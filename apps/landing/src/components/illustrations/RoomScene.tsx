/**
 * Before / after room illustrations for the photo report mockup. The
 * "before" is deliberately muted (greys, tilted shapes, clutter) and the
 * "after" vibrant (accent-soft wall wash, straight lines, towels, plant,
 * sparkle) — the Before-After Transformation pattern: value is visible
 * without a single real photo.
 */
export function RoomScene({
  variant,
  label,
  className,
}: {
  variant: "before" | "after";
  label: string;
  className?: string;
}) {
  const after = variant === "after";
  return (
    <svg
      viewBox="0 0 160 120"
      role="img"
      aria-label={label}
      preserveAspectRatio="xMidYMid slice"
      className={`block h-full w-full ${className ?? ""}`.trim()}
    >
      {/* wall + floor */}
      <rect width="160" height="120" fill={after ? "var(--fn-accent-soft)" : "var(--fn-line)"} />
      <rect y="92" width="160" height="28" fill={after ? "var(--fn-surface)" : "var(--fn-line-strong)"} />
      {after ? <rect x="28" y="96" width="70" height="14" rx="7" fill="var(--fn-accent)" opacity="0.25" /> : null}

      {/* window */}
      <rect
        x="104"
        y="14"
        width="40"
        height="30"
        rx="3"
        fill={after ? "var(--fn-surface)" : "var(--fn-surface-2)"}
        stroke="var(--fn-line-strong)"
        strokeWidth="1.5"
      />
      <line x1="124" y1="14" x2="124" y2="44" stroke="var(--fn-line-strong)" strokeWidth="1.5" />
      <line x1="104" y1="29" x2="144" y2="29" stroke="var(--fn-line-strong)" strokeWidth="1.5" />
      {after ? <circle cx="114" cy="24" r="4" fill="var(--fn-accent)" opacity="0.6" /> : null}

      {/* bed */}
      <rect
        x="14"
        y="58"
        width="76"
        height="32"
        rx="4"
        fill="var(--fn-surface)"
        stroke="var(--fn-line-strong)"
        strokeWidth="1.5"
        transform={after ? undefined : "rotate(-2.5 52 74)"}
      />
      {after ? (
        <>
          <rect x="18" y="63" width="68" height="11" rx="5.5" fill="var(--fn-accent)" opacity="0.35" />
          <rect x="20" y="61" width="22" height="9" rx="3" fill="var(--fn-surface)" stroke="var(--fn-line-strong)" strokeWidth="1.2" />
          {/* folded towels */}
          <rect x="60" y="77" width="18" height="5" rx="2.5" fill="var(--fn-surface)" stroke="var(--fn-accent)" strokeWidth="1.2" />
          <rect x="60" y="82" width="18" height="5" rx="2.5" fill="var(--fn-surface)" stroke="var(--fn-accent)" strokeWidth="1.2" />
        </>
      ) : (
        <>
          <path
            d="M20 70 q10 -9 20 -1 t20 2 t22 -3 v14 h-62 z"
            fill="var(--fn-line-strong)"
            transform="rotate(-2.5 52 74)"
          />
          <rect x="24" y="61" width="20" height="9" rx="3" fill="var(--fn-surface-2)" stroke="var(--fn-line-strong)" strokeWidth="1.2" transform="rotate(8 34 65)" />
          {/* clutter on the floor */}
          <rect x="104" y="98" width="14" height="8" rx="2" fill="var(--fn-muted)" transform="rotate(-20 111 102)" />
          <circle cx="132" cy="104" r="4" fill="var(--fn-muted)" />
          <path d="M120 88 l6 -5 l5 6 l-4 4 z" fill="var(--fn-surface-2)" stroke="var(--fn-muted)" strokeWidth="1" />
          <circle cx="98" cy="30" r="3" fill="var(--fn-status-failed)" />
        </>
      )}

      {/* lamp + plant only after */}
      {after ? (
        <>
          <line x1="104" y1="92" x2="104" y2="70" stroke="var(--fn-line-strong)" strokeWidth="2" />
          <path d="M96 70 h16 l-3 -9 h-10 z" fill="var(--fn-surface)" stroke="var(--fn-line-strong)" strokeWidth="1.5" />
          <rect x="128" y="78" width="14" height="14" rx="2" fill="var(--fn-surface)" stroke="var(--fn-line-strong)" strokeWidth="1.5" />
          <ellipse cx="135" cy="70" rx="5" ry="9" fill="var(--fn-accent)" opacity="0.8" />
          <ellipse cx="128" cy="72" rx="5" ry="8" fill="var(--fn-accent)" opacity="0.55" transform="rotate(-30 128 72)" />
          <ellipse cx="142" cy="72" rx="5" ry="8" fill="var(--fn-accent)" opacity="0.55" transform="rotate(30 142 72)" />
          <path d="M42 30 l2.5 6 l6 2.5 l-6 2.5 l-2.5 6 l-2.5 -6 l-6 -2.5 l6 -2.5 z" fill="var(--fn-accent)" />
          <path d="M66 40 l1.5 3.5 l3.5 1.5 l-3.5 1.5 l-1.5 3.5 l-1.5 -3.5 l-3.5 -1.5 l3.5 -1.5 z" fill="var(--fn-accent)" opacity="0.6" />
        </>
      ) : null}
    </svg>
  );
}
