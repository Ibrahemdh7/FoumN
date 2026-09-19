"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@foumn/ui";
import { Logo } from "./Logo";
import { IconTile, InlineIcon } from "./ui/IconTile";
import { common, nav } from "@/content";

const SECTION_IDS = nav.links.map((link) => link.href.replace(/^#/, ""));

/** Which anchor section is currently on screen, so its nav link reads as current. */
function useActiveSection(): string | null {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const sections = SECTION_IDS.map((id) => document.getElementById(id)).filter(
      (element): element is HTMLElement => element !== null,
    );
    if (sections.length === 0) return;

    // Latest ratio per section: the link stays highlighted only while its
    // section is actually in the band, and clears between nav sections.
    const ratios = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          ratios.set(entry.target.id, entry.isIntersecting ? entry.intersectionRatio : 0);
        }
        let best: string | null = null;
        let bestRatio = 0;
        for (const [id, ratio] of ratios) {
          if (ratio > bestRatio) {
            best = id;
            bestRatio = ratio;
          }
        }
        setActive(best);
      },
      // A section counts as "current" while it occupies the middle band of the viewport.
      { rootMargin: "-35% 0px -55% 0px", threshold: [0, 0.2, 0.5] },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  return active;
}

/** True once the page has scrolled past the very top (adds the header's edge). */
function useScrolled(): boolean {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return scrolled;
}

/**
 * Sticky, translucent top nav. Below `md` the anchor links collapse behind
 * a toggle (real 360px behaviour) so the logo and the primary CTA always
 * stay reachable without horizontal scroll. The current section's link is
 * highlighted (scroll-spy) and the bottom edge only appears once scrolled.
 */
export function Nav() {
  const [open, setOpen] = useState(false);
  const active = useActiveSection();
  const scrolled = useScrolled();
  const reduceMotion = useReducedMotion();

  return (
    <header
      className={cn(
        "sticky top-0 z-50 border-b bg-bg/80 backdrop-blur-xl transition-[border-color,box-shadow] duration-200",
        scrolled || open ? "border-line/80 shadow-sm" : "border-transparent",
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <a
          href="#top"
          className="flex items-center gap-2.5 rounded-full font-display font-semibold text-ink"
        >
          <Logo size={32} />
          <span className="flex items-baseline gap-1.5">
            <span className="text-lg">{nav.wordmarkAr}</span>
            <span className="text-sm text-muted">{nav.wordmarkEn}</span>
          </span>
        </a>

        <nav className="hidden items-center gap-1 md:flex" aria-label={common.navAria}>
          {nav.links.map((link) => {
            const isActive = active === link.href.replace(/^#/, "");
            return (
              <a
                key={link.href}
                href={link.href}
                aria-current={isActive ? "location" : undefined}
                className={cn(
                  "rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-accent-soft text-accent-text"
                    : "text-muted hover:bg-surface-2 hover:text-ink",
                )}
              >
                {link.label}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <a
            href="#waitlist"
            className="group hidden h-11 items-center gap-2 rounded-full bg-accent pe-4 ps-5 text-sm font-semibold text-accent-ink shadow-sm transition-[background-color,box-shadow] hover:bg-accent-text hover:shadow-md sm:inline-flex"
          >
            {nav.cta}
            <InlineIcon
              icon="ArrowRight"
              size={16}
              className="transition-transform group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
            />
          </a>
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-full border border-line bg-surface text-ink md:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? common.menuClose : common.menuOpen}
            onClick={() => setOpen((value) => !value)}
          >
            <InlineIcon icon={open ? "X" : "List"} size={20} />
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.nav
            key="mobile-nav"
            id="mobile-nav"
            aria-label={common.navMobileAria}
            className="overflow-hidden border-t border-line bg-bg md:hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.2, ease: "easeOut" }}
          >
            <ul className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-3">
              {nav.links.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className="flex min-h-12 items-center gap-3 rounded-xl px-2 py-1.5 text-sm font-medium text-ink hover:bg-surface-2"
                  >
                    <IconTile icon={link.icon} size="sm" />
                    {link.label}
                    <InlineIcon
                      icon="CaretRight"
                      size={16}
                      className="ms-auto text-muted rtl:-scale-x-100"
                    />
                  </a>
                </li>
              ))}
              <li>
                <a
                  href="#waitlist"
                  onClick={() => setOpen(false)}
                  className="mt-2 flex min-h-12 items-center justify-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-accent-ink"
                >
                  {nav.cta}
                  <InlineIcon icon="ArrowRight" size={16} className="rtl:-scale-x-100" />
                </a>
              </li>
            </ul>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
