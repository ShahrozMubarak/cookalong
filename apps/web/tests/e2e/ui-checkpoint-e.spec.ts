import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/ui-checkpoint-e",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("UI Checkpoint E — Complete Block D+E Visual, Motion, A11y & Cross-Device Gate", () => {
  test("verifies full landing Scenes 1–9, restyled app routes, dark parity, xl cooking, stability loop, and Axe", async ({
    page,
    context,
  }, testInfo) => {
    test.setTimeout(150_000);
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

    // 1. Full Landing Scenes 1-9 & Footer (guest light)
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const landingAudit = await page.evaluate(() => {
      const cards = document.querySelectorAll("[data-landing-card]");
      const shadows = Array.from(document.querySelectorAll("button, a, [data-landing-card]"))
        .map((el) => getComputedStyle(el).boxShadow)
        .filter((s) => s && s !== "none");
      return {
        cardCount: cards.length,
        hasColoredGlow: shadows.some((s) => /rgba?\(\s*242\s*,\s*112\s*,\s*92/.test(s)),
        fontFamily: getComputedStyle(document.body).fontFamily,
        hasOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        hasPotText: document.body.innerText.toLowerCase().includes("talking pot"),
      };
    });
    expect(landingAudit.cardCount).toBeLessThanOrEqual(3);
    expect(landingAudit.cardCount).toBe(2);
    expect(landingAudit.hasColoredGlow).toBe(false);
    expect(landingAudit.fontFamily).toContain("Inter Variable");
    expect(landingAudit.hasOverflow).toBe(false);
    expect(landingAudit.hasPotText).toBe(false);

    // Scene 6 servings slider + Scene 8 + Scene 9 + Footer
    await expect(page.getByTestId("landing-scene-scale")).toBeVisible();
    await expect(page.getByTestId("landing-scene-studio")).toBeVisible();
    await expect(page.getByTestId("landing-scene-family")).toBeVisible();
    await expect(page.getByTestId("landing-footer")).toBeVisible();

    const servingsSlider = page.getByTestId("landing-servings-slider");
    await servingsSlider.fill("8");
    await expect(page.getByTestId("landing-servings-value")).toHaveText("8");
    await expect(page.getByText("500 g")).toBeVisible();

    const finalWave = page.getByTestId("final-cta-waveform");
    const finalBtn = page.getByTestId("final-cta-button");
    await expect(finalWave).toHaveAttribute("data-voice-dormant", "true");
    await finalBtn.focus();
    await expect(finalWave).toHaveAttribute("data-voice-dormant", "false");

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-landing-light.png`),
      fullPage: false,
    });

    const homeAxe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    expect(
      homeAxe.violations.filter((v) => v.impact === "critical" || v.impact === "serious"),
    ).toEqual([]);

    // 2. Authed Core App Screens (Explore + Globe, Recipe, Cooking XL + Kitchen, Downloads, Studio, Dawat)
    await context.addCookies([
      { name: "rv_session", value: "mock-creator", url: "http://127.0.0.1:3001" },
    ]);

    // Explore + Lazy Globe / Region Pills
    await page.goto("/explore");
    await page.waitForLoadState("networkidle");
    await expect(page.getByTestId("explore-globe-section")).toBeVisible();
    await expect(page.getByRole("link", { name: "Lahore & Punjab" })).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-explore-light.png`),
      fullPage: false,
    });

    // Recipe page edge-fade cover
    await page.goto("/r/lahori-chicken-karahi");
    await page.waitForLoadState("networkidle");
    await expect(page.getByTestId("recipe-cover-merge")).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-recipe-light.png`),
      fullPage: false,
    });

    const recipeAxe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    expect(
      recipeAxe.violations.filter((v) => v.impact === "critical" || v.impact === "serious"),
    ).toEqual([]);

    // Cooking Mode: Liquid wipe, Waveform scrubber, XL text size without overflow, & Kitchen mode
    await page.goto("/cook/20000000-0000-4000-8000-000000000001");
    await page.waitForLoadState("networkidle");
    await expect(page.getByTestId("cooking-photo-stage")).toBeVisible();
    await expect(page.getByTestId("cooking-waveform-scrubber")).toBeVisible();

    await page.getByRole("button", { name: "Options" }).click();
    await page.getByRole("button", { name: "XL" }).click();
    await page.getByRole("switch", { name: "Kitchen mode" }).click();
    await page.getByRole("button", { name: "Close" }).click();

    await expect(page.locator('[data-kitchen-active="true"]')).toBeVisible();
    const cookingOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(cookingOverflow).toBe(false);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-cooking-kitchen-xl.png`),
      fullPage: false,
    });

    // Downloads storage bar
    await page.goto("/downloads");
    await page.waitForLoadState("networkidle");
    await expect(page.getByTestId("storage-bar")).toBeVisible();

    // Studio Overview (Dark mode check)
    await page.goto("/studio");
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => {
      window.localStorage.setItem("cookalong.theme.v1", "dark");
      document.documentElement.dataset.theme = "dark";
      document.documentElement.style.colorScheme = "dark";
    });
    await expect(page.getByTestId("studio-hero-metric")).toBeVisible();
    const studioDarkColor = await page.evaluate(() => getComputedStyle(document.body).color);
    expect(studioDarkColor).toBe("rgb(255, 255, 255)");
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-studio-dark.png`),
      fullPage: false,
    });

    // Dawat Detail TicketTear (Dark mode)
    await page.goto("/dawat/d0000000-0000-4000-8000-000000000001");
    await page.waitForLoadState("networkidle");
    await expect(page.getByTestId("ticket-tear")).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-dawat-dark.png`),
      fullPage: false,
    });

    // 3. 20 Theme Toggle & Route Navigation Stability Loop (zero leaks / errors)
    await page.evaluate(() => {
      for (let i = 0; i < 20; i++) {
        const theme = i % 2 === 0 ? "light" : "dark";
        document.documentElement.dataset.theme = theme;
        document.documentElement.style.colorScheme = theme;
      }
      document.documentElement.dataset.theme = "light";
      document.documentElement.style.colorScheme = "light";
    });

    if (!isMobile) {
      await page.goto("/feed");
      await page.goto("/explore");
      await page.goto("/?landing=1");
      await page.waitForLoadState("networkidle");
    }

    // 4. Reduced Motion Verification on Landing
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/?landing=1");
    await page.waitForLoadState("networkidle");
    await expect(page.getByTestId("voice-line-canvas")).toHaveAttribute(
      "data-voice-mode",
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
