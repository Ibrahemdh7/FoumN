import { pricing } from "@/content";
import { SectionHeading } from "./Problem";

export function Pricing() {
  return (
    <section id="pricing" aria-labelledby="pricing-heading" className="border-b border-line bg-bg">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <SectionHeading
          id="pricing-heading"
          heading={pricing.heading}
          subheading={pricing.subheading}
        />

        <div className="mt-10 grid gap-5 sm:grid-cols-3">
          {pricing.plans.map((plan) => (
            <div
              key={plan.name}
              className={`flex flex-col rounded-3xl border p-6 ${
                plan.highlight
                  ? "border-accent bg-surface shadow-[0_0_0_1px_var(--fn-accent)]"
                  : "border-line bg-surface"
              }`}
            >
              {plan.highlight ? (
                <span className="mb-3 inline-flex w-fit items-center rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-ink">
                  الأكثر طلباً
                </span>
              ) : null}
              <h3 className="font-display text-lg font-semibold text-ink">{plan.name}</h3>
              <p className="mt-3 flex items-baseline gap-1.5">
                <span className="font-display text-3xl font-bold text-ink">{plan.price}</span>
                <span className="text-sm text-muted">{plan.unit}</span>
              </p>
              <p className="mt-3 text-sm text-muted">{plan.turnovers}</p>
              <p className="mt-1 text-xs text-muted">{plan.extra}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <div className="rounded-3xl border border-accent bg-accent-soft p-6 sm:p-8">
            <h3 className="font-display text-lg font-bold text-accent-text">
              {pricing.freeTier.title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-accent-text">{pricing.freeTier.body}</p>
          </div>

          <div className="rounded-3xl border border-line bg-surface p-6 sm:p-8">
            <h3 className="font-display text-lg font-bold text-ink">{pricing.kit.title}</h3>
            <div className="mt-3 flex flex-wrap gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-kit-soft px-3 py-1.5 text-sm font-semibold text-kit-text">
                {pricing.kit.basic.name} · {pricing.kit.basic.price}
              </span>
              <span className="inline-flex items-center gap-2 rounded-full bg-kit-soft px-3 py-1.5 text-sm font-semibold text-kit-text">
                {pricing.kit.extended.name} · {pricing.kit.extended.price}
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-muted">{pricing.kit.body}</p>
          </div>
        </div>

        <p className="mt-6 text-xs text-muted">{pricing.footnote}</p>
      </div>
    </section>
  );
}
