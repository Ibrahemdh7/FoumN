import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Standalone output so a future Docker image can copy just the traced
  // server bundle (same pattern as apps/web's Dockerfile — this app isn't
  // wired into that Dockerfile yet, see apps/landing/README.md).
  output: "standalone",

  // @foumn/ui is source-only (exports point straight at .tsx — see
  // CONTRACT.md "Workspace layout"), so Next must transpile it itself.
  transpilePackages: ["@foumn/ui"],

  // Pure marketing content — every page below can render at build time.
  // The one exception, POST /api/waitlist, is a route handler and is
  // unaffected by this: it always runs dynamically regardless of the
  // rendering mode of the pages that call it.
  reactStrictMode: true,
};

export default nextConfig;
