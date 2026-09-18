import createIntlMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { guardRoute } from "./lib/role-routing";
import { getActiveRoleFromUserId } from "./lib/session";
import { getMiddlewareUserId } from "./lib/supabase/middleware";

const intlMiddleware = createIntlMiddleware(routing);

/**
 * Strips a locale prefix (only present for non-default locales, per
 * `localePrefix: "as-needed"`) so the session guard always reasons about
 * the *bare* app path (e.g. "/w/task-1", not "/en/w/task-1").
 */
function stripLocale(pathname: string): { locale: string; bare: string } {
  for (const locale of routing.locales) {
    if (locale === routing.defaultLocale) continue;
    if (pathname === `/${locale}`) return { locale, bare: "/" };
    if (pathname.startsWith(`/${locale}/`)) {
      return { locale, bare: pathname.slice(locale.length + 1) };
    }
  }
  return { locale: routing.defaultLocale, bare: pathname };
}

/** Re-applies the locale prefix that `stripLocale` removed, for building a redirect target. */
function withLocale(locale: string, bare: string): string {
  if (locale === routing.defaultLocale) return bare;
  return bare === "/" ? `/${locale}` : `/${locale}${bare}`;
}

/**
 * next-intl locale routing + FoumN's session/role guard, per CONTRACT.md's
 * task spec: "next-intl middleware + a session guard that redirects
 * unauthenticated users to /login and routes each role to its home". Runs
 * on the Node.js runtime (not edge) because the role guard needs a real
 * database read (memberships/workers — see src/lib/session.ts), not just
 * the session cookie's presence.
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const { locale, bare } = stripLocale(pathname);

  // Middleware-specific Supabase client (request/response cookies, not
  // next/headers' cookies()) — see src/lib/supabase/middleware.ts's doc
  // comment for why this can't just call src/lib/session.ts's
  // Server-Component-oriented `getActiveRole()`.
  const { userId, response: refreshedResponse } = await getMiddlewareUserId(request);
  const activeRole = await getActiveRoleFromUserId(userId);
  const result = guardRoute(bare, activeRole ? { role: activeRole.role } : null);

  if (result.action === "redirect") {
    const url = request.nextUrl.clone();
    url.pathname = withLocale(locale, result.to);
    const redirectResponse = NextResponse.redirect(url);
    // Carry over any refreshed auth cookies so the redirect doesn't drop
    // a session GoTrue just renewed.
    for (const cookie of refreshedResponse.cookies.getAll()) {
      redirectResponse.cookies.set(cookie);
    }
    return redirectResponse;
  }

  const intlResponse = intlMiddleware(request);
  for (const cookie of refreshedResponse.cookies.getAll()) {
    intlResponse.cookies.set(cookie);
  }
  return intlResponse;
}

export const config = {
  // Skip Next.js internals, static assets, the PWA manifest/service worker
  // and API routes (each api/* route validates its own auth — cron secret,
  // webhook signature, or an authenticated upload — independently, see
  // app/api/**/route.ts).
  matcher: ["/((?!api|_next|sw\\.js|manifest\\.webmanifest|icons|.*\\..*).*)"],
};

// Node.js runtime: the guard needs a real DB read via src/lib/session.ts,
// which the default edge runtime cannot make against packages/db's
// postgres.js connection pool.
export const runtime = "nodejs";
