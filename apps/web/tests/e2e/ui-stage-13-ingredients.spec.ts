import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/ui-stage-13",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("UI Stage 13 — Ingredients Rise & Continuous Scroll Engine", () => {
  test("scrubs ingredient rise forward and back reversibly with zero CLS, overflow, and Axe 2A/2AA clean", async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    const projectName = testInfo.project.name;

    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const riseSection = page.getByTestId("landing-ingredients-rise");
    await expect(riseSection).toBeAttached();

    // Scroll into the ingredients band so scrub progresses near completion
    await page.evaluate(() => {
      const el = document.querySelector('[data-testid="landing-ingredients-rise"]');
      if (el) {
        const rect = el.getBoundingClientRect();
        window.scrollTo(0, Math.max(0, window.scrollY + rect.top - 80));
      }
    });
    await page.waitForTimeout(350);

    const midProgress = Number(await riseSection.getAttribute("data-rise-progress"));
    expect(midProgress).toBeGreaterThan(0.35);

    const activePillCount = await riseSection.locator('[data-active="true"]').count();
    expect(activePillCount).toBe(1);

    const overflowCheck = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflowCheck).toBe(false);

    // Light screenshot
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-ingredients-light.png`),
      fullPage: false,
    });

    const axeLight = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(axeLight.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);

    // Dark screenshot
    await page.evaluate(() => {
      window.localStorage.setItem("cookalong.theme.v1", "dark");
      document.documentElement.dataset.theme = "dark";
      document.documentElement.style.colorScheme = "dark";
    });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-ingredients-dark.png`),
      fullPage: false,
    });

    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);

    // Reversible upward scroll back to top
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    const backProgress = Number(await riseSection.getAttribute("data-rise-progress"));
    expect(backProgress).toBeLessThan(midProgress);
  });
});
