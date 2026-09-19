import { cn } from "@foumn/ui";
import { guarantee } from "@/content";
import { Dots } from "./ui/Backdrop";
import { IconTile, InlineIcon } from "./ui/IconTile";
import { Reveal } from "./ui/Reveal";
import { SectionHeading } from "./ui/SectionHeading";
import { ShieldScene } from "./illustrations/ShieldScene";

export function Guarantee() {
  const rows = guarantee.table.rows;
  return (
    <section aria-labelledby="guarantee-heading" className="relative overflow-hidden bg-surface">
      <Dots className="opacity-40" />
      <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
        <SectionHeading
          id="guarantee-heading"
          eyebrow={guarantee.eyebrow}
          eyebrowIcon={guarantee.eyebrowIcon}
          heading={guarantee.heading}
          subheading={guarantee.subheading}
        />

        <div className="mt-12 grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
          <Reveal className="flex flex-col gap-6 rounded-2xl border border-line bg-bg p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="mx-auto w-40 shrink-0 sm:w-44">
              <ShieldScene label={guarantee.noShow.illustrationAria} />
            </div>
            <div>
              <h3 className="font-display text-xl font-bold text-ink">{guarantee.noShow.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{guarantee.noShow.body}</p>
              <ul className="mt-4 flex flex-col gap-2.5">
                {guarantee.noShow.points.map((point) => (
                  <li key={point.label} className="flex items-center gap-2.5 text-sm text-ink">
                    <IconTile icon={point.icon} size="sm" />
                    {point.label}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>

          <Reveal delay={0.1} className="overflow-hidden rounded-2xl border border-line bg-bg">
            <table className="w-full border-collapse text-sm">
              <caption className="flex items-center gap-2 border-b border-line bg-surface-2/70 px-5 py-3.5 text-start font-display text-sm font-bold text-ink">
                <InlineIcon icon={guarantee.ladderIcon} size={20} className="text-accent" />
                {guarantee.table.caption}
              </caption>
              <thead className="sr-only">
                <tr>
                  <th scope="col">{guarantee.table.columns.when}</th>
                  <th scope="col">{guarantee.table.columns.fee}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={row.when} className="border-t border-line first:border-t-0">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <IconTile icon={row.icon} size="sm" tone={row.free ? "accent" : "ink"} />
                        <div className="min-w-0">
                          <p className="font-medium text-ink">{row.when}</p>
                          {/* remaining-safety meter: decorative, the fee text is the signal */}
                          <span aria-hidden className="mt-1.5 flex gap-1">
                            {rows.map((_, bar) => (
                              <span
                                key={bar}
                                className={cn(
                                  "h-1.5 w-6 rounded-full",
                                  bar < rows.length - index ? "bg-accent" : "bg-line",
                                )}
                              />
                            ))}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-end">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap",
                          row.free ? "bg-accent-soft text-accent-text" : "bg-surface-2 text-ink",
                        )}
                      >
                        {row.fee}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
