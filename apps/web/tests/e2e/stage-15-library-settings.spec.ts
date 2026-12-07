import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/stage-15",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Stage 15: Library & Settings Pages — Desktop & Mobile", () => {
  test("verifies saved, history, shopping list merge, and all settings pages", async ({
    page,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error" && !msg.text().includes("the server responded with a status of 401")) {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto("/login");
    await page.getByLabel("Email").fill("viewer@cookalong.test");
    await page.getByLabel("Password").fill("Password123!");
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await page.waitForURL(/\/feed$/);

    // /saved
    await page.goto("/saved");
    await expect(page.getByRole("heading", { name: "Saved recipes" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "One-Pot Cardamom Masala Chai" })).toBeVisible();

    // /history
    await page.goto("/history");
    await expect(page.getByRole("heading", { name: "Cooking history" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Cook again" }).first()).toBeVisible();

    // /lists -> detail -> merge duplicates
    await page.goto("/lists");
    await expect(page.getByRole("heading", { name: "Shopping lists" })).toBeVisible();
    await page.getByRole("link", { name: "Weekly Groceries" }).click();
    await page.waitForURL(/\/lists\/60000000/);
    await page.getByRole("button", { name: "Merge duplicates" }).click();
    await expect(page.getByText(/Merged duplicate items:/i)).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-lists.png`),
      fullPage: true,
    });

    // /settings/profile & /settings/preferences & /settings/privacy & /settings/accessibility
    await page.goto("/settings/profile");
    await expect(page.getByRole("heading", { name: "Profile settings" })).toBeVisible();

    await page.goto("/settings/preferences");
    await expect(page.getByRole("heading", { name: "Cooking preferences" })).toBeVisible();
    await page.getByRole("button", { name: "Save preferences" }).click();
    await expect(page.getByText("Preferences updated")).toBeVisible();

    await page.goto("/settings/privacy");
    await page.getByRole("button", { name: "Export my data" }).click();
    await expect(page.getByText("Export ready")).toBeVisible();

    await page.goto("/settings/accessibility");
    await page.getByRole("button", { name: "XL" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-text-size", "xl");

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}.png`),
      fullPage: true,
    });

    expect(consoleErrors).toEqual([]);
  });
});
