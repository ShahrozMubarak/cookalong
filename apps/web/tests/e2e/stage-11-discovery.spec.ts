import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/stage-11",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Stage 11: Discovery, Feed, Explore, Trending & Profiles — Desktop & Mobile", () => {
  test("navigates Explore, Trending, Profile and authenticated Feed without console errors", async ({
    page,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error" && !msg.text().includes("the server responded with a status of 401")) {
        consoleErrors.push(msg.text());
      }
    });

    // Explore -> category links & fridge shortcut
    await page.goto("/explore");
    await expect(page.getByRole("heading", { name: "Explore" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Pakistani" })).toHaveAttribute(
      "href",
      "/search?cuisine=pakistani",
    );
    await expect(page.getByRole("link", { name: "Try fridge search" })).toBeVisible();

    // Trending -> window + filter toggle
    await page.goto("/trending");
    await expect(page.getByRole("heading", { name: "Trending" })).toBeVisible();
    await expect(page.getByText("#1").first()).toBeVisible();
    await page.getByRole("button", { name: "All time" }).click();
    await expect(page.getByRole("button", { name: "All time" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // Public profile -> tabs & guest Follow redirect
    await page.goto("/u/chef_zainab");
    await expect(page.getByRole("heading", { name: "Chef Zainab" })).toBeVisible();
    await page.getByRole("tab", { name: "Cookbooks" }).click();
    await expect(page.getByText("Weeknight Karahi & Comfort")).toBeVisible();

    // Login as seeded viewer via /login -> /feed
    await page.goto("/login");
    await page.getByLabel("Email").fill("viewer@cookalong.test");
    await page.getByLabel("Password").fill("Password123!");
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await page.waitForURL(/\/feed$/);

    // Start a cooking session via client navigation so Continue cooking appears on /feed
    await page.getByRole("link", { name: "Lahori Chicken Karahi" }).first().click();
    await page.waitForURL(/\/r\/lahori-chicken-karahi$/);
    const sessionCreated = page.waitForResponse(
      (r) => r.url().includes("/v1/cooking-sessions") && r.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Start cooking" }).click();
    await page.waitForURL(/\/cook\//);
    await sessionCreated;
    await page.getByRole("button", { name: "Exit" }).click();
    await page.waitForURL(/\/r\/lahori-chicken-karahi$/);
    await page.locator('a[href="/feed"]:visible').first().click();
    await page.waitForURL(/\/feed$/);

    await expect(page.getByRole("heading", { name: "Home Feed" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Continue cooking" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "For you" })).toBeVisible();
    await page.getByRole("button", { name: "Refresh" }).click();
    await expect(page.getByRole("link", { name: "Resume" }).first()).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}.png`),
      fullPage: true,
    });

    expect(consoleErrors).toEqual([]);
  });
});
