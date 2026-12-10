import { test, expect, type Page } from "@playwright/test";
import { toSriLankaInput } from "../src/features/produce/schema";

async function choose(page: Page, label: string, value: string | RegExp) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: value, exact: typeof value === "string" }).click();
}

async function noHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

// ---------------------------------------------------------------- public, no credentials

test("landing page has SEO metadata and no development placeholders", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/AgriMarket/);
  const description = await page.locator('meta[name="description"]').getAttribute("content");
  expect(description?.length).toBeGreaterThan(40);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /AgriMarket/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /^https?:\/\/[^/]+\/?$/);
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await expect(page.getByText(/Preview data|Placeholder · Not connected|Preview workspace/)).toHaveCount(0);
});

test("robots.txt and sitemap expose only public pages", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /dashboard");
  expect(robots).toContain("Disallow: /api/");
  expect(robots).toMatch(/Sitemap: https?:\/\/.+\/sitemap\.xml/);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/login</loc>");
  expect(sitemap).not.toMatch(/dashboard|produce|recommendations/);
});

test("security headers are set and the framework is not advertised", async ({ request }) => {
  const response = await request.get("/login");
  const headers = response.headers();
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["x-powered-by"]).toBeUndefined();
});

test("signed-out visitors are redirected from every private page", async ({ request }) => {
  for (const path of ["/dashboard", "/produce", "/recommendations", "/monitoring", "/notifications", "/history", "/settings", "/profile"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(307);
    expect(response.headers()["location"], path).toMatch(/\/login$/);
    expect(response.headers()["cache-control"], path).toContain("no-store");
  }
  const api = await request.get("/api/dashboard/summary");
  expect(api.status()).toBe(401);
});

test("sign-in page is keyboard operable and fits a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/login");
  await expect(page).toHaveTitle(/Sign in/);
  const email = page.getByLabel("Email", { exact: true });
  for (let i = 0; i < 15 && !(await email.evaluate((node) => node === document.activeElement)); i++)
    await page.keyboard.press("Tab");
  await expect(email).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
  await noHorizontalOverflow(page);
  await page.goto("/");
  await noHorizontalOverflow(page);
});

// ---------------------------------------------------------------- complete farmer workflow

test("new farmer: onboarding → produce → recommendation → accept → monitoring → session", async ({ page }) => {
  test.skip(
    !process.env.E2E_NEW_FARMER_EMAIL || !process.env.E2E_NEW_FARMER_PASSWORD || process.env.E2E_COMPARISON_FRESH_PRICES !== "1",
    "Needs a confirmed, disposable account WITHOUT a farmer profile (E2E_NEW_FARMER_EMAIL/PASSWORD), a backend in mock reasoning mode, and fresh prices for tomato at Dambulla (E2E_COMPARISON_FRESH_PRICES=1, e.g. from python -m app.demo.seed).",
  );
  test.setTimeout(240000);
  await page.setViewportSize({ width: 390, height: 844 });

  // Sign in: a brand-new account is sent to onboarding.
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(process.env.E2E_NEW_FARMER_EMAIL!);
  await page.getByLabel("Password", { exact: true }).fill(process.env.E2E_NEW_FARMER_PASSWORD!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  // Private pages stay behind onboarding until the profile exists.
  await page.goto("/produce");
  await expect(page).toHaveURL(/\/onboarding$/);

  await page.getByLabel("Full name *", { exact: true }).fill("E2E Workflow Farmer");
  await choose(page, "District *", "Matale");
  await page.getByLabel("Town or village *", { exact: true }).fill("Dambulla");
  await page.getByRole("button", { name: "Skip optional fields", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await noHorizontalOverflow(page);

  // Produce.
  await page.goto("/produce/new");
  await choose(page, "Crop *", /^Tomato ·/);
  await page.getByLabel("Quantity in kg *", { exact: true }).fill("100");
  const deadline = Date.now() + 86400000;
  await page.getByLabel("Harvest date and time *", { exact: true }).fill(toSriLankaInput(new Date(Date.now() - 3600000).toISOString()));
  await page.getByLabel("Latest acceptable sale date and time *", { exact: true }).fill(toSriLankaInput(new Date(deadline).toISOString()));
  await page.getByRole("button", { name: "Add produce batch", exact: true }).click();
  await expect(page).toHaveURL(/\/produce\/[0-9a-f-]+$/);

  // Recommendation.
  await page.getByRole("link", { name: "Generate Recommendation", exact: true }).click();
  await choose(page, "Candidate market 1 *", "Dambulla Dedicated Economic Centre");
  await page.getByLabel("Comparison vehicle capacity (kg)", { exact: true }).fill("1000");
  await page.getByRole("checkbox", { name: "Explicitly assume no quantity loss for this scenario" }).click();
  await page.getByLabel("Known outbound distance (km) · market 1", { exact: true }).fill("10");
  await page.getByLabel("Known outbound duration (minutes) · market 1", { exact: true }).fill("60");
  await page.getByLabel("Whole-batch transport quote (LKR) · market 1", { exact: true }).fill("700");
  await page.getByLabel("Quote description · market 1", { exact: true }).fill("All-in quote for workflow test");
  await page.getByRole("button", { name: "Generate Recommendation", exact: true }).click();
  await expect(page).toHaveURL(/\/recommendations\/[0-9a-f-]+$/);
  await expect(page.getByText("Recommendation ready", { exact: true })).toBeVisible({ timeout: 60000 });
  const net = await page.getByTestId("recommendation-net").first().textContent();
  await page.getByRole("button", { name: "Accept recommendation", exact: true }).click();
  await expect(page.getByText(/Approval: accepted/)).toBeVisible();

  // Monitoring.
  await page.getByRole("button", { name: "Start monitoring", exact: true }).click();
  await expect(page).toHaveURL(/\/monitoring$/);
  const card = page.getByTestId("monitor-card").first();
  await expect(card.getByText("Monitoring", { exact: true })).toBeVisible();

  // Session persists across reloads; the dashboard reflects the new records.
  await page.reload();
  await expect(page).toHaveURL(/\/monitoring$/);
  await expect(page.getByTestId("monitor-card").first()).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByTestId("stat-monitoring")).toContainText("1");
  expect(net?.trim()).toMatch(/\d/);

  // Stop monitoring, then sign out: private pages redirect again.
  await page.goto("/monitoring");
  await page.getByTestId("monitor-card").first().getByRole("button", { name: "Stop monitoring", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Stop monitoring", exact: true }).click();
  await expect(page.getByText("Stopped", { exact: true }).first()).toBeVisible();
  await page.getByRole("button").filter({ hasText: process.env.E2E_NEW_FARMER_EMAIL! }).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
});
