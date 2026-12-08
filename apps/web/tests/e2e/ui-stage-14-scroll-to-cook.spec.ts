import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/ui-stage-14",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("UI Stage 14 — Pinned Scroll-to-Cook Scene & WebGL Dissolve", () => {
  test("advances stages with scroll progress, completes 20 scroll passes without leaks, supports reduced-motion, and passes Axe", async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    const projectName = testInfo.project.name;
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

    const cookSection = page.getByTestId("landing-scroll-to-cook");
    await expect(cookSection).toBeAttached();

    // Scroll to midpoint of Scroll-to-Cook section
    await page.evaluate(() => {
      const el = document.querySelector('[data-testid="landing-scroll-to-cook"]') as HTMLElement | null;
      if (el) {
        const top = window.scrollY + el.getBoundingClientRect().top;
        const span = Math.max(1, el.offsetHeight - window.innerHeight);
        window.scrollTo(0, top + span * 0.52);
      }
    });
    await page.waitForTimeout(350);

    const playheadVal = Number(await cookSection.getAttribute("data-playhead"));
    expect(playheadVal).toBeGreaterThan(0.35);
    expect(playheadVal).toBeLessThan(0.75);
    expect(Number(await cookSection.getAttribute("data-active-stage"))).toBeGreaterThanOrEqual(2);

    // Light screenshot
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-cook-scene-light.png`),
      fullPage: false,
    });

    // Dark theme verification & screenshot
    await page.evaluate(() => {
      window.localStorage.setItem("cookalong.theme.v1", "dark");
      document.documentElement.dataset.theme = "dark";
      document.documentElement.style.colorScheme = "dark";
    });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-cook-scene-dark.png`),
      fullPage: false,
    });

    const darkAxe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(
      darkAxe.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
    ).toEqual([]);

    // 20 rapid scroll passes across Scroll-to-Cook -> zero console/page errors & bounded DOM nodes
    const nodesBefore = await page.evaluate(() => document.querySelectorAll("*").length);
    for (let pass = 0; pass < 20; pass++) {
      await page.evaluate((p) => {
        const el = document.querySelector('[data-testid="landing-scroll-to-cook"]') as HTMLElement | null;
        if (!el) return;
        const top = window.scrollY + el.getBoundingClientRect().top;
        const span = Math.max(1, el.offsetHeight - window.innerHeight);
        const frac = p % 2 === 0 ? 0.85 : 0.15;
        window.scrollTo(0, top + span * frac);
      }, pass);
      await page.waitForTimeout(25);
    }
    const nodesAfter = await page.evaluate(() => document.querySelectorAll("*").length);
    expect(Math.abs(nodesAfter - nodesBefore)).toBeLessThan(40);

    // Reduced-motion renders unpinned stacked mode
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByTestId("landing-scroll-to-cook")).toHaveAttribute(
      "data-scroll-cook-mode",
      "reduced-motion",
    );

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
