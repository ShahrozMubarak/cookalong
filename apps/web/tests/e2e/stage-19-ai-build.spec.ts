import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/stage-19",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Stage 19 — AI Build Estimate, Live DAG Progress & Creator Review", () => {
  test("creator estimates credits, runs Magic Mode build, reviews AI image and enforces preview guard", async ({
    page,
    context,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    await context.addCookies([
      { name: "rv_session", value: "mock-creator", url: "http://127.0.0.1:3001" },
    ]);

    await page.goto("/studio/recipes/20000000-0000-4000-8000-000000000098/edit?tab=ai");
    await expect(page.getByText("Credits: 85", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Estimate & build (Magic)" }).click();
    await expect(page.getByRole("dialog", { name: "Confirm AI build cost" })).toBeVisible();
    await page.getByRole("button", { name: "Start AI build" }).click();

    await expect(page.getByText("Creator AI review")).toBeVisible({ timeout: 10000 });
    await expect(page.getByText("AI generated", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Images pending: 1")).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-ai-review.png`),
      fullPage: true,
    });

    // Unapproved AI image must NOT show in cooking preview
    await page.getByRole("button", { name: "Preview in cooking mode" }).click();
    await expect(page.getByText(/AI generated visual for/i)).toHaveCount(0);

    // Return to AI tab, regenerate then approve, then continue to publish
    await page.getByRole("tab", { name: "AI", exact: true }).click();
    await page.getByRole("button", { name: "Regenerate" }).click();
    await page.getByRole("button", { name: "Approve" }).first().click();
    await expect(page.getByText("Images pending: 0")).toBeVisible();

    await page.getByRole("button", { name: "Continue to publish" }).click();
    await expect(page.getByRole("button", { name: "Publish recipe" })).toBeEnabled();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-ai-ready-publish.png`),
      fullPage: true,
    });
  });
});
