import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Middleware-scoped Supabase client + session refresh, per the official
 * `@supabase/ssr` middleware recipe. Distinct from
 * `src/lib/supabase/server.ts`'s `getSupabaseServerClient()`: that one
 * reads/writes cookies through `next/headers`' `cookies()`, which is only
 * available inside the App Router's render/action lifecycle (Server
 * Components, Server Actions, Route Handlers) — NOT inside `middleware.ts`,
 * which runs before that lifecycle starts and only has direct
 * `NextRequest`/`NextResponse` cookie access.
 *
 * Returns the verified user id (via `getUser()`, which revalidates the JWT
 * against GoTrue — never `getSession()`, which just trusts the cookie) and
 * a `response` that already carries any refreshed auth cookies. The caller
 * MUST return this `response` (or a redirect built by cloning its cookies
 * onto the new response) so a refreshed session actually reaches the
 * browser — dropping it silently logs the user out on the next request.
 */
export async function getMiddlewareUserId(
  request: NextRequest,
): Promise<{ userId: string | null; response: NextResponse }> {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
    requireEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet) => {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  const { data, error } = await supabase.auth.getUser();
  return { userId: error || !data.user ? null : data.user.id, response };
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`[auth] ${name} is not set. Copy .env.example to .env and fill it in.`);
  }
  return value;
}
