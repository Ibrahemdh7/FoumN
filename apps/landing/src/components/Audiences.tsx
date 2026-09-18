import { audiences } from "@/content";
import { SectionHeading } from "./Problem";

export function Audiences() {
  return (
    <section
      id="partners"
      aria-labelledby="audiences-heading"
      className="border-b border-line bg-surface"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <SectionHeading id="audiences-heading" heading={audiences.heading} />

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <AudienceCard {...audiences.host} accent="accent" />
          <AudienceCard {...audiences.partner} accent="ink" />
        </div>
      </div>
    </section>
  );
}

function AudienceCard({
  title,
  wants,
  wantsList,
  gets,
  getsList,
  accent,
}: {
  title: string;
  wants: string;
  wantsList: string[];
  gets: string;
  getsList: string[];
  accent: "accent" | "ink";
}) {
  return (
    <div className="rounded-3xl border border-line bg-bg p-6 sm:p-8">
      <h3 className="font-display text-xl font-bold text-ink">{title}</h3>

      <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-muted">{wants}</p>
      <ul className="mt-2 flex flex-col gap-1.5">
        {wantsList.map((item) => (
          <li key={item} className="text-sm text-muted">
            {item}
          </li>
        ))}
      </ul>

      <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-muted">{gets}</p>
      <ul className="mt-2 flex flex-col gap-2">
        {getsList.map((item) => (
          <li key={item} className="flex items-start gap-2.5 text-sm text-ink">
            <span
              className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ${
                accent === "accent" ? "bg-accent-soft text-accent-text" : "bg-surface-2 text-ink"
              }`}
              aria-hidden
            >
              <svg width="11" height="11" viewBox="0 0 11 11" fill="none">
                <path
                  d="M2 5.7l1.8 1.8L9 2.3"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
