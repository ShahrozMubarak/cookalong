import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/stage-21",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Stage 21 — Dawat Planner & Clock-Driven Run Mode", () => {
  test("creates a multi-dish dawat plan with warnings, saves it, and runs clock-driven steps", async ({
    page,
    context,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    const consoleErrors: string[] = [];
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await context.addCookies([
      { name: "rv_session", value: "mock-viewer", url: "http://127.0.0.1:3001" },
    ]);

    await page.goto("/dawat");
    await expect(page.getByRole("heading", { name: "Dawat Planner" })).toBeVisible();
    await expect(page.getByText("Sunday Family Dawat")).toBeVisible();

    // Add 3 dishes and set 1 burner to trigger schedule warnings
    const pickerButtons = page.getByTestId("dawat-dish-picker").locator("button");
    await pickerButtons.nth(0).click();
    await pickerButtons.nth(0).click();
    await pickerButtons.nth(0).click();

    await page.getByLabel("Dawat title").fill("Weekend Friends Dawat");
    await page.getByLabel("Burners").fill("1");
    await page.getByRole("button", { name: "Create plan" }).click();

    await expect(page.getByTestId("dawat-plan-preview")).toBeVisible();
    await expect(page.getByTestId("dawat-warnings-banner")).toBeVisible();
    await expect(page.getByTestId("dawat-start-by")).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-planner-preview.png`),
      fullPage: true,
    });

    // Save plan -> navigates to /dawat/[planId]
    await page.getByRole("button", { name: "Save plan" }).click();
    await expect(page).toHaveURL(/\/dawat\/d0000000-/);
    await expect(page.getByRole("heading", { name: "Weekend Friends Dawat" })).toBeVisible();
    await expect(page.getByTestId("dawat-timeline-list")).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-plan-detail.png`),
      fullPage: true,
    });

    // Open full-screen golden Run Mode (golden plan is active right now)
    await page.goto("/dawat/d0000000-0000-4000-8000-000000000001/run");
    await expect(page.getByRole("heading", { name: /Sunday Family Dawat · Dawat Run Mode/i })).toBeVisible();
    // Bottom nav / shell header bypassed in run mode
    await expect(page.locator("header nav")).toHaveCount(0);

    await expect(page.getByTestId("run-item-now").first()).toBeVisible();

    // Interact with step audio, timer, clock advance, snooze, done
    await page.getByRole("button", { name: "Play step audio" }).first().click();
    await expect(page.getByRole("button", { name: "Stop audio" })).toBeVisible();

    await page.getByRole("button", { name: "Start timer" }).first().click();
    await expect(page.getByTestId("run-timers-bar")).toBeVisible();

    await page.getByRole("button", { name: "Advance +5 min" }).click();
    await expect(page.getByText(/Clock offset: \+5m/)).toBeVisible();

    await page.getByRole("button", { name: "Done" }).first().click();
    await expect(page.getByText(/Completed \(1\)/)).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-run-mode.png`),
      fullPage: true,
    });

    expect(consoleErrors).toEqual([]);
  });
});
