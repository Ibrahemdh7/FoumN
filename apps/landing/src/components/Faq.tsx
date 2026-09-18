import { faq } from "@/content";
import { SectionHeading } from "./Problem";

/** Native <details>/<summary> accordion — accessible and keyboard-operable
 * without shipping any client JS for what is, on a marketing page, purely
 * progressive disclosure. */
export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-heading" className="border-b border-line bg-bg">
      <div className="mx-auto max-w-3xl px-4 py-16 sm:py-20">
        <SectionHeading id="faq-heading" heading={faq.heading} />

        <div className="mt-8 flex flex-col gap-3">
          {faq.items.map((item) => (
            <details
              key={item.question}
              className="group rounded-2xl border border-line bg-surface open:border-accent"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-display text-base font-semibold text-ink marker:content-none">
                {item.question}
                <span
                  className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-2 text-muted transition-transform group-open:rotate-45"
                  aria-hidden
                >
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <path
                      d="M6 1v10M1 6h10"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </summary>
              <p className="px-5 pb-4 text-sm leading-relaxed text-muted">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
