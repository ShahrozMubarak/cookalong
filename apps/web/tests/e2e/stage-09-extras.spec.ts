import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/stage-09",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Stage 9: Cooking extras — Desktop & Mobile", () => {
  test("opens Ingredients, Rescue, Ask, Options sheets and posts completion review", async ({
    page,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error" && !msg.text().includes("the server responded with a status of 401")) {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto("/cook/20000000-0000-4000-8000-000000000001");
    await expect(page.getByRole("heading", { name: "Step 1 / 4" })).toBeVisible();

    // Sound cue chip plays via SFX bus
    const cueBtn = page.getByRole("button", { name: /Play sound cue/i }).first();
    await expect(cueBtn).toBeVisible();
    await cueBtn.click();

    // Ingredients sheet
    await page.getByRole("button", { name: "Ingredients" }).click();
    await expect(page.getByRole("dialog", { name: "Ingredients for this cook" })).toBeVisible();
    await page.getByRole("button", { name: "Increase cooking servings" }).click();
    await expect(page.getByTestId("cooking-servings-value")).toHaveText("5");
    await page.getByRole("button", { name: "Close" }).click();

    // Rescue sheet
    await page.getByRole("button", { name: "Oh no" }).click();
    await expect(page.getByRole("dialog", { name: "Kitchen rescue" })).toBeVisible();
    await page.getByRole("button", { name: "Too salty" }).click();
    await expect(page.getByTestId("rescue-tips-panel")).toBeVisible();
    await page.getByRole("button", { name: "Close" }).click();

    // Ask sheet
    await page.getByRole("button", { name: "Ask" }).click();
    await expect(page.getByRole("dialog", { name: /Step Q&A/i })).toBeVisible();
    await page.getByPlaceholder("Ask a question about this step...").fill("Can I use ginger paste?");
    await page.getByRole("button", { name: "Post question" }).click();
    await expect(page.getByText("Can I use ginger paste?")).toBeVisible();
    await page.getByRole("button", { name: "Close" }).click();

    // Options sheet: text size XL
    await page.getByRole("button", { name: "Options" }).click();
    await expect(page.getByRole("dialog", { name: "Cooking options" })).toBeVisible();
    await page.getByRole("button", { name: "XL" }).click();
    await page.getByRole("button", { name: "Close" }).click();

    // Step 4 -> Finish cooking -> completion review & pairs-well-with
    await page.goto("/cook/20000000-0000-4000-8000-000000000001?step=4");
    await page.getByRole("button", { name: "Finish cooking" }).click();
    await expect(page.getByRole("heading", { name: "Nice cook!" })).toBeVisible();
    await page.getByPlaceholder("How did it turn out? Share any notes or tweaks...").fill("Family loved it");
    await page.getByRole("button", { name: "Share cook & rating" }).click();
    await expect(page.getByText("Shared", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Find a pairing" })).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}.png`),
      fullPage: true,
    });

    expect(consoleErrors).toEqual([]);
  });
});
