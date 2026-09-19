import { integrations } from "@/content";
import { InlineIcon } from "./ui/IconTile";

/** "يعمل مع" strip — text wordmarks in pills (no third-party logo assets). */
export function Integrations() {
  return (
    <div className="border-y border-line/70 bg-bg">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-4 py-6 sm:flex-row sm:justify-center sm:gap-6">
        <p className="text-xs font-semibold text-muted">{integrations.label}</p>
        <ul className="flex flex-wrap items-center justify-center gap-2">
          {integrations.items.map((item) => (
            <li
              key={item.name}
              className="inline-flex items-center gap-2 rounded-full border border-line bg-surface py-1.5 pe-4 ps-3 text-sm font-semibold text-ink shadow-sm"
            >
              <InlineIcon icon={item.icon} size={18} className="text-accent" />
              {item.name}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
