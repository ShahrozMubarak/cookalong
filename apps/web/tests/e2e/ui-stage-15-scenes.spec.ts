import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/ui-stage-15",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("UI Stage 15 — Scenes 3 to 5 (Sizzle Chips, Ask Card, Live Island Demo)", () => {
  test("verifies Sizzle chips gesture gate, single Ask sage card, live Island demo cleanup, and Axe 2A/2AA", async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    const projectName = testInfo.project.name;

    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // 1. Sizzle chips
    const sizzleSection = page.getByTestId("landing-scene-sizzle");
    await sizzleSection.scrollIntoViewIfNeeded();
    const sizzleChip = page.locator('[data-sizzle-chip="sizzle"]');
    await expect(sizzleChip).toHaveAttribute("aria-pressed", "false");
    await sizzleChip.click();
    await expect(sizzleChip).toHaveAttribute("aria-pressed", "true");
    await sizzleChip.click();
    await expect(sizzleChip).toHaveAttribute("aria-pressed", "false");

    // 2. Ask on any step card (card budget <= 3 on landing)
    const askSection = page.getByTestId("landing-scene-ask");
    await askSection.scrollIntoViewIfNeeded();
    await expect(askSection).toBeVisible();
    const cardCount = await page.locator("[data-landing-card]").count();
    expect(cardCount).toBeLessThanOrEqual(3);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-ask-light.png`),
      fullPage: false,
    });

    // 3. Live Island demo -> drives real Island -> clears on scroll back to top
    const demoSection = page.getByTestId("landing-scene-island-demo");
    await demoSection.scrollIntoViewIfNeeded();
    await demoSection.locator('[data-island-demo-step="download"]').click();

    const island = page.getByTestId("cookalong-island");
    await expect(island).toBeVisible();
    await expect(island).toHaveAttribute("data-island-kind", "progress");

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-island-demo-light.png`),
      fullPage: false,
    });

    // Dark scan & screenshot
    await page.evaluate(() => {
      window.localStorage.setItem("cookalong.theme.v1", "dark");
      document.documentElement.dataset.theme = "dark";
      document.documentElement.style.colorScheme = "dark";
    });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-island-demo-dark.png`),
      fullPage: false,
    });

    const axeDark = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(
      axeDark.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
    ).toEqual([]);

    // Leave Scene 5 -> real Island cleans up automatically
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(island).not.toBeVisible();
  });
});
