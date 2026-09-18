"use client";

import { useState } from "react";
import { Logo } from "./Logo";
import { nav } from "@/content";

/**
 * Sticky top nav. Below `md` (real 360px-width behaviour, not just a
 * squeeze) the anchor links collapse behind a toggle button so the logo and
 * primary CTA always stay reachable without horizontal scroll.
 */
export function Nav() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <a href="#top" className="flex items-center gap-2 font-display font-semibold text-ink">
          <Logo size={28} />
          <span className="flex items-baseline gap-1.5">
            <span className="text-lg">{nav.wordmarkAr}</span>
            <span className="text-sm text-muted">{nav.wordmarkEn}</span>
          </span>
        </a>

        <nav className="hidden items-center gap-6 md:flex" aria-label="روابط الصفحة">
          {nav.links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-muted transition-colors hover:text-ink"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <a
            href="#waitlist"
            className="hidden min-h-touch items-center rounded-full bg-accent px-5 py-2 text-sm font-semibold text-accent-ink transition-opacity hover:opacity-90 sm:inline-flex"
          >
            {nav.cta}
          </a>
          <button
            type="button"
            className="inline-flex size-10 items-center justify-center rounded-full border border-line text-ink md:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "أغلق القائمة" : "افتح القائمة"}
            onClick={() => setOpen((value) => !value)}
          >
            <MenuIcon open={open} />
          </button>
        </div>
      </div>

      {open ? (
        <nav
          id="mobile-nav"
          aria-label="روابط الصفحة (جوال)"
          className="border-t border-line md:hidden"
        >
          <ul className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-3">
            {nav.links.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-lg px-2 py-2.5 text-sm font-medium text-ink hover:bg-surface-2"
                >
                  {link.label}
                </a>
              </li>
            ))}
            <li>
              <a
                href="#waitlist"
                onClick={() => setOpen(false)}
                className="mt-1 flex min-h-touch items-center justify-center rounded-full bg-accent px-5 py-2 text-sm font-semibold text-accent-ink"
              >
                {nav.cta}
              </a>
            </li>
          </ul>
        </nav>
      ) : null}
    </header>
  );
}

function MenuIcon({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
        <path
          d="M5 5l10 10M15 5L5 15"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
      <path
        d="M3 6h14M3 10h14M3 14h14"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}
