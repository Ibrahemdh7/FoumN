import { test, expect } from "@playwright/test";

/**
 * The golden scenario — FOUMN-SPEC.txt §07 "الاختبار": "نهاية إلى نهاية
 * (Playwright): سيناريو ذهبي يُشغَّل في CI من الأسبوع الثالث: مضيف يربط
 * تقويماً → مهمة → الشريك يقبل ويعيّن → «في الطريق» → عامل ينفّذ بالصور
 * من عرض جوال → اعتماد → فاتورة → تحويل."
 *
 * TODO(M3): un-skip once there is a seeded Postgres instance + real
 * (non-dev-data.ts) API routes to drive this against in CI — apps/web
 * alone cannot own the seed data or the other packages' M1 work this
 * depends on (iCal sync, the turnover/dispatch engine, billing). Keep
 * this file's steps in lock-step with whatever `packages/db`'s seed
 * script and `packages/core`'s pure logic actually produce once M1 lands.
 */
test.describe.skip("Golden path: host calendar link -> task -> billed", () => {
  test("host links an iCal calendar and sees the confirmed-block review", async ({ page }) => {
    await page.goto("/login");
    // TODO(M3): OTP sign-in as a seeded host (dev-console SMS adapter
    // prints the code to the server log — see src/lib/sms/gateway.ts).
    await page.getByLabel(/رقم الجوال/).fill("+966500000001");
    await page.getByRole("button", { name: /أرسل الرمز/ }).click();
    await page.getByLabel(/رمز التحقق/).fill("000000");
    await page.getByRole("button", { name: /تحقق/ }).click();

    await expect(page).toHaveURL("/");
    await page.goto("/properties/prop-3");
    // TODO(M3): paste a real Gathern/Airbnb iCal URL fixture (see
    // packages/core's parser test fixtures) and assert "متصل" appears,
    // then confirm any pending block.
  });

  test("partner accepts the resulting offer and assigns a worker", async ({ page }) => {
    await page.goto("/partner");
    // TODO(M3): sign in as the seeded partner_admin, accept the offer
    // created by the previous step (or its own seeded fixture task),
    // assign it to a seeded worker, and assert it moves to "مقبولة".
  });

  test("worker executes the task with photos over a throttled connection", async ({
    page,
    context,
  }) => {
    // Spec's manual QA note ("جلسة مع عامل حقيقي... شبكة ضعيفة") is a
    // real-device test, but the *photo-queue-survives-a-drop* behaviour
    // is exactly what this automated step should cover: throttle/offline
    // mid-task, confirm "بانتظار الرفع" still lets "إنهاء" complete.
    await context.route("**/api/uploads/sign", (route) => route.abort());

    await page.goto("/w");
    await page.getByText(/شقة 3/).click();
    await page.getByRole("button", { name: /في الطريق/ }).click();
    await page.getByRole("button", { name: /وصلت/ }).click();
    // TODO(M3): drive the file input for "before" photos with a fixture
    // image, walk the checklist, linen, kit and "after" photos, then
    // assert "إنهاء" succeeds and the task shows "بانتظار الرفع" — the
    // upload queue must retry once `context.unroute` restores the route.
  });

  test("host sees the completed report and it auto-verifies, billing resumes", async ({
    page,
  }) => {
    await page.goto("/tasks/FN-2418");
    // TODO(M3): assert before/after photos render, checklist is 100%,
    // and (absent a dispute) the task auto-verifies after the next
    // check-in per spec U6, producing a billed invoice line and, on the
    // following Monday's payout run, a partner_payouts row.
  });
});
