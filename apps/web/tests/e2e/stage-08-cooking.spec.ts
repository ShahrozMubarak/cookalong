import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/stage-08",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Stage 8: Cooking mode (/cook/[recipeId]) — Desktop & Mobile", () => {
  test("plays audio, keeps timer across steps, exits to mini-player, and completes cook", async ({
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

    await page.getByRole("button", { name: "Play", exact: true }).click();
    await page.getByRole("button", { name: /Start timer/i }).click();
    await expect(page.getByTestId("active-timer-row")).toBeVisible();

    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByRole("heading", { name: "Step 2 / 4" })).toBeVisible();
    await expect(page.getByTestId("active-timer-row")).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}.png`),
      fullPage: true,
    });

    // Exit while timer active opens confirmation dialog; leaving activates AppShell mini-player
    await page.getByRole("button", { name: "Exit" }).click();
    await expect(page.getByRole("dialog", { name: "Leave cooking mode?" })).toBeVisible();
    await page.getByRole("button", { name: "Leave" }).click();

    await expect(page).toHaveURL(/\/r\/lahori-chicken-karahi/);
    await expect(page.getByRole("complementary", { name: "Mini player" })).toContainText(/Simmer/i);

    // Jump into step 4 and finish cook
    await page.goto("/cook/20000000-0000-4000-8000-000000000001?step=4");
    await expect(page.getByRole("heading", { name: "Step 4 / 4" })).toBeVisible();
    await page.getByRole("button", { name: "Finish cooking" }).click();
    await expect(page.getByRole("heading", { name: "Nice cook!" })).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });
});
