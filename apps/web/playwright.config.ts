import { defineConfig, devices } from "@playwright/test";

/**
 * TODO(M3): flip the golden-path spec's `test.describe.skip` to
 * `test.describe` once M1 (seeded DB + real API routes) and M2 (worker/
 * partner/ops screens off dev-data.ts) land — see FOUMN-SPEC.txt's
 * testing section: "نهاية إلى نهاية (Playwright): سيناريو ذهبي يُشغَّل في
 * CI من الأسبوع الثالث".
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-chrome-worker", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
  },
});
