/**
 * Three small "pain" scenes for the Problem section. Inline SVG, tokens only
 * (so dark mode just works), text-free apart from punctuation glyphs. Each
 * takes an aria-label from content and renders as a labelled image.
 */
type SceneProps = { label: string; className?: string };

const svgProps = (label: string, className?: string) => ({
  viewBox: "0 0 240 128",
  role: "img" as const,
  "aria-label": label,
  className: `block h-full w-full ${className ?? ""}`.trim(),
  preserveAspectRatio: "xMidYMid meet" as const,
});

/** WhatsApp bubbles piling up, a missed-call badge on the phone. */
export function ChaosScene({ label, className }: SceneProps) {
  return (
    <svg {...svgProps(label, className)}>
      {/* phone */}
      <rect
        x="176"
        y="16"
        width="46"
        height="90"
        rx="10"
        fill="var(--fn-surface)"
        stroke="var(--fn-line-strong)"
        strokeWidth="2"
      />
      <rect x="183" y="28" width="32" height="62" rx="4" fill="var(--fn-surface-2)" />
      <rect x="192" y="21" width="14" height="3" rx="1.5" fill="var(--fn-line-strong)" />
      <circle cx="221" cy="20" r="10" fill="var(--fn-status-failed)" />
      <text
        x="221"
        y="24.5"
        textAnchor="middle"
        fontSize="12"
        fontWeight="700"
        fill="var(--fn-surface)"
        fontFamily="var(--fn-font-display)"
      >
        3
      </text>

      {/* incoming bubble */}
      <rect
        x="18"
        y="16"
        width="118"
        height="30"
        rx="12"
        fill="var(--fn-surface)"
        stroke="var(--fn-line)"
        strokeWidth="1.5"
      />
      <rect x="32" y="26" width="72" height="4" rx="2" fill="var(--fn-line-strong)" />
      <rect x="32" y="34" width="46" height="4" rx="2" fill="var(--fn-line)" />

      {/* outgoing bubble */}
      <rect x="50" y="52" width="112" height="30" rx="12" fill="var(--fn-accent-soft)" />
      <rect x="64" y="62" width="62" height="4" rx="2" fill="var(--fn-accent)" opacity="0.55" />
      <rect x="64" y="70" width="38" height="4" rx="2" fill="var(--fn-accent)" opacity="0.3" />

      {/* typing… bubble */}
      <rect
        x="18"
        y="88"
        width="92"
        height="26"
        rx="12"
        fill="var(--fn-surface)"
        stroke="var(--fn-line)"
        strokeWidth="1.5"
      />
      <circle cx="50" cy="101" r="3" fill="var(--fn-muted)" />
      <circle cx="64" cy="101" r="3" fill="var(--fn-muted)" opacity="0.6" />
      <circle cx="78" cy="101" r="3" fill="var(--fn-muted)" opacity="0.3" />

      {/* the unanswered question */}
      <text
        x="150"
        y="42"
        fontSize="24"
        fontWeight="700"
        fill="var(--fn-status-failed)"
        fontFamily="var(--fn-font-display)"
      >
        ?
      </text>
      <text x="126" y="112" fontSize="18" fontWeight="700" fill="var(--fn-muted)">
        ؟
      </text>
    </svg>
  );
}

