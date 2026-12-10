import { test, expect } from "@playwright/test";

// Main flow: a signed-in farmer sees real aggregates (or onboarding) and uses the shortcuts on mobile.
test("farmer dashboard shows real summaries, shortcuts and a usable mobile layout", async ({ page }) => {
  test.skip(!process.env.E2E_FARMER_EMAIL || !process.env.E2E_FARMER_PASSWORD, "Needs disposable farmer credentials.");
  test.setTimeout(90000);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(process.env.E2E_FARMER_EMAIL!);
  await page.getByLabel("Password", { exact: true }).fill(process.env.E2E_FARMER_PASSWORD!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/(dashboard|onboarding)$/);
  await page.goto("/dashboard");

  const summary = await page.request.get("/api/dashboard/summary");
  expect(summary.status()).toBe(200);
  const data = await summary.json();
  await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
  await expect(page.getByText(/placeholder|illustrative|sample row/i)).toHaveCount(0);
  if (!data.has_profile) {
    await expect(page.getByText("Complete your farmer profile")).toBeVisible();
  } else {
    await expect(page.getByTestId("stat-active-produce")).toHaveText(String(data.produce.active_batches));
    await expect(page.getByTestId("stat-recommendations")).toHaveText(String(data.recommendations.total));
    await expect(page.getByTestId("stat-unread-alerts")).toHaveText(String(data.notifications.unread));
    if (data.produce.active_batches === 0 && data.recommendations.total === 0 && data.monitoring.active === 0 && data.outcomes.recorded === 0)
      await expect(page.getByTestId("onboarding")).toBeVisible();
    for (const series of data.price_trends.series.slice(0, 1))
      await expect(page.getByTestId(series.points.length ? "trend-chart" : "trend-empty")).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole("link", { name: "Add produce" }).first().click();
  await expect(page).toHaveURL(/\/produce\/new$/);
  await page.goBack();
  await page.getByRole("link", { name: "Generate recommendation" }).first().click();
  await expect(page).toHaveURL(/\/recommendations\/new$/);
});

test("dashboard API rejects anonymous and unsupported requests", async ({ request }) => {
  expect((await request.get("/api/dashboard/summary")).status()).toBe(401);
  expect((await request.post("/api/dashboard/summary", { data: {} })).status()).toBe(405);
  expect((await request.get("/api/dashboard/other")).status()).toBe(404);
});
