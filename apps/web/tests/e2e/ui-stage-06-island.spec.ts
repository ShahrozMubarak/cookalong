import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/ui-stage-06",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("UI Stage 6 — Morphing Island Engine, Queue, Gestures & Accessibility", () => {
  test("cycles all 6 Island states cleanly with 60fps desktop morphs, keyboard g+i, toast bridge, and Axe clean", async ({
    page,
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

    if (!isMobile) {
      await page.setViewportSize({ width: 1440, height: 900 });
    } else {
      await page.setViewportSize({ width: 390, height: 844 });
    }

    await page.goto("/dev/ui");
    await expect(page.getByTestId("dev-ui-island-section")).toBeVisible();

    const island = page.getByTestId("cookalong-island");

    // 1. Idle
    await page.getByRole("button", { name: "Island Idle" }).click();
    await expect(island).toHaveAttribute("data-island-size", "idle");

    // 2. Compact
    await page.getByRole("button", { name: "Island Compact" }).click();
    await expect(island).toHaveAttribute("data-island-size", "compact");

    // Tap compact expands to medium, click outside collapses back
    await island.getByRole("button").first().click();
    await expect(island).toHaveAttribute("data-island-size", "medium");
    await page.locator("h1").click({ position: { x: 4, y: 4 } });
    await expect(island).toHaveAttribute("data-island-size", "compact");

    // Keyboard chord g -> i focuses Island
    await page.keyboard.press("g");
    await page.keyboard.press("i");
    await expect(island.locator("button").first()).toBeFocused();

    // 3. Split
    await page.getByRole("button", { name: "Island Split" }).click();
    await expect(island).toHaveAttribute("data-island-size", "split");
    await expect(page.getByTestId("island-live-region")).toHaveAttribute("aria-live", "polite");

    // Light screenshot with Split state
    await page.getByRole("button", { name: "Light", exact: true }).click();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-split-light.png`),
      fullPage: false,
    });

    // 4. Medium
    await page.getByRole("button", { name: "Island Medium" }).click();
    await expect(island).toHaveAttribute("data-island-size", "medium");

    // 5. Large
    await page.getByRole("button", { name: "Island Large" }).click();
    await expect(island).toHaveAttribute("data-island-size", "large");

    // Dark screenshot with Large state
    await page.getByRole("button", { name: "Dark", exact: true }).click();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-large-dark.png`),
      fullPage: false,
    });

    // Axe scan while Island is active & expanded in dark mode
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);

    // 6. Alert + assertive live region
    await page.getByRole("button", { name: "Island Alert" }).click();
    await expect(island).toHaveAttribute("data-island-size", "alert");
    await expect(page.getByTestId("island-live-region")).toHaveAttribute("aria-live", "assertive");

    // Toast via useToast() routes through Island
    await page.getByRole("button", { name: "Clear Island" }).click();
    await expect(island).not.toBeVisible();
    await page.getByRole("button", { name: "Toast via useToast" }).click();
    await expect(island).toHaveAttribute("data-island-size", "medium");
    await expect(island).toContainText("Saved to Cookbook");
    await island.getByRole("button", { name: "Undo" }).click();
    await expect(island).not.toBeVisible();

    // Scripted state cycle + desktop rAF frame interval check (~60fps pacing)
    if (!isMobile) {
      const perfPromise = page.evaluate(
        () =>
          new Promise<{ frames: number; medianDeltaMs: number }>((resolve) => {
            const deltas: number[] = [];
            let start = 0;
            let last = 0;
            function tick(now: number) {
              if (!start) {
                start = now;
                last = now;
                requestAnimationFrame(tick);
                return;
              }
              deltas.push(now - last);
              last = now;
              if (now - start >= 850) {
                deltas.sort((a, b) => a - b);
                const mid = Math.floor(deltas.length / 2);
                resolve({ frames: deltas.length, medianDeltaMs: deltas[mid] ?? 0 });
                return;
              }
              requestAnimationFrame(tick);
            }
            requestAnimationFrame(tick);
          }),
      );
      await page.getByRole("button", { name: "Cycle Island states" }).click();
      const metrics = await perfPromise;
      expect(metrics.frames).toBeGreaterThanOrEqual(30);
      expect(metrics.medianDeltaMs).toBeLessThan(18.5);
      await expect(island).toHaveAttribute("data-island-size", "alert");
    }

    // Zero horizontal overflow with Island mounted
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
