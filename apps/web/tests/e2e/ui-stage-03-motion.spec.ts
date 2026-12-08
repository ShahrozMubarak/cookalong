import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/ui-stage-03",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("UI Stage 3 — Motion System & Reduced Motion Demo", () => {
  test("exercises reveal, morph, FPS overlay, and reduced-motion override without errors", async ({
    page,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/dev/ui");
    await expect(page.getByTestId("motion-demo-section")).toBeVisible();

    // Toggle Morph pill
    const morphPill = page.getByTestId("motion-morph-pill");
    await morphPill.click();
    await expect(morphPill).toContainText("Morph expanded");

    // Toggle FPS overlay
    await page.getByLabel("Show FPS overlay").click();
    await expect(page.getByTestId("dev-fps-overlay")).toBeVisible();
    await expect(page.getByTestId("dev-fps-overlay")).toContainText("FPS");

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-motion-light.png`),
      fullPage: true,
    });

    // Enable Reduce motion preview
    await page.getByLabel("Reduce motion preview").click();
    await expect(page.locator("html")).toHaveAttribute("data-reduced-motion", "true");

    await page.getByRole("button", { name: "Dark", exact: true }).click();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-motion-reduced-dark.png`),
      fullPage: true,
    });

    expect(pageErrors).toEqual([]);
  });
});
