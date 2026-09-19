import { hero } from "@/content";
import { Dots, Glow } from "./ui/Backdrop";
import { InlineIcon } from "./ui/IconTile";
import { Reveal } from "./ui/Reveal";
import { HeroMockup } from "./HeroMockup";

export function Hero() {
  return (
    <section id="top" aria-label="مقدمة" className="relative overflow-hidden bg-surface">
      <Dots className="opacity-70" />
      <Glow className="-top-40 start-[-10%] h-[36rem] w-[36rem]" />
      <Glow className="-bottom-48 end-[-12%] h-[30rem] w-[30rem] opacity-70" />

      <div className="relative mx-auto grid max-w-6xl gap-16 px-4 pb-16 pt-14 sm:px-6 sm:pt-20 lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:gap-10 lg:py-24">
        <div className="max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-accent/20 bg-accent-soft py-1 pe-3.5 ps-2 text-xs font-semibold text-accent-text">
            <span className="relative flex size-4 items-center justify-center" aria-hidden>
              <span className="absolute inline-flex size-2.5 rounded-full bg-accent animate-ping-soft" />
              <span className="relative inline-flex size-2 rounded-full bg-accent" />
            </span>
            <InlineIcon icon={hero.eyebrowIcon} size={15} />
            {hero.eyebrow}
          </span>

          <h1 className="mt-6 text-balance font-display text-4xl font-bold leading-[1.2] text-ink sm:text-5xl lg:text-[3.5rem]">
            {hero.headlineLead}
            <br />
            <span className="relative inline-block text-accent-text">
              {hero.headlineHighlight}
              {/* hand-drawn marker underline — accent stroke, no gradient text */}
              <svg
                aria-hidden
                viewBox="0 0 200 14"
                preserveAspectRatio="none"
                className="absolute inset-x-0 -bottom-1.5 h-3 w-full text-accent"
              >
                <path
                  d="M3 9 C 40 3, 80 11, 120 6 S 180 4, 197 8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                  opacity="0.55"
                />
              </svg>
            </span>
          </h1>

          <p className="mt-6 max-w-xl text-pretty text-lg leading-relaxed text-muted">
            {hero.subline}
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a
              href="#waitlist"
              className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-accent pe-5 ps-6 text-base font-semibold text-accent-ink shadow-md transition-[background-color,box-shadow,transform] hover:-translate-y-0.5 hover:bg-accent-text hover:shadow-lg"
            >
              {hero.ctaPrimary}
              <InlineIcon
                icon="ArrowRight"
                size={18}
                className="transition-transform group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
              />
            </a>
            <a
              href="/?role=partner#waitlist"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-line-strong bg-surface px-6 text-base font-semibold text-ink transition-colors hover:border-accent/50 hover:bg-accent-soft/60"
            >
              <InlineIcon icon={hero.ctaSecondaryIcon} size={20} className="text-accent" />
              {hero.ctaSecondary}
            </a>
          </div>

          <ul className="mt-9 flex flex-wrap gap-x-5 gap-y-2.5" aria-label="عناصر الثقة">
            {hero.trustStrip.map((item) => (
              <li key={item.label} className="flex items-center gap-2 text-sm text-muted">
                <InlineIcon icon={item.icon} size={20} className="text-accent" />
                {item.label}
              </li>
            ))}
          </ul>
        </div>

        <Reveal delay={0.1} y={28} className="lg:justify-self-end">
          <HeroMockup />
        </Reveal>
      </div>
    </section>
  );
}
