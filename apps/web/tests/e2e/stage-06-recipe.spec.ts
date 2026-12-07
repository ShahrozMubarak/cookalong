import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/stage-06",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Stage 6: Recipe page (/r/[slug]) — Desktop & Mobile", () => {
  test("renders SSR JSON-LD, tabs, preview audio, scaling, changelog, AI flags, and access states", async ({
    page,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error" && !msg.text().includes("the server responded with a status of 401")) {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/r/lahori-chicken-karahi");
    await expect(page.getByRole("heading", { name: "Lahori Chicken Karahi" })).toBeVisible();

    const jsonLdRaw = await page.locator('script[type="application/ld+json"]').textContent();
    expect(jsonLdRaw).toContain('"@type":"Recipe"');
    expect(jsonLdRaw).toContain("Lahori Chicken Karahi");

    if (projectName === "desktop") {
      await expect(page.getByRole("complementary", { name: "Recipe actions" })).toBeVisible();
    } else {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
    }

    await page.getByRole("button", { name: "Listen to preview" }).click();
    await expect(page.getByText(/Playing preview/i)).toBeVisible();

    await page.getByRole("tab", { name: "Steps" }).click();
    await expect(page.getByRole("link", { name: "Jump into cooking here" }).first()).toBeVisible();

    await page.goto("/r/ai-illustrated-butter-chicken");
    await expect(page.getByText("AI generated").first()).toBeVisible();

    await page.goto("/r/grand-20-step-biryani");
    await page.getByRole("button", { name: "Updated — see what changed" }).click();
    await expect(page.getByRole("heading", { name: "Version history & changelog" })).toBeVisible();
    await expect(page.getByRole("dialog").getByText("Version 3")).toBeVisible();

    await page.goto("/r/private-draft-haleem");
    await expect(page.getByRole("heading", { name: "Private recipe" })).toBeVisible();

    await page.goto("/r/removed-archive-recipe");
    await expect(page.getByRole("heading", { name: "Recipe unavailable" })).toBeVisible();

    await page.goto("/r/desi-sooji-halwa");
    await page.getByRole("tab", { name: "Ingredients" }).click();
    await page.getByRole("button", { name: "Increase servings" }).click();
    await page.getByRole("button", { name: "Metric" }).click();
    await expect(page.getByText(/188 g fine semolina/i)).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}.png`),
      fullPage: true,
    });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
