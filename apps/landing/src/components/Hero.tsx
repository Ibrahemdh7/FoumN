import { hero } from "@/content";

export function Hero() {
  return (
    <section id="top" aria-label="مقدمة" className="border-b border-line bg-surface">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:py-20 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-28">
        <div>
          <span className="inline-flex items-center rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent-text">
            {hero.eyebrow}
          </span>

          <h1 className="mt-5 text-balance font-display text-4xl font-bold leading-[1.15] text-ink sm:text-5xl lg:text-6xl">
            {hero.headline}
          </h1>

          <p className="mt-5 max-w-xl text-pretty text-lg leading-relaxed text-muted">
            {hero.subline}
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a
              href="#waitlist"
              className="flex min-h-touch items-center justify-center rounded-full bg-accent px-7 text-base font-semibold text-accent-ink transition-opacity hover:opacity-90"
            >
              {hero.ctaPrimary}
            </a>
            <a
              href="/?role=partner#waitlist"
              className="flex min-h-touch items-center justify-center rounded-full border border-line-strong px-7 text-base font-semibold text-ink transition-colors hover:bg-surface-2"
            >
              {hero.ctaSecondary}
            </a>
          </div>

          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2" aria-label="عناصر الثقة">
            {hero.trustStrip.map((item) => (
              <li key={item} className="flex items-center gap-2 text-sm text-muted">
                <CheckIcon />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <HeroFlowCard />
      </div>
    </section>
  );
}

/** The three-step mechanism ("جاذر إن/Airbnb → مهمة موثّقة → شريك ثابت"),
 * drawn as a small vertical flow card — CSS/SVG only, no image assets. */
function HeroFlowCard() {
  return (
    <div
      className="rounded-3xl border border-line bg-surface-2 p-6 sm:p-8"
      role="img"
      aria-label={`مسار العمل: ${hero.flow.join(" ثم ")}`}
    >
      <ol className="flex flex-col gap-4">
        {hero.flow.map((step, index) => (
          <li key={step} className="flex items-center gap-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent font-display text-sm font-bold text-accent-ink">
              {index + 1}
            </span>
            <span className="rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-medium text-ink">
              {step}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function CheckIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden
      className="shrink-0 text-accent"
    >
      <circle cx="8" cy="8" r="8" fill="var(--fn-accent-soft)" />
      <path
        d="M4.8 8.2l2 2 4.4-4.4"
        stroke="var(--fn-accent-text)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
