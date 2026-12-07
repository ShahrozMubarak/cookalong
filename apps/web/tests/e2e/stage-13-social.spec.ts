import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/stage-13",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Stage 13: Social Actions & Cookbooks — Desktop & Mobile", () => {
  test("views public cookbook, manages cookbooks with reorder, and posts cook note", async ({
    page,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error" && !msg.text().includes("the server responded with a status of 401")) {
        consoleErrors.push(msg.text());
      }
    });

    // Public cookbook
    await page.goto("/c/50000000-0000-4000-8000-000000000002");
    await expect(page.getByRole("heading", { name: "Weeknight Karahi & Comfort" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Lahori Chicken Karahi" })).toBeVisible();

    // Login as viewer
    await page.goto("/login");
    await page.getByLabel("Email").fill("viewer@cookalong.test");
    await page.getByLabel("Password").fill("Password123!");
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await page.waitForURL(/\/feed$/);

    // Navigate via SPA to /cookbooks
    await page.goto("/cookbooks");
    await expect(page.getByRole("heading", { name: "Cookbooks" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Weeknight Favorites" })).toBeVisible();

    // Create a cookbook and open detail via client link
    await page.getByRole("button", { name: "New cookbook" }).click();
    const dialog = page.getByRole("dialog", { name: "Create cookbook" });
    await dialog.getByLabel("Title").fill("Eid Dinner Menu");
    await dialog.getByLabel("Visibility").selectOption("public");
    await dialog.getByRole("button", { name: "New cookbook" }).click();

    await page.getByRole("link", { name: "Eid Dinner Menu" }).click();
    await page.waitForURL(/\/cookbooks\//);
    await expect(page.getByRole("heading", { name: "Eid Dinner Menu" })).toBeVisible();

    // Add 2 recipes and reorder
    await page.getByRole("button", { name: "Add recipes" }).first().click();
    const addDialog = page.getByRole("dialog", { name: "Add recipes" });
    await addDialog.getByRole("button", { name: "Add", exact: true }).first().click();
    await page.getByRole("button", { name: "Add recipes" }).first().click();
    await page.getByRole("dialog", { name: "Add recipes" }).getByRole("button", { name: "Add", exact: true }).first().click();

    await page.getByRole("button", { name: /^Move down / }).first().click();
    await page.getByRole("button", { name: "Share link" }).click();
    await expect(page.getByText("Cookbook link copied").first()).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-cookbook.png`),
      fullPage: true,
    });

    // Recipe page Cooked it composer
    await page.goto("/r/lahori-chicken-karahi");
    await page.getByRole("tab", { name: "Cooked it" }).click();
    await page.getByPlaceholder("How did it turn out? Share tips or variations...").fill("Silky gravy!");
    await page.getByRole("button", { name: "Share cook post" }).click();
    await expect(page.getByText("Silky gravy!")).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}.png`),
      fullPage: true,
    });

    expect(consoleErrors).toEqual([]);
  });
});
