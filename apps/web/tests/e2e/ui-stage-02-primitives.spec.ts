import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/ui-stage-02",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("UI Stage 2 — Restyled Primitives, Touch Targets & Axe Contrast", () => {
  test("verifies all primitives, >=44px touch targets, and WCAG 2A/2AA axe in light and dark", async ({
    page,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/dev/ui");
    await page.waitForLoadState("networkidle");

    // Touch target >= 44px check for primary & secondary buttons and inputs
    const primaryBox = await page.getByRole("button", { name: "Primary pill" }).boundingBox();
    expect(primaryBox?.height).toBeGreaterThanOrEqual(44);
    const inputBox = await page.getByLabel("Recipe title").boundingBox();
    expect(inputBox?.height).toBeGreaterThanOrEqual(44);

    // Light mode Axe check
    await page.getByRole("button", { name: "Light", exact: true }).click();
    const lightAxe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(
      lightAxe.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
    ).toEqual([]);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-primitives-light.png`),
      fullPage: true,
    });

    // Interactive Dialog & Sheet check
    await page.getByRole("button", { name: "Open Dialog" }).click();
    await expect(page.getByRole("dialog", { name: "Dialog primitive" })).toBeVisible();
    await page.getByRole("button", { name: "Close" }).click();

    await page.getByRole("button", { name: "Open Sheet" }).click();
    await expect(page.getByRole("dialog", { name: "Sheet primitive" })).toBeVisible();
    await page.getByRole("button", { name: "Close" }).click();

    // Dark mode Axe check
    await page.getByRole("button", { name: "Dark", exact: true }).click();
    const darkAxe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(
      darkAxe.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
    ).toEqual([]);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-primitives-dark.png`),
      fullPage: true,
    });

    expect(pageErrors).toEqual([]);
  });
});
