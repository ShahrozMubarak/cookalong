import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/stage-17",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Stage 17 — Recipe Builder, Cues, Preview & Publish", () => {
  test("creator edits details, parses ingredients, attaches SFX cue, previews & publishes v1->v2", async ({
    page,
    context,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    await context.addCookies([
      { name: "rv_session", value: "mock-creator", url: "http://127.0.0.1:3001" },
    ]);

    await page.goto("/studio/recipes/20000000-0000-4000-8000-000000000098/edit?tab=details");
    await expect(page.getByRole("heading", { name: "Smoked Butter Dal (Draft)" })).toBeVisible();

    // Check live allergen badge via may-contain checkbox
    await page.getByLabel("sesame").check();
    await expect(page.getByLabel("Detected allergens")).toContainText("sesame");
    await page.getByRole("button", { name: "Save now" }).click();
    await expect(page.getByText("Saved", { exact: true }).first()).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-builder-details.png`),
      fullPage: true,
    });

    // Ingredients tab: paste list & save
    await page.getByRole("tab", { name: /Ingredients/i }).click();
    await page.getByRole("button", { name: "Paste list" }).click();
    await page
      .getByRole("textbox", { name: "Paste ingredient lines" })
      .fill("1 katori whole black lentils\n2 tbsp butter");
    await page.getByRole("button", { name: "Add parsed ingredients" }).click();
    await expect(
      page.locator('input[value="1 katori whole black lentils"]').first(),
    ).toBeVisible();

    // Cues tab: search & attach SFX
    await page.getByRole("tab", { name: "Cues" }).click();
    await page.getByLabel("Search SFX library").fill("tadka");
    await expect(page.getByText("Cumin tadka crackle")).toBeVisible();
    await page.getByRole("button", { name: "Select SFX" }).first().click();
    await page.getByRole("button", { name: "Add cue" }).click();
    await expect(page.getByText(/SOUND: Cumin tadka crackle/i)).toBeVisible();

    // Preview tab
    await page.getByRole("tab", { name: "Preview" }).click();
    await expect(page.getByText(/Unapproved AI images are hidden here/i)).toBeVisible();

    // Publish tab: v1 -> v2 with changelog & version history drawer
    await page.getByRole("tab", { name: "Publish" }).click();
    await page.getByRole("button", { name: "Publish recipe" }).click();
    await expect(page.getByText("Recipe published", { exact: true }).first()).toBeVisible();

    await page.getByLabel(/Version changelog/i).fill("Added tadka audio cue");
    await page.getByRole("button", { name: "Publish recipe" }).click();
    await expect(page.getByText("v2", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Version history" }).click();
    await expect(page.getByText("Added tadka audio cue")).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-builder-publish.png`),
      fullPage: true,
    });
  });
});
