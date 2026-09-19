import { Logo } from "./Logo";
import { InlineIcon } from "./ui/IconTile";
import { footer } from "@/content";

/** Solid ink, no motion, no pattern — the page's resting point. In dark
 * mode the ink token turns pale, so the footer flips to a bordered surface
 * to stay "the dark strip at the bottom" in both schemes. */
export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-ink text-bg dark:border-t dark:border-line dark:bg-surface dark:text-ink">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 sm:grid-cols-[1.3fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2.5">
              <Logo size={32} title={footer.wordmark} />
              <span className="font-display text-lg font-semibold">{footer.wordmark}</span>
            </div>
            <p className="mt-3 max-w-xs text-sm text-bg/70 dark:text-muted">{footer.tagline}</p>
            <p className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-bg/20 px-3 py-1 text-xs text-bg/80 dark:border-line dark:text-muted">
              <InlineIcon icon={footer.pilotIcon} size={14} />
              {footer.pilotNote}
            </p>
          </div>

          {footer.linkGroups.map((group) => (
            <div key={group.title}>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-bg/90 dark:text-ink">
                <InlineIcon icon={group.icon} size={16} />
                {group.title}
              </h3>
              <ul className="mt-3 flex flex-col gap-2">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <a
                      href={link.href}
                      className="inline-flex items-center gap-2 text-sm text-bg/70 transition-colors hover:text-bg dark:text-muted dark:hover:text-ink"
                    >
                      <InlineIcon icon={link.icon} size={14} />
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-bg/15 pt-6 text-xs text-bg/60 sm:flex-row sm:items-center sm:justify-between dark:border-line dark:text-muted">
          <p>{footer.rights(year)}</p>
          <p dir="ltr" className="text-start sm:text-end">
            {footer.domain}
          </p>
        </div>
      </div>
    </footer>
  );
}
