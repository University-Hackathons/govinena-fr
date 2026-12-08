import { test, expect } from "@playwright/test";

// Main flow: an accepted recommendation is monitored, a better verified price arrives,
// the worker proposes a revision, the farmer accepts it, then stops monitoring.
test("farmer starts monitoring, sees a revised recommendation, accepts it and stops", async ({ page }) => {
  test.skip(
    !process.env.E2E_FARMER_EMAIL || !process.env.E2E_FARMER_PASSWORD || !process.env.E2E_MONITOR_RUN_ID,
    "Needs disposable farmer credentials and E2E_MONITOR_RUN_ID: a completed, unrejected run owned by that farmer. Set E2E_MONITOR_EXPECT_REVISION=1 after importing a better verified price for a candidate market.",
  );
  test.setTimeout(180000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(process.env.E2E_FARMER_EMAIL!);
  await page.getByLabel("Password", { exact: true }).fill(process.env.E2E_FARMER_PASSWORD!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/(dashboard|onboarding)$/);

  await page.goto(`/recommendations/${process.env.E2E_MONITOR_RUN_ID}`);
  await page.getByRole("button", { name: "Start monitoring", exact: true }).click();
  await expect(page).toHaveURL(/\/monitoring$/);
  const card = page.getByTestId("monitor-card").first();
  await expect(card.getByText("Monitoring", { exact: true })).toBeVisible();
  await expect(card.getByText("Current recommendation")).toBeVisible();

  await card.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(card.getByText("Paused", { exact: true })).toBeVisible();
  await card.getByRole("button", { name: "Resume", exact: true }).click();
  await expect(card.getByText("Monitoring", { exact: true })).toBeVisible();

  if (process.env.E2E_MONITOR_EXPECT_REVISION === "1") {
    await card.getByRole("button", { name: "Check now", exact: true }).click();
    await expect(async () => {
      await page.reload();
      await expect(page.getByText("Updated recommendation proposed", { exact: true }).first()).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 90000 });
    await expect(card.getByTestId("old-net")).toBeVisible();
    await expect(card.getByTestId("new-net")).toBeVisible();
    await card.getByRole("button", { name: "Accept update", exact: true }).click();
    await expect(card.getByText("Current recommendation (accepted update)")).toBeVisible();
  }

  await card.getByRole("button", { name: "Show timeline", exact: true }).click();
  await expect(card.getByRole("list", { name: "Monitoring timeline" })).toBeVisible();
  await card.getByRole("button", { name: "Stop monitoring", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Stop monitoring", exact: true }).click();
  await expect(page.getByText("Stopped", { exact: true }).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("monitoring APIs reject anonymous, cross-origin and unsupported requests", async ({ request, baseURL }) => {
  const id = "00000000-0000-4000-8000-000000000001";
  const origin = new URL(baseURL!).origin;
  expect((await request.get("/api/monitoring")).status()).toBe(401);
  expect((await request.get(`/api/monitoring/${id}`)).status()).toBe(401);
  expect((await request.post("/api/monitoring", { headers: { Origin: "https://untrusted.example" }, data: { agent_run_id: id } })).status()).toBe(403);
  expect((await request.post(`/api/monitoring/${id}/pause`, { headers: { Origin: origin }, data: { version: 0 } })).status()).toBe(401);
  expect((await request.post(`/api/monitoring/${id}/sell`, { headers: { Origin: origin }, data: {} })).status()).toBe(404);
  expect((await request.post(`/api/monitoring/not-a-uuid/stop`, { headers: { Origin: origin }, data: {} })).status()).toBe(404);
  expect((await request.get("/api/monitoring?status=selling")).status()).toBe(422);
});
