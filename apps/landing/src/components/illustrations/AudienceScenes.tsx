type SceneProps = { label: string; className?: string };

const svgProps = (label: string, className?: string) => ({
  viewBox: "0 0 240 128",
  role: "img" as const,
  "aria-label": label,
  className: `block h-full w-full ${className ?? ""}`.trim(),
  preserveAspectRatio: "xMidYMid meet" as const,
});

const WINDOW_LIT = "var(--fn-accent-soft)";
const WINDOW_DARK = "var(--fn-surface-2)";

function Windows({
  x,
  y,
  cols,
  rows,
  lit,
}: {
  x: number;
  y: number;
  cols: number;
  rows: number;
  lit: number[];
}) {
  const cells: React.ReactNode[] = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const i = r * cols + c;
      cells.push(
        <rect
          key={i}
          x={x + c * 14}
          y={y + r * 15}
          width="9"
          height="10"
          rx="1.5"
          fill={lit.includes(i) ? WINDOW_LIT : WINDOW_DARK}
        />,
      );
    }
  }
  return <>{cells}</>;
}

/** The host's units: three buildings, some windows lit, one door in accent. */
export function BuildingsScene({ label, className }: SceneProps) {
  return (
    <svg {...svgProps(label, className)}>
      <line x1="10" y1="114" x2="230" y2="114" stroke="var(--fn-line-strong)" strokeWidth="2" strokeLinecap="round" />

      <rect x="28" y="46" width="54" height="68" rx="3" fill="var(--fn-surface)" stroke="var(--fn-line-strong)" strokeWidth="2" />
      <Windows x={36} y={54} cols={3} rows={3} lit={[0, 4, 7]} />

      <rect x="94" y="18" width="64" height="96" rx="3" fill="var(--fn-surface)" stroke="var(--fn-line-strong)" strokeWidth="2" />
      <Windows x={103} y={27} cols={4} rows={4} lit={[1, 2, 6, 9, 13]} />
      <rect x="119" y="96" width="14" height="18" rx="2" fill="var(--fn-accent)" />

      <rect x="170" y="58" width="46" height="56" rx="3" fill="var(--fn-surface)" stroke="var(--fn-line-strong)" strokeWidth="2" />
      <Windows x={178} y={66} cols={2} rows={2} lit={[0, 3]} />

      {/* "ready" badge */}
      <circle cx="204" cy="34" r="16" fill="var(--fn-accent)" />
      <path d="M195 34 l6 6 l12 -12" fill="none" stroke="var(--fn-accent-ink)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M66 22 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 z" fill="var(--fn-accent)" opacity="0.6" />
    </svg>
  );
}

/**
 * The partner's van heading to a nearby unit. Drawn LTR (van travels to
 * the right); wrap with `rtl:-scale-x-100` so it travels in reading
 * direction in Arabic.
 */
export function VanScene({ label, className }: SceneProps) {
  return (
    <svg {...svgProps(label, className)}>
      <line x1="8" y1="106" x2="232" y2="106" stroke="var(--fn-line-strong)" strokeWidth="2" strokeLinecap="round" />
      <line x1="16" y1="112" x2="232" y2="112" stroke="var(--fn-line)" strokeWidth="2" strokeDasharray="10 8" strokeLinecap="round" />

      {/* speed lines */}
      <line x1="12" y1="66" x2="30" y2="66" stroke="var(--fn-line-strong)" strokeWidth="3" strokeLinecap="round" />
      <line x1="6" y1="78" x2="30" y2="78" stroke="var(--fn-line-strong)" strokeWidth="3" strokeLinecap="round" />
      <line x1="14" y1="90" x2="30" y2="90" stroke="var(--fn-line-strong)" strokeWidth="3" strokeLinecap="round" />

      {/* van */}
      <rect x="40" y="50" width="100" height="48" rx="8" fill="var(--fn-accent)" />
      <path d="M140 60 h22 a12 12 0 0 1 10 6 l6 12 v14 a6 6 0 0 1 -6 6 h-32 z" fill="var(--fn-accent)" />
      <path d="M146 66 h16 a6 6 0 0 1 5 3 l4 9 h-25 z" fill="var(--fn-accent-soft)" />
      <rect x="52" y="60" width="60" height="22" rx="4" fill="var(--fn-accent-ink)" opacity="0.92" />
      <path d="M82 63 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 z" fill="var(--fn-accent)" />
      <circle cx="68" cy="100" r="9" fill="var(--fn-ink)" stroke="var(--fn-surface)" strokeWidth="3" />
      <circle cx="152" cy="100" r="9" fill="var(--fn-ink)" stroke="var(--fn-surface)" strokeWidth="3" />

      {/* destination */}
      <rect x="190" y="50" width="40" height="56" rx="3" fill="var(--fn-surface)" stroke="var(--fn-line-strong)" strokeWidth="2" />
      <rect x="197" y="58" width="9" height="10" rx="1.5" fill={WINDOW_LIT} />
      <rect x="213" y="58" width="9" height="10" rx="1.5" fill={WINDOW_DARK} />
      <rect x="197" y="74" width="9" height="10" rx="1.5" fill={WINDOW_DARK} />
      <rect x="213" y="74" width="9" height="10" rx="1.5" fill={WINDOW_LIT} />
      <rect x="204" y="92" width="12" height="14" rx="2" fill="var(--fn-accent)" />
      <path d="M210 14 a10 10 0 0 1 10 10 c0 8 -10 18 -10 18 s-10 -10 -10 -18 a10 10 0 0 1 10 -10 z" fill="var(--fn-accent)" />
      <circle cx="210" cy="24" r="4" fill="var(--fn-accent-ink)" />
    </svg>
  );
}