/** A clock with a narrow checkout→check-in wedge; a guest waits at the door. */
export function WindowScene({ label, className }: SceneProps) {
  return (
    <svg {...svgProps(label, className)}>
      {/* clock */}
      <circle
        cx="66"
        cy="64"
        r="46"
        fill="var(--fn-surface)"
        stroke="var(--fn-line-strong)"
        strokeWidth="2.5"
      />
      <path d="M66 64 L66 18 A46 46 0 0 1 105.8 87 Z" fill="var(--fn-accent-soft)" />
      <path
        d="M66 18 A46 46 0 0 1 105.8 87"
        fill="none"
        stroke="var(--fn-accent)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {[0, 90, 180, 270].map((deg) => (
        <line
          key={deg}
          x1="66"
          y1="22"
          x2="66"
          y2="28"
          stroke="var(--fn-line-strong)"
          strokeWidth="2.5"
          strokeLinecap="round"
          transform={`rotate(${deg} 66 64)`}
        />
      ))}
      <line
        x1="66"
        y1="64"
        x2="80"
        y2="42"
        stroke="var(--fn-ink)"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <line
        x1="66"
        y1="64"
        x2="66"
        y2="34"
        stroke="var(--fn-ink)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx="66" cy="64" r="3.5" fill="var(--fn-accent)" />

      {/* urgency badge */}
      <circle cx="108" cy="30" r="11" fill="var(--fn-status-needs-attention)" />
      <text
        x="108"
        y="35"
        textAnchor="middle"
        fontSize="14"
        fontWeight="700"
        fill="var(--fn-surface)"
        fontFamily="var(--fn-font-display)"
      >
        !
      </text>

      {/* door */}
      <path
        d="M150 112 V44 A24 24 0 0 1 198 44 V112 Z"
        fill="var(--fn-surface-2)"
        stroke="var(--fn-line-strong)"
        strokeWidth="2.5"
      />
      <rect x="160" y="54" width="28" height="22" rx="3" fill="var(--fn-surface)" />
      <rect x="160" y="82" width="28" height="22" rx="3" fill="var(--fn-surface)" />
      <circle cx="190" cy="80" r="2.5" fill="var(--fn-accent)" />

      {/* suitcase */}
      <rect x="210" y="70" width="20" height="30" rx="4" fill="var(--fn-line-strong)" />
      <rect x="215" y="63" width="10" height="8" rx="2" fill="var(--fn-muted)" />
      <line x1="220" y1="72" x2="220" y2="98" stroke="var(--fn-surface)" strokeWidth="1.5" />
      <circle cx="215" cy="102" r="2.5" fill="var(--fn-muted)" />
      <circle cx="225" cy="102" r="2.5" fill="var(--fn-muted)" />

      <line x1="140" y1="112" x2="236" y2="112" stroke="var(--fn-line-strong)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Two "?" bubbles arguing over an empty, crossed-out photo frame. */
export function EvidenceGapScene({ label, className }: SceneProps) {
  return (
    <svg {...svgProps(label, className)}>
      {/* start-side bubble */}
      <path
        d="M16 44 a14 14 0 0 1 14 -14 h36 a14 14 0 0 1 14 14 v20 a14 14 0 0 1 -14 14 h-22 l-12 12 v-12 h-2 a14 14 0 0 1 -14 -14 z"
        fill="var(--fn-surface)"
        stroke="var(--fn-line-strong)"
        strokeWidth="2"
      />
      <text
        x="48"
        y="64"
        textAnchor="middle"
        fontSize="26"
        fontWeight="700"
        fill="var(--fn-muted)"
        fontFamily="var(--fn-font-display)"
      >
        ?
      </text>

      {/* end-side bubble (mirrored) */}
      <path
        d="M224 44 a14 14 0 0 0 -14 -14 h-36 a14 14 0 0 0 -14 14 v20 a14 14 0 0 0 14 14 h22 l12 12 v-12 h2 a14 14 0 0 0 14 -14 z"
        fill="var(--fn-surface)"
        stroke="var(--fn-line-strong)"
        strokeWidth="2"
      />
      <text
        x="192"
        y="64"
        textAnchor="middle"
        fontSize="26"
        fontWeight="700"
        fill="var(--fn-muted)"
        fontFamily="var(--fn-font-display)"
      >
        ?
      </text>

      {/* the missing photo */}
      <rect
        x="92"
        y="22"
        width="56"
        height="70"
        rx="8"
        fill="var(--fn-surface-2)"
        stroke="var(--fn-line-strong)"
        strokeWidth="2"
        strokeDasharray="6 5"
      />
      <circle cx="110" cy="42" r="6" fill="var(--fn-line)" />
      <path d="M98 82 L114 60 L126 74 L134 66 L142 82 Z" fill="var(--fn-line)" />
      <line
        x1="98"
        y1="28"
        x2="142"
        y2="86"
        stroke="var(--fn-status-failed)"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
