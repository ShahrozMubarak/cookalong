import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/stage-12",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Stage 12: Search & Fridge Search — Desktop & Mobile", () => {
  test("syncs search filters to URL, preserves allergens, saves search, and runs Fridge Search", async ({
    page,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error" && !msg.text().includes("the server responded with a status of 401")) {
        consoleErrors.push(msg.text());
      }
    });

    // Login first so saved search + shopping list addition succeed
    await page.goto("/login");
    await page.getByLabel("Email").fill("viewer@cookalong.test");
    await page.getByLabel("Password").fill("Password123!");
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await page.waitForURL(/\/feed$/);

    // Search with typo + URL round-trip + saved search + allergen badge
    await page.goto("/search?q=karahii&cuisine=pakistani");
    await expect(page.getByText(/Showing results including matches for "karahi"/i)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Lahori Chicken Karahi" })).toBeVisible();
    await expect(page.getByText("No peanut")).toBeVisible();

    await page.getByRole("button", { name: "Save this search" }).click();
    await expect(page.getByText(/Saved searches/i)).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-search.png`),
      fullPage: true,
    });

    // Empty state -> Fridge CTA
    await page.goto("/search?q=zzzzznomatch");
    await expect(page.getByText("No matching recipes")).toBeVisible();
    await page.getByRole("link", { name: "Try fridge search" }).first().click();
    await page.waitForURL(/\/fridge$/);

    // Fridge Search chips, pantry sheet, add missing to shopping list
    await expect(page.getByRole("heading", { name: "What's in your fridge?" })).toBeVisible();
    await page.getByLabel("Ingredients on hand").fill("card");
    await page.getByRole("button", { name: "cardamom", exact: true }).click();
    await page.getByRole("button", { name: "Find recipes" }).click();
    await expect(page.getByRole("heading", { name: "One-Pot Cardamom Masala Chai" })).toBeVisible();

    await page.getByRole("button", { name: "Edit pantry staples" }).click();
    await expect(page.getByRole("dialog", { name: "Pantry staples" })).toBeVisible();
    await page.getByRole("button", { name: "Save pantry staples" }).click();

    await page.getByRole("button", { name: "Add missing to shopping list" }).first().click();
    await expect(
      page.getByText("Added missing ingredients to shopping list", { exact: true }).first(),
    ).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}.png`),
      fullPage: true,
    });

    expect(consoleErrors).toEqual([]);
  });
});
