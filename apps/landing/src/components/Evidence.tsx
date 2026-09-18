import { evidence } from "@/content";
import { SectionHeading } from "./Problem";

/**
 * Stylised before/after report card. No photo assets — the "photos" are
 * drawn as small abstract room illustrations in inline SVG, colour-coded
 * with the same status tokens used across FoumN (muted → done), so a
 * placeholder reads as "messy → tidy" without needing real imagery.
 */
export function Evidence() {
  return (
    <section aria-labelledby="evidence-heading" className="border-b border-line bg-bg">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <SectionHeading
          id="evidence-heading"
          heading={evidence.heading}
          subheading={evidence.subheading}
        />

        <div className="mt-10 overflow-hidden rounded-3xl border border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-2 px-6 py-4">
            <span className="font-display text-sm font-semibold text-ink">
              {evidence.reportLabel}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-status-done-soft px-2.5 py-1 text-xs font-semibold text-status-done-text">
              <span className="size-1.5 rounded-full bg-status-done" aria-hidden />
              مكتملة
            </span>
          </div>

          <div className="grid gap-6 p-6 lg:grid-cols-[1.3fr_1fr] lg:p-8">
            {/* Before / after photo cards */}
            <div className="grid grid-cols-2 gap-4">
              <RoomPlaceholder variant="before" label={evidence.before} />
              <RoomPlaceholder variant="after" label={evidence.after} />
            </div>

            {/* Checklist + kit + invoice */}
            <div className="flex flex-col gap-4">
              <ul className="flex flex-col gap-2" aria-label="قائمة التحقق">
                {evidence.checklist.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-2.5 rounded-xl border border-line bg-bg px-3 py-2.5 text-sm text-ink"
                  >
                    <CheckSquare />
                    {item}
                  </li>
                ))}
              </ul>

              <div className="flex items-center gap-3 rounded-xl border border-kit/30 bg-kit-soft px-3 py-2.5">
                <KitIcon />
                <span className="text-sm font-medium text-kit-text">{evidence.kitLabel}</span>
              </div>

              <div className="mt-auto flex items-center justify-between gap-3 rounded-xl border border-line-strong border-dashed bg-bg px-3 py-3">
                <div className="flex items-center gap-2.5">
                  <ReceiptIcon />
                  <div>
                    <p className="text-xs font-semibold text-muted">{evidence.invoiceLabel}</p>
                    <p className="text-sm text-ink">{evidence.invoiceLine}</p>
                  </div>
                </div>
                <span className="font-display text-base font-bold text-ink">
                  {evidence.invoiceAmount}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function RoomPlaceholder({ variant, label }: { variant: "before" | "after"; label: string }) {
  const isAfter = variant === "after";
  return (
    <div className="overflow-hidden rounded-2xl border border-line">
      <svg
        viewBox="0 0 160 120"
        className="block w-full"
        role="img"
        aria-label={isAfter ? "توضيح غرفة بعد التنظيف" : "توضيح غرفة قبل التنظيف"}
      >
        <rect width="160" height="120" fill={isAfter ? "var(--fn-surface-2)" : "var(--fn-line)"} />
        {/* window */}
        <rect
          x="112"
          y="14"
          width="34"
          height="26"
          rx="2"
          fill={isAfter ? "var(--fn-accent-soft)" : "var(--fn-surface)"}
        />
        <line x1="129" y1="14" x2="129" y2="40" stroke="var(--fn-line-strong)" strokeWidth="1.5" />
        {/* bed / sofa */}
        <rect
          x="14"
          y={isAfter ? 58 : 62}
          width={isAfter ? 76 : 70}
          height="30"
          rx="4"
          fill="var(--fn-surface)"
          stroke="var(--fn-line-strong)"
          strokeWidth={isAfter ? 1 : 1.5}
          transform={isAfter ? undefined : "rotate(-2 49 77)"}
        />
        {isAfter ? (
          <rect x="20" y="64" width="64" height="8" rx="4" fill="var(--fn-accent-soft)" />
        ) : (
          <>
            <rect
              x="26"
              y="70"
              width="34"
              height="7"
              rx="3.5"
              fill="var(--fn-line-strong)"
              transform="rotate(3 43 73)"
            />
            <circle cx="100" cy="98" r="3" fill="var(--fn-status-needs-attention)" />
          </>
        )}
        {/* floor line */}
        <line x1="0" y1="104" x2="160" y2="104" stroke="var(--fn-line-strong)" strokeWidth="1" />
        {isAfter ? <circle cx="140" cy="98" r="4" fill="var(--fn-accent)" /> : null}
      </svg>
      <p
        className={`px-3 py-2 text-center text-xs font-semibold ${
          isAfter ? "bg-status-done-soft text-status-done-text" : "bg-surface-2 text-muted"
        }`}
      >
        {label}
      </p>
    </div>
  );
}

function CheckSquare() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden className="shrink-0">
      <rect width="18" height="18" rx="5" fill="var(--fn-status-done-soft)" />
      <path
        d="M5 9.3l2.4 2.4L13 6.2"
        stroke="var(--fn-status-done-text)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function KitIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden className="shrink-0">
      <rect
        x="2"
        y="7"
        width="18"
        height="12"
        rx="2"
        fill="var(--fn-kit-soft)"
        stroke="var(--fn-kit)"
        strokeWidth="1.3"
      />
      <path
        d="M7 7V5.5A2.5 2.5 0 0 1 9.5 3h3A2.5 2.5 0 0 1 15 5.5V7"
        stroke="var(--fn-kit)"
        strokeWidth="1.3"
      />
      <line x1="2" y1="12" x2="20" y2="12" stroke="var(--fn-kit)" strokeWidth="1.3" />
    </svg>
  );
}

function ReceiptIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden className="shrink-0">
      <path
        d="M5 2h10v16l-2-1.3L11 18l-2-1.3L7 18l-2-1.3V2Z"
        fill="var(--fn-surface)"
        stroke="var(--fn-line-strong)"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <line x1="7.5" y1="6" x2="12.5" y2="6" stroke="var(--fn-line-strong)" strokeWidth="1" />
      <line x1="7.5" y1="9" x2="12.5" y2="9" stroke="var(--fn-line-strong)" strokeWidth="1" />
      <line x1="7.5" y1="12" x2="10.5" y2="12" stroke="var(--fn-line-strong)" strokeWidth="1" />
    </svg>
  );
}
