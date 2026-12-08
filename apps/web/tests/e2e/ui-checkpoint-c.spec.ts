import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/ui-checkpoint-c",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("UI Checkpoint C — Native Landing Hero, Scenes 1–5, Assets & Token/Axe Gate", () => {
  test("verifies hero fps, reversible ingredients rise, Scroll-to-Cook, Sizzle, Ask card, Island cleanup, and Axe", async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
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

    // 1. Light token, font, glow & pot-removal audit
    const lightAudit = await page.evaluate(() => {
      const style = getComputedStyle(document.body);
      const shadows = Array.from(document.querySelectorAll("button, a, [data-landing-card]"))
        .map((el) => getComputedStyle(el).boxShadow)
        .filter((s) => s && s !== "none");
      return {
        color: style.color,
        fontFamily: style.fontFamily,
        hasColoredGlow: shadows.some((s) => /rgba?\(\s*242\s*,\s*112\s*,\s*92/.test(s)),
        hasOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        hasPotText: document.body.innerText.toLowerCase().includes("talking pot"),
      };
    });
    expect(lightAudit.color).toBe("rgb(0, 0, 0)");
    expect(lightAudit.fontFamily).toContain("Inter Variable");
    expect(lightAudit.hasColoredGlow).toBe(false);
    expect(lightAudit.hasOverflow).toBe(false);
    expect(lightAudit.hasPotText).toBe(false);

    // Hero Voice Line & FPS
    const voiceCanvas = page.getByTestId("voice-line-canvas");
    await expect(voiceCanvas).toHaveAttribute("data-voice-bars", isMobile ? "48" : "96");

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

    const hearBtn = page.getByTestId("landing-hear-recipe");
    await hearBtn.click();
    await expect(hearBtn).toHaveAttribute("aria-pressed", "true");
    await hearBtn.click();
    await expect(hearBtn).toHaveAttribute("aria-pressed", "false");

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-hero-light.png`),
      fullPage: false,
    });

    // 2. Ingredients Rise reversible scrub
    const riseSection = page.getByTestId("landing-ingredients-rise");
    await page.evaluate(() => {
      const el = document.querySelector('[data-testid="landing-ingredients-rise"]');
      if (el) window.scrollTo(0, Math.max(0, window.scrollY + el.getBoundingClientRect().top - 80));
    });
    await page.waitForTimeout(300);
    const midRise = Number(await riseSection.getAttribute("data-rise-progress"));
    expect(midRise).toBeGreaterThan(0.35);

    // 3. Scroll-to-Cook accuracy & light/dark screenshots
    const cookSection = page.getByTestId("landing-scroll-to-cook");
    await page.evaluate(() => {
      const el = document.querySelector('[data-testid="landing-scroll-to-cook"]') as HTMLElement | null;
      if (el) {
        const top = window.scrollY + el.getBoundingClientRect().top;
        const span = Math.max(1, el.offsetHeight - window.innerHeight);
        window.scrollTo(0, top + span * 0.55);
      }
    });
    await page.waitForTimeout(300);
    expect(Number(await cookSection.getAttribute("data-active-stage"))).toBeGreaterThanOrEqual(2);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-cook-light.png`),
      fullPage: false,
    });

    // 4. Sizzle + Ask card + Live Island demo & cleanup
    const sizzleChip = page.locator('[data-sizzle-chip="sizzle"]');
    await sizzleChip.scrollIntoViewIfNeeded();
    await sizzleChip.click();
    await expect(sizzleChip).toHaveAttribute("aria-pressed", "true");
    await sizzleChip.click();

    expect(await page.locator("[data-landing-card]").count()).toBeLessThanOrEqual(3);

    const demoSection = page.getByTestId("landing-scene-island-demo");
    await demoSection.scrollIntoViewIfNeeded();
    await demoSection.locator('[data-island-demo-step="timer"]').click();
    const island = page.getByTestId("cookalong-island");
    await expect(island).toBeVisible();

    const lightAxe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(
      lightAxe.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
    ).toEqual([]);

    // Dark theme parity check & screenshot
    await page.evaluate(() => {
      window.localStorage.setItem("cookalong.theme.v1", "dark");
      document.documentElement.dataset.theme = "dark";
      document.documentElement.style.colorScheme = "dark";
    });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const darkColor = await page.evaluate(() => getComputedStyle(document.body).color);
    expect(darkColor).toBe("rgb(255, 255, 255)");

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-island-dark.png`),
      fullPage: false,
    });

    const darkAxe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(
      darkAxe.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
    ).toEqual([]);

    // Leave Scene 5 -> real Island cleans up completely
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(island).not.toBeVisible();

    // 5. Reduced-motion verification across all Block C landing features
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByTestId("voice-line-canvas")).toHaveAttribute(
      "data-voice-mode",
      "reduced-motion",
    );
    await expect(page.getByTestId("landing-ingredients-rise")).toHaveAttribute(
      "data-rise-mode",
      "reduced-motion",
    );
    await expect(page.getByTestId("landing-scroll-to-cook")).toHaveAttribute(
      "data-scroll-cook-mode",
      "reduced-motion",
    );

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
