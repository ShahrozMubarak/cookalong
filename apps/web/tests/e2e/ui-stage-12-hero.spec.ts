import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/ui-stage-12",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("UI Stage 12 — Native Landing Hero 'The Voice Line'", () => {
  test("renders Voice Line hero, toggles Hear a recipe, meets desktop FPS & Axe 2A/2AA, and supports reduced motion", async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    const projectName = testInfo.project.name;
    const isMobile = projectName === "mobile";
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (
        msg.type() === "error" &&
        !msg.text().includes("the server responded with a status of 401")
      ) {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (err) => {
      if (!err.message.includes("Failed to update a ServiceWorker")) {
        pageErrors.push(err.message);
      }
    });

    await page.goto("/");
    await page.waitForLoadState("networkidle");

    await expect(page.getByRole("heading", { level: 1, name: "Cook it by ear." })).toBeVisible();
    const voiceCanvas = page.getByTestId("voice-line-canvas");
    await expect(voiceCanvas).toBeVisible();
    await expect(voiceCanvas).toHaveAttribute("data-voice-bars", isMobile ? "48" : "96");

    // Verify no horizontal overflow & token rules (Inter Variable, pure black/white)
    const audit = await page.evaluate(() => {
      const style = getComputedStyle(document.body);
      return {
        color: style.color,
        fontFamily: style.fontFamily,
        hasOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        hasPotText: document.body.innerText.toLowerCase().includes("talking pot"),
      };
    });
    expect(audit.color).toBe("rgb(0, 0, 0)");
    expect(audit.fontFamily).toContain("Inter Variable");
    expect(audit.hasOverflow).toBe(false);
    expect(audit.hasPotText).toBe(false);

    // Light screenshot
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-hero-light.png`),
      fullPage: false,
    });

    // Hear a recipe audio toggle
    const hearBtn = page.getByTestId("landing-hear-recipe");
    await hearBtn.click();
    await expect(hearBtn).toHaveAttribute("aria-pressed", "true");
    await hearBtn.click();
    await expect(hearBtn).toHaveAttribute("aria-pressed", "false");

    // Desktop FPS / frame-pacing check
    if (!isMobile) {
      const medianDeltaMs = await page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            const deltas: number[] = [];
            let prev = 0;
            function step(now: number) {
              if (prev) deltas.push(now - prev);
              prev = now;
              if (deltas.length >= 24) {
                const sorted = [...deltas].sort((a, b) => a - b);
                resolve(sorted[Math.floor(sorted.length / 2)] ?? 16.7);
                return;
              }
              requestAnimationFrame(step);
            }
            requestAnimationFrame(step);
          }),
      );
      expect(medianDeltaMs).toBeLessThan(22);
    }

    // Light Axe scan
    const lightAxe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(
      lightAxe.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
    ).toEqual([]);

    // Dark theme screenshot & scan
    await page.evaluate(() => {
      window.localStorage.setItem("cookalong.theme.v1", "dark");
      document.documentElement.dataset.theme = "dark";
      document.documentElement.style.colorScheme = "dark";
    });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const darkColor = await page.evaluate(() => getComputedStyle(document.body).color);
    expect(darkColor).toBe("rgb(255, 255, 255)");

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-hero-dark.png`),
      fullPage: false,
    });

    const darkAxe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(
      darkAxe.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
    ).toEqual([]);

    // Reduced-motion mode static VoiceLineCanvas
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByTestId("voice-line-canvas")).toHaveAttribute(
      "data-voice-mode",
      "reduced-motion",
    );

    // Primary CTA route check
    await page.getByRole("link", { name: "Start listening" }).first().click();
    await expect(page).toHaveURL(/\/explore$/);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
