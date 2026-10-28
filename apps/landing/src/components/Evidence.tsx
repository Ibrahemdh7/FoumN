import { ProgressBar, StatusBadge } from "@foumn/ui";
import { evidence } from "@/content";
import { Glow } from "./ui/Backdrop";
import { DeviceFrame } from "./ui/DeviceFrame";
import { IconTile, InlineIcon } from "./ui/IconTile";
import { Reveal } from "./ui/Reveal";
import { SectionHeading } from "./ui/SectionHeading";
import { RoomScene } from "./illustrations/RoomScene";
import { KitScene } from "./illustrations/PricingScenes";

/**
 * The photo report as the host actually receives it: on their phone, from
 * a WhatsApp link. Product pieces (StatusBadge, ProgressBar) are the shared
 * @foumn/ui components; everything photographic is drawn.
 */
export function Evidence() {
  return (
    <section aria-labelledby="evidence-heading" className="relative overflow-hidden bg-bg">
      <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
        <div className="grid gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-10">
          <div>
            <SectionHeading
              id="evidence-heading"
              eyebrow={evidence.eyebrow}
              eyebrowIcon="Camera"
              heading={evidence.heading}
              subheading={evidence.subheading}
            />
            <ul className="mt-10 flex flex-col gap-6">
              {evidence.benefits.map((benefit, index) => (
                <Reveal as="li" key={benefit.title} delay={index * 0.1} className="flex gap-4">
                  <IconTile icon={benefit.icon} size="md" />
                  <div>
                    <h3 className="font-display text-lg font-bold text-ink">{benefit.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{benefit.body}</p>
                  </div>
                </Reveal>
              ))}
            </ul>
          </div>

          <Reveal y={28} className="relative lg:order-first">
            <Glow className="start-1/2 top-1/2 h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 opacity-80 rtl:translate-x-1/2" />
            <div className="relative">
              <ReportMockup />
              {/* WhatsApp notification hovering over the phone */}
              <div className="absolute -top-10 end-0 z-20 w-[min(17rem,62%)] animate-float sm:-top-4 sm:-end-6">
                <div className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-3 shadow-lg">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-status-done-soft text-status-done-text">
                    <InlineIcon icon={evidence.notification.icon} size={20} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold text-muted">
                        {evidence.notification.title}
                      </p>
                      <span className="text-[10px] text-muted">{evidence.notification.time}</span>
                    </div>
                    <p className="text-xs font-medium text-ink">{evidence.notification.body}</p>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function ReportMockup() {
  const total = evidence.checklist.length;
  return (
    <DeviceFrame label={evidence.phoneAria}>
      <div className="px-4 pb-5 pt-9 text-start">
        <p className="text-[11px] text-muted">{evidence.reportUnit}</p>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p className="font-display text-sm font-bold text-ink">{evidence.reportLabel}</p>
          <StatusBadge status="completed" />
        </div>

        <p className="mt-4 text-[11px] font-semibold text-muted">{evidence.photosLabel}</p>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          <PhotoTile label={evidence.before} tone="muted">
            <RoomScene variant="before" label={evidence.beforeAlt} />
          </PhotoTile>
          <PhotoTile label={evidence.after} tone="done">
            <RoomScene variant="after" label={evidence.afterAlt} />
          </PhotoTile>
        </div>

        {/* ProgressBar renders the label + "4 / 4" count itself — no separate header row. */}
        <ProgressBar label={evidence.checklistLabel} value={total} max={total} className="mt-4" />
        <ul className="mt-2 flex flex-col gap-1.5">
          {evidence.checklist.map((item, index) => (
            <Reveal
              as="li"
              key={item.label}
              delay={0.2 + index * 0.12}
              y={6}
              className="flex items-center gap-2 rounded-sm bg-surface px-2.5 py-2 text-xs text-ink shadow-sm"
            >
              <span className="flex size-5 shrink-0 items-center justify-center rounded-sm bg-status-done-soft text-status-done-text">
                <InlineIcon icon="Check" size={12} />
              </span>
              <InlineIcon icon={item.icon} size={16} className="text-accent" />
              <span className="truncate">{item.label}</span>
            </Reveal>
          ))}
        </ul>

        <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-kit/30 bg-kit-soft px-2.5 py-2">
          <span className="size-9 shrink-0 overflow-hidden rounded-sm bg-surface/70">
            <KitScene label={evidence.kitLabel} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-kit-text">{evidence.kitLabel}</p>
            <p className="text-[10px] text-kit-text/80">{evidence.kitSub}</p>
          </div>
          <InlineIcon icon={evidence.kitIcon} size={18} className="ms-auto text-kit-text" />
        </div>

        <div className="mt-2.5 flex items-center gap-2.5 rounded-xl border border-dashed border-line-strong bg-surface px-2.5 py-2">
          <span
            role="img"
            aria-label={evidence.qrAria}
            className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-surface-2 text-ink"
          >
            <InlineIcon icon={evidence.invoiceIcon} size={24} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold text-muted">{evidence.invoiceLabel}</p>
            <p className="truncate text-xs text-ink">{evidence.invoiceLine}</p>
          </div>
          <span className="font-display text-sm font-bold text-ink">{evidence.invoiceAmount}</span>
        </div>
      </div>
    </DeviceFrame>
  );
}

function PhotoTile({
  label,
  tone,
  children,
}: {
  label: string;
  tone: "muted" | "done";
  children: React.ReactNode;
}) {
  return (
    <figure className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="aspect-[4/3]">{children}</div>
      <figcaption
        className={
          tone === "done"
            ? "bg-status-done-soft px-2 py-1 text-center text-[11px] font-semibold text-status-done-text"
            : "bg-surface-2 px-2 py-1 text-center text-[11px] font-semibold text-muted"
        }
      >
        {label}
      </figcaption>
    </figure>
  );
}
