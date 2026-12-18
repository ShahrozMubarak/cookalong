import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/ui-stage-01",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("UI Stage 1 — Tokens, Inter Typography, Theme & /dev/ui", () => {
  test("renders /dev/ui in light and dark themes with RecipeVoice ink/white text and no horizontal overflow", async ({
    page,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/dev/ui");
    await expect(page.getByTestId("dev-ui-gallery")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Cookalong Design System" })).toBeVisible();

    // Light mode token checks
    await page.getByRole("button", { name: "Light", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    const lightBodyColor = await page.evaluate(() => getComputedStyle(document.body).color);
    expect(lightBodyColor).toBe("rgb(11, 11, 12)");

    const fontFamily = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    expect(fontFamily).toContain("Inter Variable");

    const lightOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(lightOverflow).toBe(false);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-light.png`),
      fullPage: true,
    });

    // Dark mode toggle & reload persistence (no flash back to light)
    await page.getByRole("button", { name: "Dark", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const darkBodyColor = await page.evaluate(() => getComputedStyle(document.body).color);
    expect(darkBodyColor).toBe("rgb(255, 255, 255)");

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-dark.png`),
      fullPage: true,
    });

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(pageErrors).toEqual([]);
  });
});
