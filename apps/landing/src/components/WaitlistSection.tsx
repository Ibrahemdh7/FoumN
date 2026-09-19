import { Suspense } from "react";
import { waitlist } from "@/content";
import { Glow } from "./ui/Backdrop";
import { IconTile } from "./ui/IconTile";
import { Reveal } from "./ui/Reveal";
import { SectionHeading } from "./ui/SectionHeading";
import { CityPin } from "./illustrations/CityPin";
import { WaitlistForm } from "./WaitlistForm";

export function WaitlistSection() {
  return (
    <section
      id="waitlist"
      aria-labelledby="waitlist-heading"
      className="relative overflow-hidden bg-surface"
    >
      <Glow className="-top-32 end-[-8%] h-[32rem] w-[32rem]" />
      <Glow className="-bottom-40 start-[-10%] h-[26rem] w-[26rem] opacity-60" />

      <div className="relative mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 sm:py-24 lg:grid-cols-[1fr_1.1fr] lg:items-start lg:gap-16">
        <div>
          <SectionHeading
            id="waitlist-heading"
            eyebrow={waitlist.eyebrow}
            eyebrowIcon="MapPin"
            heading={waitlist.heading}
            subheading={waitlist.subheading}
          />

          <Reveal className="mt-8">
            <CityPin label={waitlist.pinAria} caption={waitlist.pinLabel} />
          </Reveal>

          <div className="mt-8">
            <h3 className="font-display text-lg font-bold text-ink">{waitlist.nextSteps.title}</h3>
            <ol className="mt-4 flex flex-col">
              {waitlist.nextSteps.items.map((step, index) => {
                const last = index === waitlist.nextSteps.items.length - 1;
                return (
                  <Reveal
                    as="li"
                    key={step.title}
                    delay={index * 0.1}
                    className="relative grid grid-cols-[3rem_1fr] gap-x-3 pb-6 last:pb-0"
                  >
                    {!last ? (
                      <span
                        aria-hidden
                        className="absolute start-6 top-12 bottom-0 w-0.5 -translate-x-1/2 bg-line rtl:translate-x-1/2"
                      />
                    ) : null}
                    <IconTile icon={step.icon} size="md" className="relative z-10 rounded-full" />
                    <div className="pt-1">
                      <p className="font-semibold text-ink">{step.title}</p>
                      <p className="mt-1 text-sm leading-relaxed text-muted">{step.body}</p>
                    </div>
                  </Reveal>
                );
              })}
            </ol>
          </div>
        </div>

        <Reveal delay={0.1} y={24} className="lg:sticky lg:top-24">
          {/* WaitlistForm reads ?role= via useSearchParams (Hero's "أنا
              شركة تنظيف" CTA), which requires a Suspense boundary so the
              rest of this static page isn't forced dynamic by it. */}
          <Suspense fallback={<FormSkeleton />}>
            <WaitlistForm />
          </Suspense>
        </Reveal>
      </div>
    </section>
  );
}

function FormSkeleton() {
  return (
    <div
      className="grid gap-4 rounded-2xl border border-line bg-bg p-6 shadow-md sm:p-8"
      aria-hidden
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-12 animate-pulse rounded-xl bg-surface-2" />
        ))}
      </div>
      <div className="h-12 animate-pulse rounded-xl bg-surface-2" />
      <div className="h-12 animate-pulse rounded-full bg-surface-2" />
    </div>
  );
}
