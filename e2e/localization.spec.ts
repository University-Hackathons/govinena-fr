import { test, expect, type Page } from "@playwright/test";

const languages = [
  { code: "si", dashboard: "උපකරණ පුවරුව", cropError: "බෝගයක් තෝරන්න.", font: "Noto Sans Sinhala", sample: "සිංහල" },
  { code: "ta", dashboard: "கட்டுப்பாட்டுப் பலகை", cropError: "ஒரு பயிரைத் தேர்ந்தெடுக்கவும்.", font: "Noto Sans Tamil", sample: "தமிழ்" },
  { code: "en", dashboard: "Dashboard", cropError: "Select a crop.", font: "Arial", sample: "English" },
] as const;

async function choose(page: Page, code: string) {
  const selector = page.getByTestId("language-selector");
  await selector.selectOption(code);
  await expect(selector).toBeEnabled();
  await expect(page.locator("html")).toHaveAttribute("lang", code);
}

// Main flow: switch languages on mobile, persist across refresh, validate forms in each language.
test("farmer switches between Sinhala, Tamil and English and the choice persists", async ({ page }) => {
  test.skip(!process.env.E2E_FARMER_EMAIL || !process.env.E2E_FARMER_PASSWORD, "Needs disposable farmer credentials with a completed profile.");
  test.setTimeout(150000);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(process.env.E2E_FARMER_EMAIL!);
  await page.getByLabel("Password", { exact: true }).fill(process.env.E2E_FARMER_PASSWORD!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  const summary = await (await page.request.get("/api/dashboard/summary")).json();

  try {
    for (const language of languages) {
      await page.goto("/dashboard");
      await choose(page, language.code);
      await expect(page.getByRole("heading", { level: 1, name: language.dashboard })).toBeVisible();
      await page.reload();
      await expect(page.getByRole("heading", { level: 1, name: language.dashboard })).toBeVisible();
      await expect(page.getByTestId("language-selector")).toHaveValue(language.code);
      // Counts are identical in every language.
      await expect(page.getByTestId("stat-recommendations")).toHaveText(String(summary.recommendations.total));
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
      if (language.code !== "en") {
        await page.evaluate(() => document.fonts.ready);
        expect(await page.evaluate(([font, sample]) => document.fonts.check(`16px "${font}"`, sample), [language.font, language.sample])).toBe(true);
      }
      await page.goto("/produce/new");
      await page.locator("form button[type=submit]").click();
      await expect(page.getByText(language.cropError).first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    }
  } finally {
    await page.goto("/dashboard");
    await choose(page, "en");
  }
});

test("language API rejects anonymous, cross-origin and unsupported requests", async ({ request, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  expect((await request.put("/api/farmer/profile/language", { headers: { Origin: "https://untrusted.example" }, data: { preferred_language: "si" } })).status()).toBe(403);
  expect((await request.put("/api/farmer/profile/language", { headers: { Origin: origin }, data: { preferred_language: "fr" } })).status()).toBe(422);
  expect((await request.put("/api/farmer/profile/language", { headers: { Origin: origin }, data: { preferred_language: "si", district: "Kandy" } })).status()).toBe(422);
  expect((await request.put("/api/farmer/profile/language", { headers: { Origin: origin }, data: { preferred_language: "ta" } })).status()).toBe(401);
  expect((await request.get("/api/farmer/profile/language")).status()).toBe(405);
});
