import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

/**
 * Locale-aware `Link`/`redirect`/`usePathname`/`useRouter`, wired to
 * `routing` above so every internal link/redirect in the app automatically
 * carries (or omits, per `localePrefix: "as-needed"`) the right locale
 * prefix. Screens should import these instead of `next/link` /
 * `next/navigation` directly.
 */
export const { Link, redirect, usePathname, useRouter, getPathname } =
  createNavigation(routing);
