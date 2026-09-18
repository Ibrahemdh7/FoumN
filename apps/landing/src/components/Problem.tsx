import { problem } from "@/content";

export function Problem() {
  return (
    <section aria-labelledby="problem-heading" className="border-b border-line bg-bg">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <SectionHeading
          id="problem-heading"
          heading={problem.heading}
          subheading={problem.subheading}
        />

        <div className="mt-10 grid gap-5 sm:grid-cols-3">
          {problem.cards.map((card) => (
            <div key={card.title} className="rounded-2xl border border-line bg-surface p-6">
              <h3 className="font-display text-lg font-semibold text-ink">{card.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{card.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Shared section header — used by every section below the hero so heading
 * scale/spacing stays consistent without repeating classes everywhere. */
export function SectionHeading({
  id,
  heading,
  subheading,
}: {
  id: string;
  heading: string;
  subheading?: string;
}) {
  return (
    <div className="max-w-2xl">
      <h2 id={id} className="font-display text-2xl font-bold text-ink sm:text-3xl">
        {heading}
      </h2>
      {subheading ? <p className="mt-2 text-base text-muted">{subheading}</p> : null}
    </div>
  );
}
