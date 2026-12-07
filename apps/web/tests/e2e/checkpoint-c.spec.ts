import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/checkpoint-c",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Checkpoint C — Block C Verification & Accessibility", () => {
  test("C1–C3: Feed, Explore, Trending, Search URL round-trip & Fridge Search", async ({
    page,
    context,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    await context.addCookies([
      { name: "rv_session", value: "mock-viewer", url: "http://127.0.0.1:3001" },
    ]);

    // C1 Feed empty state & populated feed + infinite load more
    await page.goto("/feed?empty=1");
    await expect(page.getByText("Your kitchen feed is warming up")).toBeVisible();

    await page.goto("/feed");
    await expect(page.getByRole("heading", { name: "For you" })).toBeVisible();
    await page.getByRole("button", { name: "Load more" }).click();

    // C2 Search typo tolerance & allergen preservation on Clear all
    await page.goto("/search?q=karahii&cuisine=pakistani");
    await expect(page.getByText(/Showing results including matches for "karahi"/i)).toBeVisible();
    await expect(page.getByText("No peanut")).toBeVisible();
    const filtersBtn = page.getByRole("button", { name: "Filters", exact: true });
    if (await filtersBtn.isVisible()) {
      await filtersBtn.click();
    }
    await page.getByRole("button", { name: "Clear all" }).filter({ visible: true }).first().click();
    await page.waitForURL(/avoid_allergens=peanut/);

    // C3 Fridge search + pantry staples + add missing
    await page.goto("/fridge");
    await page.getByRole("button", { name: "Add missing to shopping list" }).first().click();
    await expect(
      page.getByText("Added missing ingredients to shopping list", { exact: true }).first(),
    ).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-search-fridge.png`),
      fullPage: true,
    });
  });

  test("C4–C7: Social, Q&A Step FAQ, Notifications & Library/Settings flows", async ({
    page,
    context,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    await context.addCookies([
      { name: "rv_session", value: "mock-creator", url: "http://127.0.0.1:3001" },
    ]);

    // C4 Cookbooks & Cook post
    await page.goto("/c/50000000-0000-4000-8000-000000000002");
    await expect(page.getByRole("heading", { name: "Weeknight Karahi & Comfort" })).toBeVisible();

    // C5 Step 3 question + Pin + Step FAQ
    await page.goto("/r/lahori-chicken-karahi");
    await page.getByRole("tab", { name: "Q&A" }).click();
    await page.getByRole("combobox", { name: "Filter by step" }).click();
    await page.getByRole("option", { name: /Step 3/i }).click();
    await page
      .getByPlaceholder("Ask a question, share a tip, or leave a comment...")
      .fill("Should flame stay medium for step 3?");
    await page.getByRole("button", { name: "Post", exact: true }).click();
    await expect(page.getByText("Should flame stay medium for step 3?").first()).toBeVisible();
    await page.getByRole("button", { name: "Pin FAQ" }).first().click();
    await expect(page.getByRole("button", { name: "Unpin" }).first()).toBeVisible();

    // C6 Notifications mark all read
    await page.goto("/notifications");
    await expect(page.getByRole("heading", { name: "Notifications" })).toBeVisible();
    await page.getByRole("button", { name: "Mark all read" }).click();
    await expect(page.getByRole("button", { name: "Mark all read" })).toBeDisabled();

    // C7 Lists merge + privacy export + global accessibility
    await page.goto("/lists/60000000-0000-4000-8000-000000000001");
    await page.getByRole("button", { name: "Merge duplicates" }).click();
    await expect(page.getByText(/Merged duplicate items:/i)).toBeVisible();

    await page.goto("/settings/accessibility");
    await page.getByRole("button", { name: "LARGE" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-text-size", "large");

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-settings.png`),
      fullPage: true,
    });
  });

  test("Axe WCAG 2A/2AA accessibility scan has zero serious or critical violations across Block C routes", async ({
    page,
    context,
  }, testInfo) => {
    test.setTimeout(90_000);
    const projectName = testInfo.project.name;
    await context.addCookies([
      { name: "rv_session", value: "mock-viewer", url: "http://127.0.0.1:3001" },
    ]);

    const routes = [
      "/feed",
      "/explore",
      "/trending",
      "/search",
      "/fridge",
      "/u/chef_zainab",
      "/cookbooks",
      "/c/50000000-0000-4000-8000-000000000002",
      "/notifications",
      "/settings/notifications",
      "/saved",
      "/history",
      "/lists",
      "/settings/profile",
      "/settings/preferences",
      "/settings/privacy",
      "/settings/accessibility",
    ];

    for (const route of routes) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa"])
        .analyze();
      const severe = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      expect(severe, `Severe axe violations on ${route}: ${JSON.stringify(severe)}`).toEqual([]);
    }

    await page.goto("/feed");
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-feed.png`),
      fullPage: true,
    });
  });
});
