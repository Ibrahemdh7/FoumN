import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Mirror tsconfig's `@/*` → `src/*` so tests can import content/lib the
    // same way components do.
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  test: {
    environment: "node",
    // `app/**` as well as `src/**`: the route handlers live under `app/`,
    // and with `src/**` alone a test file next to a route was collected by
    // nobody — it passed by never running. ⟨`wl-03`⟩ (the store result →
    // HTTP status translation) is tested in
    // `app/api/waitlist/route.test.ts`.
    include: ["src/**/*.test.ts", "app/**/*.test.ts"],
  },
});
