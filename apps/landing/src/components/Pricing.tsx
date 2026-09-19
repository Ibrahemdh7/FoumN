import { cn } from "@foumn/ui";
import { pricing } from "@/content";
import { BeamCardBody, BorderBeam } from "./ui/Backdrop";
import { IconTile, InlineIcon } from "./ui/IconTile";
import { Reveal } from "./ui/Reveal";
import { SectionHeading } from "./ui/SectionHeading";
import { KitScene, PlanGlyph } from "./illustrations/PricingScenes";

/** Deliberately quiet backdrop: the numbers are the hero here. */
export function Pricing() {
  return (
    <section id="pricing" aria-labelledby="pricing-heading" className="bg-bg">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
        <SectionHeading
          id="pricing-heading"
          eyebrow={pricing.eyebrow}
          eyebrowIcon="Tag"
          heading={pricing.heading}
          subheading={pricing.subheading}
          align="center"
        />

        <ul className="mt-12 grid gap-5 md:grid-cols-3 md:items-stretch">
          {pricing.plans.map((plan, index) => (
            <Reveal
              as="li"
              key={plan.name}
              delay={index * 0.08}
              className={cn(
                "relative flex flex-col rounded-2xl shadow-sm",
                plan.highlight ? "p-px shadow-md" : "border border-line bg-surface p-6",
              )}
            >
              {plan.highlight ? (
                <>
                  <BorderBeam />
                  <span className="absolute -top-3.5 start-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-ink shadow-md rtl:translate-x-1/2">
                    <InlineIcon icon={pricing.badgeIcon} size={14} />
                    {pricing.badge}
                  </span>
                </>
              ) : null}

              <BeamCardBody
                className={cn(!plan.highlight && "bg-transparent", plan.highlight && "p-6")}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-ink">{plan.name}</h3>
                    <p className="mt-1 text-xs text-muted">{plan.turnovers}</p>
                  </div>
                  <PlanGlyph rooms={plan.rooms as 1 | 2 | 3} className="w-[4.5rem] shrink-0" />
                </div>

                <p className="mt-5 flex items-baseline gap-1.5">
                  <span className="font-display text-4xl font-bold tabular-nums text-ink">
                    {plan.price}
                  </span>
                  <span className="text-sm text-muted">{plan.unit}</span>
                </p>
                <p className="mt-1 text-xs text-muted">{plan.extra}</p>

                <div className="mt-5 border-t border-line pt-4">
                  <p className="text-xs font-semibold text-muted">{pricing.planIncludes}</p>
                  <ul className="mt-2 flex flex-col gap-2">
                    {pricing.planFeatures.map((feature) => (
                      <li key={feature.label} className="flex items-center gap-2 text-sm text-ink">
                        <InlineIcon icon={feature.icon} size={18} className="text-accent" />
                        {feature.label}
                      </li>
                    ))}
                  </ul>
                </div>

                <a
                  href="#waitlist"
                  className={cn(
                    "mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors",
                    plan.highlight
                      ? "bg-accent text-accent-ink hover:bg-accent-text"
                      : "border border-line-strong bg-surface text-ink hover:bg-surface-2",
                  )}
                >
                  {pricing.cta}
                  <InlineIcon icon="ArrowRight" size={16} className="rtl:-scale-x-100" />
                </a>
              </BeamCardBody>
            </Reveal>
          ))}
        </ul>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <Reveal className="relative overflow-hidden rounded-2xl border border-accent/30 bg-accent-soft p-6 sm:p-8">
            <div className="flex items-start gap-4">
              <IconTile icon={pricing.freeTier.icon} size="lg" className="bg-surface" />
              <div>
                <span className="inline-flex rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-ink">
                  {pricing.freeTier.badge}
                </span>
                <h3 className="mt-2 font-display text-xl font-bold text-accent-text">
                  {pricing.freeTier.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-accent-text">
                  {pricing.freeTier.body}
                </p>
              </div>
            </div>
          </Reveal>

          <Reveal
            delay={0.1}
            className="overflow-hidden rounded-2xl border border-kit/30 bg-surface"
          >
            <div className="grid sm:grid-cols-[1fr_11rem]">
              <div className="p-6 sm:p-8">
                <div className="flex items-center gap-3">
                  <IconTile icon={pricing.kit.icon} tone="kit" size="md" />
                  <h3 className="font-display text-lg font-bold text-ink">{pricing.kit.title}</h3>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {[pricing.kit.basic, pricing.kit.extended].map((tier) => (
                    <span
                      key={tier.name}
                      className="inline-flex items-center gap-1.5 rounded-full bg-kit-soft py-1.5 pe-3 ps-2.5 text-sm font-semibold text-kit-text"
                    >
                      <InlineIcon icon={tier.icon} size={16} />
                      {tier.name} · {tier.price}
                    </span>
                  ))}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted">{pricing.kit.body}</p>
              </div>
              <div className="hidden items-end bg-kit-soft/60 p-4 sm:flex">
                <KitScene label={pricing.kit.illustrationAria} />
              </div>
            </div>
          </Reveal>
        </div>

        <p className="mt-6 text-center text-xs text-muted">{pricing.footnote}</p>
      </div>
    </section>
  );
}
