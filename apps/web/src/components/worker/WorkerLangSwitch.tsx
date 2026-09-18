"use client";

import { useLocale } from "next-intl";
import { LangSwitch, type Locale } from "@foumn/ui";
import { usePathname, useRouter } from "@/i18n/navigation";

/**
 * Worker app language switch — the only surface with `en`/`ur` alongside
 * `ar` in the MVP (spec §08: "عربي وإنجليزي وأردو للعامل"). Wraps
 * @foumn/ui's presentational LangSwitch with next-intl's locale-aware
 * router so switching languages re-renders the same screen, not just the
 * URL prefix.
 */
export function WorkerLangSwitch() {
  const locale = useLocale() as Locale;
  const router = useRouter();
  const pathname = usePathname();

  return (
    <LangSwitch
      value={locale}
      onChange={(next) => router.replace(pathname, { locale: next })}
    />
  );
}
