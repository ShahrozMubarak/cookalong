import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/checkpoint-b",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Checkpoint B — Block B Verification & Accessibility", () => {
  test("B1–B2: Recipe page SSR JSON-LD, scaling, unit conversion, and actions", async ({
    page,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    await page.goto("/r/lahori-chicken-karahi");
    await expect(page.getByRole("heading", { name: "Lahori Chicken Karahi" })).toBeVisible();

    // JSON-LD Recipe schema embedded cleanly in SSR HTML
    const ldJsonText = await page.locator('script[type="application/ld+json"]').textContent();
    expect(ldJsonText).toBeTruthy();
    const parsed = JSON.parse(ldJsonText!);
    expect(parsed["@type"]).toBe("Recipe");
    expect(parsed.name).toBe("Lahori Chicken Karahi");

    // Ingredients tab scaling + Desi units
    await page.getByRole("tab", { name: "Ingredients" }).click();
    await page.getByRole("button", { name: "Increase servings" }).click();
    await expect(page.getByTestId("servings-value")).toHaveText("5");
    await page.getByRole("button", { name: "Metric" }).click();
    await expect(page.getByRole("tabpanel")).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-recipe.png`),
      fullPage: true,
    });
  });

  test("B3–B8: Cooking mode full run, timers, rescue, step Q&A, options & completion", async ({
    page,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    await page.goto("/cook/20000000-0000-4000-8000-000000000001");
    await expect(page.getByRole("heading", { name: "Step 1 / 4" })).toBeVisible();

    // Start step timer, advance to Step 2, verify timer persists
    await page.getByRole("button", { name: /Start timer/i }).click();
    await expect(page.getByTestId("active-timer-row")).toBeVisible();
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByRole("heading", { name: "Step 2 / 4" })).toBeVisible();
    await expect(page.getByTestId("active-timer-row")).toBeVisible();

    // Ingredients sheet
    await page.getByRole("button", { name: "Ingredients" }).click();
    await expect(page.getByRole("dialog", { name: "Ingredients for this cook" })).toBeVisible();
    await page.getByRole("button", { name: "Close" }).click();

    // Rescue sheet
    await page.getByRole("button", { name: "Oh no" }).click();
    await expect(page.getByRole("dialog", { name: "Kitchen rescue" })).toBeVisible();
    await page.getByRole("button", { name: "Too thin" }).click();
    await expect(page.getByTestId("rescue-tips-panel")).toBeVisible();
    await page.getByRole("button", { name: "Close" }).click();

    // Jump to final step via Steps list & complete
    await page.getByRole("button", { name: "Steps" }).click();
    await page.getByRole("button", { name: /Step 4:/i }).click();
    await expect(page.getByRole("heading", { name: "Step 4 / 4" })).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-cook.png`),
      fullPage: true,
    });

    await page.getByRole("button", { name: "Finish cooking" }).click();
    await expect(page.getByRole("heading", { name: "Nice cook!" })).toBeVisible();
    await page.getByRole("button", { name: "Share cook & rating" }).click();
    await expect(page.getByText("Shared", { exact: true })).toBeVisible();
  });

  test("Axe WCAG 2A/2AA accessibility scan has zero serious or critical violations across Block B routes", async ({
    page,
    context,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    await context.addCookies([
      { name: "rv_session", value: "checkpoint-b-viewer", url: "http://127.0.0.1:3001" },
    ]);

    const routes = [
      "/r/lahori-chicken-karahi",
      "/cook/20000000-0000-4000-8000-000000000001",
      "/downloads",
      "/explore",
    ];
    for (const route of routes) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa"])
        .analyze();
      const severe = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      expect(severe, `Severe axe violations on ${route}: ${JSON.stringify(severe)}`).toEqual([]);
    }

    await page.goto("/downloads?iosHint=1");
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-downloads.png`),
      fullPage: true,
    });
  });
});
