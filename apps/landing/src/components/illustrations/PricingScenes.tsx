/** Floor-plan glyph: 1, 2 or 3 rooms, each with a bed. */
export function PlanGlyph({ rooms, className }: { rooms: 1 | 2 | 3; className?: string }) {
  const inner = 64; // drawable width inside the outline
  const roomW = inner / rooms;
  return (
    <svg
      viewBox="0 0 72 48"
      aria-hidden
      className={`block ${className ?? ""}`.trim()}
    >
      <rect x="3" y="3" width="66" height="42" rx="6" fill="var(--fn-surface)" stroke="var(--fn-line-strong)" strokeWidth="2" />
      {Array.from({ length: rooms }).map((_, i) => {
        const x0 = 4 + i * roomW;
        const bedW = Math.min(26, roomW - 10);
        const bedX = x0 + (roomW - bedW) / 2;
        return (
          <g key={i}>
            {i > 0 ? (
              <line x1={x0} y1="3" x2={x0} y2="45" stroke="var(--fn-line-strong)" strokeWidth="2" />
            ) : null}
            <rect x={bedX} y="15" width={bedW} height="18" rx="3" fill="var(--fn-accent-soft)" />
            <rect x={bedX + 3} y="18" width={Math.max(6, bedW * 0.3)} height="5" rx="1.5" fill="var(--fn-accent)" />
          </g>
        );
      })}
    </svg>
  );
}

/** The FoumN consumables kit — the ONLY place amber (`--fn-kit`) appears. */
export function KitScene({ label, className }: { label: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 200 120"
      role="img"
      aria-label={label}
      preserveAspectRatio="xMidYMid meet"
      className={`block h-full w-full ${className ?? ""}`.trim()}
    >
      {/* handle */}
      <path d="M74 46 V32 a12 12 0 0 1 12 -12 h28 a12 12 0 0 1 12 12 v14" fill="none" stroke="var(--fn-kit)" strokeWidth="3.5" strokeLinecap="round" />

      {/* bag body */}
      <path d="M38 46 H162 L152 108 a7 7 0 0 1 -7 6 H55 a7 7 0 0 1 -7 -6 Z" fill="var(--fn-kit-soft)" stroke="var(--fn-kit)" strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="82" y="68" width="36" height="20" rx="5" fill="var(--fn-kit)" />
      <path d="M100 72 l2 4 l4 2 l-4 2 l-2 4 l-2 -4 l-4 -2 l4 -2 z" fill="var(--fn-surface)" />

      {/* folded towels */}
      <rect x="52" y="56" width="24" height="8" rx="4" fill="var(--fn-surface)" stroke="var(--fn-kit-text)" strokeWidth="1.5" />
      <rect x="52" y="66" width="24" height="8" rx="4" fill="var(--fn-surface)" stroke="var(--fn-kit-text)" strokeWidth="1.5" />

      {/* bottles */}
      <rect x="126" y="52" width="11" height="28" rx="3.5" fill="var(--fn-surface)" stroke="var(--fn-kit-text)" strokeWidth="1.5" />
      <rect x="128.5" y="46" width="6" height="7" rx="1.5" fill="var(--fn-kit-text)" />
      <rect x="141" y="58" width="11" height="22" rx="3.5" fill="var(--fn-surface)" stroke="var(--fn-kit-text)" strokeWidth="1.5" />
      <rect x="143.5" y="52" width="6" height="7" rx="1.5" fill="var(--fn-kit-text)" />

      {/* toilet roll */}
      <circle cx="64" cy="90" r="10" fill="var(--fn-surface)" stroke="var(--fn-kit-text)" strokeWidth="1.5" />
      <circle cx="64" cy="90" r="3.5" fill="none" stroke="var(--fn-kit-text)" strokeWidth="1.5" />

      {/* cup (extended tier) */}
      <path d="M124 92 h18 v10 a6 6 0 0 1 -6 6 h-6 a6 6 0 0 1 -6 -6 z" fill="var(--fn-surface)" stroke="var(--fn-kit-text)" strokeWidth="1.5" />
      <path d="M142 95 h4 a3 3 0 0 1 0 6 h-4" fill="none" stroke="var(--fn-kit-text)" strokeWidth="1.5" />
    </svg>
  );
}
