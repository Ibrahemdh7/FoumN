import { faq } from "@/content";
import { IconTile, InlineIcon } from "./ui/IconTile";
import { Reveal } from "./ui/Reveal";
import { SectionHeading } from "./ui/SectionHeading";

/** Native <details>/<summary> accordion — accessible and keyboard-operable
 * without shipping any client JS for what is, on a marketing page, purely
 * progressive disclosure. Deliberately narrow even at 1440: Q&A reads best
 * in a short measure. */
export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-heading" className="bg-bg">
      <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6 sm:py-24">
        <SectionHeading
          id="faq-heading"
          eyebrow={faq.eyebrow}
          eyebrowIcon="Question"
          heading={faq.heading}
          subheading={faq.subheading}
          align="center"
        />

        <div className="mt-10 flex flex-col gap-3">
          {faq.items.map((item, index) => (
            <Reveal key={item.question} delay={index * 0.05} y={10}>
              <details className="group rounded-2xl border border-line bg-surface shadow-sm transition-[border-color,box-shadow] open:border-accent/50 open:shadow-md">
                <summary className="flex cursor-pointer list-none items-center gap-4 px-4 py-4 font-display text-base font-semibold text-ink sm:px-5">
                  <IconTile icon={item.icon} size="sm" />
                  <span className="flex-1">{item.question}</span>
                  <span
                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-2 text-muted transition-transform duration-200 group-open:rotate-45 group-open:bg-accent-soft group-open:text-accent-text"
                    aria-hidden
                  >
                    <InlineIcon icon="Plus" size={16} />
                  </span>
                </summary>
                <p className="px-4 pb-5 ps-[4.25rem] text-sm leading-relaxed text-muted sm:px-5 sm:ps-[4.5rem]">
                  {item.answer}
                </p>
              </details>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
