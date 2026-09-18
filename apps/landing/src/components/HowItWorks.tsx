import { howItWorks } from "@/content";
import { SectionHeading } from "./Problem";

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="border-b border-line bg-surface"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <SectionHeading
          id="how-it-works-heading"
          heading={howItWorks.heading}
          subheading={howItWorks.subheading}
        />

        <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {howItWorks.steps.map((step, index) => (
            <li key={step.title} className="relative rounded-2xl border border-line bg-bg p-6">
              <span className="font-display text-3xl font-bold text-accent-soft" aria-hidden>
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-2 font-display text-lg font-semibold text-ink">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
