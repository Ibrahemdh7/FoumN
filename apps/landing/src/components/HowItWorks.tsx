import { cn } from "@foumn/ui";
import { howItWorks } from "@/content";
import { GridLines } from "./ui/Backdrop";
import { IconTile } from "./ui/IconTile";
import { Reveal } from "./ui/Reveal";
import { SectionHeading } from "./ui/SectionHeading";

const COLS = 3;

/**
 * The "Readiness Arc" drawn explicitly: six nodes on a fully-filled accent
 * line. On mobile the arc runs vertically down the start side; from `lg`
 * it runs horizontally through each row of three (start → end, so
 * right → left in Arabic). Line segments are drawn per item on the padded
 * `li` (no grid gap), so neighbours join into one continuous line.
 */
export function HowItWorks() {
  const last = howItWorks.steps.length - 1;

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="relative overflow-hidden bg-surface"
    >
      <GridLines />
      <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
        <SectionHeading
          id="how-it-works-heading"
          eyebrow={howItWorks.eyebrow}
          eyebrowIcon="FlowArrow"
          heading={howItWorks.heading}
          subheading={howItWorks.subheading}
          align="center"
        />

        <ol className="mt-12 grid lg:grid-cols-3 lg:gap-y-10">
          {howItWorks.steps.map((step, index) => {
            const rowStart = index % COLS === 0;
            const rowEnd = index % COLS === COLS - 1;
            return (
              <Reveal
                as="li"
                key={step.title}
                delay={index * 0.08}
                className="relative grid grid-cols-[3.5rem_1fr] gap-x-4 pb-8 last:pb-0 lg:block lg:px-4 lg:pb-0 lg:pt-16"
              >
                {/* vertical arc (mobile) */}
                <span
                  aria-hidden
                  className={cn(
                    "absolute start-7 w-0.5 -translate-x-1/2 bg-accent rtl:translate-x-1/2 lg:hidden",
                    index === 0 ? "top-7" : "top-0",
                    index === last ? "bottom-auto h-7" : "bottom-0",
                  )}
                />
                {/* horizontal arc (desktop) */}
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-7 hidden h-0.5 bg-accent lg:block",
                    rowStart ? "start-1/2" : "start-0",
                    rowEnd ? "end-1/2" : "end-0",
                  )}
                />

                {/* node */}
                <span className="relative z-10 lg:absolute lg:start-1/2 lg:top-0 lg:-translate-x-1/2 rtl:lg:translate-x-1/2">
                  <IconTile
                    icon={step.icon}
                    size="lg"
                    className="rounded-full border-4 border-surface shadow-md"
                  />
                  <span className="absolute -end-1 -top-1 flex size-6 items-center justify-center rounded-full bg-accent font-display text-[11px] font-bold text-accent-ink ring-2 ring-surface">
                    {index + 1}
                  </span>
                </span>

                <article className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6 lg:mt-3 lg:text-center">
                  <p className="text-xs font-semibold text-accent-text">
                    {howItWorks.stepLabel} {index + 1}
                  </p>
                  <h3 className="mt-1 font-display text-lg font-bold text-ink">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>
                </article>
              </Reveal>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
