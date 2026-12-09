import { test, expect } from "@playwright/test";

// Main flow: a recommendation creates an alert; the header badge shows it, opening it marks it
// read and navigates to the recommendation; preferences persist under Settings.
test("farmer sees an alert badge, opens the linked recommendation and manages preferences", async ({ page }) => {
  test.skip(
    !process.env.E2E_FARMER_EMAIL || !process.env.E2E_FARMER_PASSWORD || process.env.E2E_NOTIFICATIONS_SEEDED !== "1",
    "Needs disposable farmer credentials and at least one unread notification (for example, generate a recommendation first) with E2E_NOTIFICATIONS_SEEDED=1.",
  );
  test.setTimeout(120000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(process.env.E2E_FARMER_EMAIL!);
  await page.getByLabel("Password", { exact: true }).fill(process.env.E2E_FARMER_PASSWORD!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/(dashboard|onboarding)$/);

  const before = await (await page.request.get("/api/notifications/unread-count")).json();
  expect(before.unread_count).toBeGreaterThan(0);
  await expect(page.getByTestId("unread-badge")).toBeVisible();
  await page.getByRole("button", { name: /^Notifications, \d+ unread$/ }).click();
  const first = (await (await page.request.get("/api/notifications?page_size=8")).json()).items[0];
  await page.getByRole("menuitem").filter({ hasText: first.title }).first().click();
  await expect(page).toHaveURL(new RegExp(`${first.link.replace(/[/]/g, "\\/")}$`));
  await expect.poll(async () => (await (await page.request.get("/api/notifications/unread-count")).json()).unread_count).toBe(before.unread_count - (first.read ? 0 : 1));

  await page.goto("/notifications");
  await expect(page.getByRole("heading", { name: "Notifications", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Unread", exact: true }).click();
  await page.getByRole("button", { name: "Mark all read", exact: true }).click();
  await expect(page.getByText("No matching notifications")).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("unread-badge")).toHaveCount(0);

  await page.goto("/settings");
  const box = page.getByRole("checkbox", { name: "Data unavailable" });
  const was = (await box.getAttribute("aria-checked")) === "true";
  await box.click();
  await page.getByLabel("Deadline reminder lead time (hours)").fill("200");
  await page.getByRole("button", { name: "Save preferences", exact: true }).click();
  await expect(page.getByText("Enter at most 168 hours (7 days).")).toBeVisible();
  await page.getByLabel("Deadline reminder lead time (hours)").fill("48");
  await page.getByRole("button", { name: "Save preferences", exact: true }).click();
  await expect(page.getByText("Notification preferences saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Deadline reminder lead time (hours)")).toHaveValue("48");
  await expect(page.getByRole("checkbox", { name: "Data unavailable" })).toHaveAttribute("aria-checked", String(!was));
  await page.getByRole("checkbox", { name: "Data unavailable" }).click();
  await page.getByLabel("Deadline reminder lead time (hours)").fill("24");
  await page.getByRole("button", { name: "Save preferences", exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("notification APIs reject anonymous, cross-origin and unsupported requests", async ({ request, baseURL }) => {
  const id = "00000000-0000-4000-8000-000000000001";
  const origin = new URL(baseURL!).origin;
  expect((await request.get("/api/notifications")).status()).toBe(401);
  expect((await request.get("/api/notifications/unread-count")).status()).toBe(401);
  expect((await request.get("/api/notifications/preferences")).status()).toBe(401);
  expect((await request.post(`/api/notifications/${id}/read`, { headers: { Origin: "https://untrusted.example" } })).status()).toBe(403);
  expect((await request.post("/api/notifications/read-all", { headers: { Origin: origin } })).status()).toBe(401);
  expect((await request.post(`/api/notifications/${id}/delete`, { headers: { Origin: origin } })).status()).toBe(404);
  expect((await request.post("/api/notifications/not-a-uuid/read", { headers: { Origin: origin } })).status()).toBe(404);
  expect((await request.put("/api/notifications/preferences", { headers: { Origin: origin }, data: { sms: true } })).status()).toBe(422);
  expect((await request.get("/api/notifications?category=selling")).status()).toBe(422);
});
