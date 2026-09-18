import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import withSerwistInit from "@serwist/next";

/**
 * next-intl plugin — points at the request-config module that resolves
 * `locale`/`messages` per request (see src/i18n/request.ts).
 */
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/**
 * Serwist (PWA/service-worker) — the worker app (`(worker)` route group)
 * is the installable PWA target (spec: "تطبيق العامل PWA"). `swSrc` is a
 * single service worker for the whole `@foumn/web` origin (Next.js can't
 * scope a SW build per route group), but its routing (see app/sw.ts) is
 * written to only precache/handle worker-app assets aggressively.
 *
 * @serwist/next does not support Turbopack (Next.js 16's default bundler
 * for both `dev` and `build`) — with Turbopack it silently produces no
 * public/sw.js at all. package.json's `dev`/`build` scripts therefore
 * pass `--webpack` explicitly; do not drop that flag without switching to
 * `@serwist/turbopack` (experimental) or verifying Turbopack support has
 * landed (tracked at github.com/serwist/serwist/issues/54).
 */
const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  // Keep dev fast/predictable; disable the generated worker in dev so hot
  // reload isn't shadowed by a stale cached SW.
  disable: process.env.NODE_ENV === "development",
});

const nextConfig: NextConfig = {
  // A single Docker image runs `apps/web` per CONTRACT.md's "الاستضافة"
  // (hosting) section — standalone output keeps the image to just the
  // traced server bundle.
  output: "standalone",

  // Internal FoumN packages are source-only (no build step, exports point
  // straight at .ts/.tsx — see CONTRACT.md "Workspace layout"), so Next
  // must transpile them itself rather than expecting pre-built JS.
  transpilePackages: ["@foumn/core", "@foumn/db", "@foumn/ui", "@foumn/i18n"],

  experimental: {
    // Server Actions are used for guarded state-writing forms (host
    // dispute, ops manual edits) alongside the typed API route handlers.
    serverActions: {
      bodySizeLimit: "4mb",
    },
  },

  images: {
    // Task/report photos are served from short-lived signed Supabase
    // Storage URLs (see src/lib/upload-queue.ts, app/api/uploads/sign) —
    // no fixed remote host to allow-list at build time beyond the
    // self-hosted Supabase instance's own domain, which is
    // environment-specific (see .env.example SUPABASE_URL).
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
};

export default withSerwist(withNextIntl(nextConfig));
