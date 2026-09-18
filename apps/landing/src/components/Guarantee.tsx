import { guarantee } from "@/content";
import { SectionHeading } from "./Problem";

export function Guarantee() {
  return (
    <section aria-labelledby="guarantee-heading" className="border-b border-line bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <SectionHeading
          id="guarantee-heading"
          heading={guarantee.heading}
          subheading={guarantee.subheading}
        />

        <div className="mt-10 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="rounded-3xl border border-line bg-bg p-6 sm:p-8">
            <h3 className="font-display text-lg font-bold text-ink">{guarantee.noShow.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">{guarantee.noShow.body}</p>
          </div>

          <div className="overflow-hidden rounded-3xl border border-line">
            <table className="w-full border-collapse text-start text-sm">
              <caption className="border-b border-line bg-surface-2 px-5 py-3 text-start font-display text-sm font-semibold text-ink">
                {guarantee.table.caption}
              </caption>
              <thead>
                <tr className="bg-bg text-xs font-semibold uppercase tracking-wide text-muted">
                  <th scope="col" className="px-5 py-3 text-start">
                    الحالة
                  </th>
                  <th scope="col" className="px-5 py-3 text-start">
                    الرسوم
                  </th>
                </tr>
              </thead>
              <tbody>
                {guarantee.table.rows.map((row) => (
                  <tr key={row.when} className="border-t border-line">
                    <td className="px-5 py-3.5 text-ink">{row.when}</td>
                    <td className="px-5 py-3.5 font-semibold text-ink">{row.fee}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
