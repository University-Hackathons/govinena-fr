import { test, expect } from "@playwright/test";
import { toSriLankaInput } from "../src/features/produce/schema";

// Main flow: open a recorded recommendation, record a partial outcome, complete it, and compare
// estimated with reported net proceeds; then filter the history list.
test("farmer records a sale outcome and compares it with the estimate", async ({ page }) => {
  test.skip(
    !process.env.E2E_FARMER_EMAIL || !process.env.E2E_FARMER_PASSWORD || process.env.E2E_HISTORY_SEEDED !== "1",
    "Needs disposable farmer credentials and at least one recommendation without a recorded outcome (E2E_HISTORY_SEEDED=1).",
  );
  test.setTimeout(120000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(process.env.E2E_FARMER_EMAIL!);
  await page.getByLabel("Password", { exact: true }).fill(process.env.E2E_FARMER_PASSWORD!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/(dashboard|onboarding)$/);

  await page.goto("/history");
  await page.getByLabel("Outcome", { exact: true }).selectOption("not_recorded");
  await page.getByRole("button", { name: "Apply filters", exact: true }).click();
  const row = page.getByTestId("history-row").first();
  await expect(row.getByText("Outcome not recorded")).toBeVisible();
  await row.getByRole("link").first().click();
  await expect(page).toHaveURL(/\/history\/[0-9a-f-]+$/);
  await expect(page.getByRole("heading", { name: "Record Sale Outcome" })).toBeVisible();

  await page.getByLabel("Actual price per kg (LKR)").fill("210");
  await page.getByRole("button", { name: "Save outcome", exact: true }).click();
  await expect(page.getByText(/Outcome incomplete\. Missing:/)).toBeVisible();
  await expect(page.getByTestId("actual-net")).toHaveText("Not calculable yet");

  await page.getByLabel("Quantity sold (kg)").fill("100000000");
  await page.getByRole("button", { name: "Save outcome", exact: true }).click();
  await expect(page.getByText(/Cannot exceed the batch quantity/)).toBeVisible();

  await page.getByLabel("Sale date and time (Sri Lanka time)").fill(toSriLankaInput(new Date(Date.now() - 3600000).toISOString()));
  await page.getByLabel("Market sold at").selectOption({ index: 1 });
  await page.getByLabel("Quantity sold (kg)").fill("10");
  await page.getByLabel("Actual transport cost (LKR)").fill("100");
  await page.getByRole("button", { name: "Save outcome", exact: true }).click();
  await expect(page.getByText("Sale outcome saved.")).toBeVisible();
  await expect(page.getByText("Outcome recorded").first()).toBeVisible();
  await expect(page.getByTestId("actual-net")).toHaveText(/2,000\.00/);
  await expect(page.getByTestId("difference")).toBeVisible();
  await expect(page.getByRole("list", { name: "Audit trail" }).getByText("Sale outcome updated")).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("actual-net")).toHaveText(/2,000\.00/);

  await page.goto("/history");
  await page.getByLabel("Outcome", { exact: true }).selectOption("complete");
  await page.getByRole("button", { name: "Apply filters", exact: true }).click();
  await expect(page.getByTestId("history-row").first().getByText("Outcome recorded")).toBeVisible();
  await page.getByLabel("From", { exact: true }).fill("2026-12-10");
  await page.getByLabel("To", { exact: true }).fill("2026-12-01");
  await page.getByRole("button", { name: "Apply filters", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("The start date must be on or before the end date.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("decision history APIs reject anonymous, cross-origin and unsupported requests", async ({ request, baseURL }) => {
  const id = "00000000-0000-4000-8000-000000000001";
  const origin = new URL(baseURL!).origin;
  expect((await request.get("/api/decision-history")).status()).toBe(401);
  expect((await request.get(`/api/decision-history/${id}`)).status()).toBe(401);
  expect((await request.put(`/api/decision-history/${id}/outcome`, { headers: { Origin: "https://untrusted.example" }, data: {} })).status()).toBe(403);
  expect((await request.put(`/api/decision-history/${id}/outcome`, { headers: { Origin: origin }, data: { expected_version: null, sold_at: null, market_id: null, market_name_other: null, quantity_sold_kg: null, price_per_kg: "1", transport_cost_lkr: null, other_costs_lkr: null, notes: null } })).status()).toBe(401);
  expect((await request.put(`/api/decision-history/${id}/outcome`, { headers: { Origin: origin }, data: { actual_net_lkr: "1" } })).status()).toBe(422);
  expect((await request.delete(`/api/decision-history/${id}`, { headers: { Origin: origin } })).status()).toBe(405);
  expect((await request.post(`/api/decision-history/${id}/sell`, { headers: { Origin: origin }, data: {} })).status()).toBe(404);
  expect((await request.get("/api/decision-history?date_from=2026-12-10&date_to=2026-12-01")).status()).toBe(422);
});
