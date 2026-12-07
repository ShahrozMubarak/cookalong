import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/stage-16",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Stage 16 — Studio Shell, Onboard, Overview, Recipes & Settings", () => {
  test("viewer is denied /studio, onboards to creator, and manages overview, recipes & settings", async ({
    page,
    context,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    await context.addCookies([
      { name: "rv_session", value: "mock-viewer", url: "http://127.0.0.1:3001" },
    ]);

    // 1. Viewer cannot access /studio
    await page.goto("/studio");
    await expect(page.getByText("You do not have permission to view this page.")).toBeVisible();

    // 2. Viewer onboards to creator
    await page.goto("/studio/onboard");
    await page.getByLabel("Channel name").fill("Amina's Home Kitchen");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Become a creator" }).click();

    await page.waitForURL(/\/studio$/);
    await expect(page.getByRole("heading", { name: "Creator Studio" })).toBeVisible();

    // Switch analytics window
    await page.getByRole("button", { name: "90d" }).click();
    await expect(page.getByRole("button", { name: "90d" })).toHaveAttribute("aria-pressed", "true");
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-studio-overview.png`),
      fullPage: true,
    });

    // 3. Recipes list filter & duplicate
    await page.goto("/studio/recipes");
    await expect(page.getByRole("heading", { name: "Studio recipes" })).toBeVisible();
    await page.getByRole("button", { name: "draft" }).click();
    await expect(page.getByText(/Smoked Butter Dal/i)).toBeVisible();
    await page.getByRole("button", { name: "All" }).click();
    await page.getByRole("button", { name: "Duplicate" }).first().click();
    await expect(page.getByText(/\(Copy\)/i)).toBeVisible();

    // 4. Studio Settings
    await page.goto("/studio/settings");
    await expect(page.getByRole("heading", { name: "Studio channel settings" })).toBeVisible();
    await page.getByLabel("Auto-approve generated AI images").check();
    await page.getByLabel("Grams for katori").fill("170");
    await page.getByRole("button", { name: "Save Studio settings" }).click();
    await expect(page.getByText("Studio settings saved", { exact: true }).first()).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-studio-settings.png`),
      fullPage: true,
    });

    // 5. New recipe flow (Magic Mode -> ?tab=ai)
    await page.goto("/studio/recipes/new");
    await page.getByLabel("Recipe title").fill("Weekend Keema Pulao");
    await page.getByText("Magic Mode (one voice note)").click();
    await page.getByRole("button", { name: "Create draft" }).click();
    await page.waitForURL(/\/studio\/recipes\/.*\/edit\?tab=ai/);
  });
});
