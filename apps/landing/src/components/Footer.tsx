import { Logo } from "./Logo";
import { footer } from "@/content";

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-ink text-bg">
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="grid gap-10 sm:grid-cols-[1.2fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2">
              <Logo size={28} title={footer.wordmark} />
              <span className="font-display text-lg font-semibold">{footer.wordmark}</span>
            </div>
            <p className="mt-3 max-w-xs text-sm text-bg/70">{footer.tagline}</p>
            <p className="mt-2 text-sm text-bg/70">{footer.pilotNote}</p>
          </div>

          {footer.linkGroups.map((group) => (
            <div key={group.title}>
              <h3 className="text-sm font-semibold text-bg/90">{group.title}</h3>
              <ul className="mt-3 flex flex-col gap-2">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <a
                      href={link.href}
                      className="text-sm text-bg/70 transition-colors hover:text-bg"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-bg/15 pt-6 text-xs text-bg/60 sm:flex-row sm:items-center sm:justify-between">
          <p>{footer.rights(year)}</p>
          <p>{footer.domain}</p>
        </div>
      </div>
    </footer>
  );
}
