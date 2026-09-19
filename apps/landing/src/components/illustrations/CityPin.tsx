import { InlineIcon } from "../ui/IconTile";

/**
 * Two adjoining pilot districts in Madinah, drawn as soft map blobs with a
 * pulsing pin on the active one and an outlined pin on the next. The pulse
 * is CSS (`animate-ping-soft`) and stops under prefers-reduced-motion.
 */
export function CityPin({ label, caption }: { label: string; caption: string }) {
  return (
    <figure className="relative">
      <div role="img" aria-label={label} className="relative h-40 w-full max-w-sm">
        <svg viewBox="0 0 320 160" className="absolute inset-0 h-full w-full rtl:-scale-x-100" aria-hidden>
          <path
            d="M18 92 C22 48 70 30 116 40 C150 47 170 70 158 104 C148 134 96 148 56 136 C30 128 15 118 18 92 Z"
            fill="var(--fn-accent-soft)"
            stroke="var(--fn-accent)"
            strokeWidth="1.5"
            strokeOpacity="0.5"
          />
          <path
            d="M150 68 C176 40 236 32 272 52 C306 70 306 112 278 130 C250 148 196 144 172 122 C154 106 138 84 150 68 Z"
            fill="var(--fn-surface-2)"
            stroke="var(--fn-line-strong)"
            strokeWidth="1.5"
            strokeDasharray="5 4"
          />
          <path d="M40 120 C70 96 110 110 150 84" fill="none" stroke="var(--fn-accent)" strokeWidth="1.5" strokeDasharray="3 5" strokeOpacity="0.6" />
          <path d="M120 44 C140 70 200 76 262 60" fill="none" stroke="var(--fn-line-strong)" strokeWidth="1.5" strokeDasharray="3 5" />
          <path d="M226 52 C232 80 226 108 250 130" fill="none" stroke="var(--fn-line-strong)" strokeWidth="1.5" strokeDasharray="3 5" />
          {/* outlined "next" pin */}
          <path
            d="M232 70 a13 13 0 0 1 13 13 c0 10 -13 23 -13 23 s-13 -13 -13 -23 a13 13 0 0 1 13 -13 z"
            fill="var(--fn-surface)"
            stroke="var(--fn-line-strong)"
            strokeWidth="2"
          />
          <circle cx="232" cy="83" r="4.5" fill="var(--fn-line-strong)" />
        </svg>

        {/* active pin with pulse — HTML so the CSS keyframe applies cleanly */}
        <div className="absolute start-[28%] top-[52%] flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rtl:translate-x-1/2">
          <span className="absolute inline-flex size-10 rounded-full bg-accent/40 animate-ping-soft" />
          <span className="absolute inline-flex size-10 rounded-full bg-accent/25 animate-ping-soft [animation-delay:0.8s]" />
          <span className="relative flex size-11 items-center justify-center rounded-full bg-accent text-accent-ink shadow-md">
            <InlineIcon icon="MapPin" size={26} />
          </span>
        </div>
      </div>
      <figcaption className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-ink shadow-sm">
        <InlineIcon icon="MapPin" size={14} className="text-accent" />
        {caption}
      </figcaption>
    </figure>
  );
}
