"use client";

import { cn } from "../lib/cn";
import type { Locale } from "../lib/types";

const LOCALE_LABEL: Record<Locale, string> = {
  ar: "ع",
  en: "EN",
  ur: "اردو",
};

const LOCALES: Locale[] = ["ar", "en", "ur"];

export interface LangSwitchProps {
  value: Locale;
  onChange: (locale: Locale) => void;
  className?: string;
}

/**
 * LangSwitch — ar / en / ur. FoumN's worker app is trilingual (spec:
 * "عربي وإنجليزي وأردو للعامل"); host/partner stay Arabic-only for now
 * but the switch is a shared primitive so that isn't hardcoded here.
 */
export function LangSwitch({ value, onChange, className }: LangSwitchProps) {
  return (
    <div
      role="radiogroup"
      aria-label="اللغة"
      className={cn("inline-flex items-center gap-1 rounded-md border border-line bg-surface p-1", className)}
    >
      {LOCALES.map((locale) => {
        const active = locale === value;
        return (
          <button
            key={locale}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(locale)}
            lang={locale}
            className={cn(
              "min-h-8 rounded-sm px-2.5 py-1 text-sm font-medium",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
              active ? "bg-accent text-accent-ink" : "text-muted hover:text-ink",
            )}
          >
            {LOCALE_LABEL[locale]}
          </button>
        );
      })}
    </div>
  );
}
