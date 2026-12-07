import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/stage-23",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Stage 23 — Moderation & Admin Consoles", () => {
  test("enforces role boundaries, moderates copy-match report, toggles admin kill-switch, and renders costs/metrics", async ({
    page,
    context,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    const consoleErrors: string[] = [];
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    // 1. Moderator accesses /mod and is blocked from /admin/flags
    await context.addCookies([
      { name: "rv_session", value: "mock-moderator", url: "http://127.0.0.1:3001" },
    ]);
    await page.goto("/mod");
    await expect(page.getByRole("heading", { name: "Moderation Queue" })).toBeVisible();
    await expect(page.getByTestId("mod-queue-table")).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-mod-queue.png`),
      fullPage: true,
    });

    await page.getByRole("link", { name: "Open" }).first().click();
    await expect(page).toHaveURL(/\/mod\/items\/mod00000-/);
    await expect(page.getByTestId("mod-copy-evidence")).toBeVisible();
    await expect(page.getByText(/91% similarity/i)).toBeVisible();
    await page.getByRole("button", { name: "Allow", exact: true }).click();
    await expect(page.getByText("Updated verdict: approved", { exact: true }).first()).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-mod-detail.png`),
      fullPage: true,
    });

    // Moderator blocked from /admin/flags
    await page.goto("/admin/flags");
    await expect(page.locator('section[role="alert"]')).toBeVisible();
    await expect(page.getByRole("heading", { name: "Admin Feature Flags" })).toHaveCount(0);

    // 2. Admin manages flags (with kill-switch confirm dialog) + costs + metrics
    await context.clearCookies();
    await context.addCookies([
      { name: "rv_session", value: "mock-admin", url: "http://127.0.0.1:3001" },
    ]);
    await page.goto("/admin/flags");
    await expect(page.getByRole("heading", { name: "Admin Feature Flags" })).toBeVisible();
    const aiImagesRow = page.getByTestId("flag-row-ai.images");
    await aiImagesRow.getByRole("button", { name: "Disable" }).click();
    await expect(page.getByRole("heading", { name: "Disable feature flag?" })).toBeVisible();
    await page.getByRole("button", { name: "Confirm disable" }).click();
    await expect(aiImagesRow.getByText("disabled", { exact: true })).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-admin-flags.png`),
      fullPage: true,
    });

    await page.goto("/admin/costs");
    await expect(page.getByRole("heading", { name: "Admin AI Costs" })).toBeVisible();
    await expect(page.getByTestId("costs-by-job")).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-admin-costs.png`),
      fullPage: true,
    });

    await page.goto("/admin/metrics");
    await expect(page.getByRole("heading", { name: "Admin Platform Metrics" })).toBeVisible();
    await expect(page.getByTestId("metrics-jobs-table")).toBeVisible();
    await expect(page.getByText("db: ok")).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-admin-metrics.png`),
      fullPage: true,
    });

    expect(consoleErrors).toEqual([]);
  });
});
