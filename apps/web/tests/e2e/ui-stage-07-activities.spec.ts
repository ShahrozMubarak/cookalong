import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/ui-stage-07",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("UI Stage 7 — Island Live Activities, Cross-Route Persistence & Reload", () => {
  test("persists timer and audio in Island across routes and reload, pulses alert on done, and passes Axe", async ({
    page,
    context,
  }, testInfo) => {
    test.setTimeout(90_000);
    const projectName = testInfo.project.name;
    const isMobile = projectName === "mobile";
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error" && !msg.text().includes("the server responded with a status of 401")) {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await context.addCookies([
      { name: "rv_session", value: "mock-creator", url: "http://127.0.0.1:3001" },
    ]);

    if (!isMobile) {
      await page.setViewportSize({ width: 1440, height: 900 });
    } else {
      await page.setViewportSize({ width: 390, height: 844 });
    }

    // Open cooking mode -> Play audio + Start timer -> wait for 1-time bg notice or verify split
    await page.addInitScript(() => {
      window.localStorage.setItem("cookalong.timer_bg_notice.v1", "1");
    });

    await page.goto("/cook/20000000-0000-4000-8000-000000000001");
    await expect(page.getByRole("heading", { name: "Step 1 / 4" })).toBeVisible();

    await page.getByRole("button", { name: "Play", exact: true }).click();
    await page.getByRole("button", { name: /Start timer/i }).click();

    const island = page.getByTestId("cookalong-island");
    await expect(island).toBeVisible();
    await expect(island).toHaveAttribute("data-island-size", "split");

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-split-light.png`),
      fullPage: false,
    });

    // Leave cooking mode -> active timer persists in Island across Feed, Explore, and Recipe
    await page.getByRole("button", { name: "Exit" }).click();
    await expect(page.getByRole("dialog", { name: "Leave cooking mode?" })).toBeVisible();
    await page.getByRole("button", { name: "Leave" }).click();
    await expect(page).toHaveURL(/\/r\/lahori-chicken-karahi/);
    await expect(island).toBeVisible();

    for (const nextRoute of ["/feed", "/explore", "/r/lahori-chicken-karahi"]) {
      await page.goto(nextRoute);
      await expect(island).toBeVisible();
      await expect(island).toHaveAttribute("data-island-kind", /audio-playing|timer-running/);
    }

    // Reload restores persisted timer from cookalong.cooking.v1 into the Island
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(island).toBeVisible();
    await expect(island).toContainText(/\d{2}:\d{2}/);
    await expect(island.getByRole("button", { name: /Simmer/i })).toBeVisible();

    // Simulate timer reaching 0 -> Island promotes to alert + assertive live region
    await page.evaluate(() => {
      const raw = window.localStorage.getItem("cookalong.cooking.v1");
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        state: { timers: Array<{ id: string; label: string; endsAt: number; pausedRemainingMs: number | null }> };
        version: number;
      };
      parsed.state.timers = parsed.state.timers.map((t) => ({
        ...t,
        endsAt: Date.now() - 500,
        pausedRemainingMs: null,
      }));
      window.localStorage.setItem("cookalong.cooking.v1", JSON.stringify(parsed));
    });
    await page.reload({ waitUntil: "domcontentloaded" });

    await expect(island).toHaveAttribute("data-island-size", "alert");
    await expect(page.getByTestId("island-live-region")).toHaveAttribute("aria-live", "assertive");

    await page.evaluate(() => {
      window.localStorage.setItem("cookalong.theme.v1", "dark");
      document.documentElement.dataset.theme = "dark";
      document.documentElement.style.colorScheme = "dark";
    });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-alert-dark.png`),
      fullPage: false,
    });

    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);

    // Dismissing alert clears timer cleanly
    await island.getByRole("button", { name: "Dismiss" }).click();
    await expect(island).not.toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
