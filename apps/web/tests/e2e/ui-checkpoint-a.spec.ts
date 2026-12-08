import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/ui-checkpoint-a",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("UI Checkpoint A — Visual Foundations, Theme, Motion & Accessibility", () => {
  test("verifies tokens, Inter Variable, no-flash dark reload, keyboard/reduced-motion, and Axe 2A/2AA", async ({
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

    const routes = [
      { name: "dev-ui", url: "/dev/ui" },
      { name: "feed", url: "/feed" },
      { name: "recipe", url: "/r/lahori-chicken-karahi" },
      { name: "settings", url: "/settings/accessibility" },
    ] as const;

    for (const r of routes) {
      // Light mode scan & token verification
      await page.goto(r.url);
      await page.waitForLoadState("networkidle");
      await page.evaluate(() => {
        window.localStorage.setItem("cookalong.theme.v1", "light");
        document.documentElement.dataset.theme = "light";
        document.documentElement.style.colorScheme = "light";
      });
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

      const lightAudit = await page.evaluate(() => {
        const bodyStyle = getComputedStyle(document.body);
        const shadows = Array.from(document.querySelectorAll("button, a, [data-slot='card']"))
          .map((el) => getComputedStyle(el).boxShadow)
          .filter((s) => s && s !== "none");
        const hasColoredGlow = shadows.some((s) => /rgba?\(\s*242\s*,\s*112\s*,\s*92/.test(s));
        return {
          color: bodyStyle.color,
          fontFamily: bodyStyle.fontFamily,
          hasColoredGlow,
        };
      });
      expect(lightAudit.color).toBe("rgb(0, 0, 0)");
      expect(lightAudit.fontFamily).toContain("Inter Variable");
      expect(lightAudit.hasColoredGlow).toBe(false);

      const lightAxe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(
        lightAxe.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
      ).toEqual([]);

      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `${projectName}-${r.name}-light.png`),
        fullPage: false,
      });

      // Dark mode scan & token verification
      await page.evaluate(() => {
        window.localStorage.setItem("cookalong.theme.v1", "dark");
        document.documentElement.dataset.theme = "dark";
        document.documentElement.style.colorScheme = "dark";
      });
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

      const darkColor = await page.evaluate(() => getComputedStyle(document.body).color);
      expect(darkColor).toBe("rgb(255, 255, 255)");

      const darkAxe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(
        darkAxe.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
      ).toEqual([]);

      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `${projectName}-${r.name}-dark.png`),
        fullPage: false,
      });
    }

    // No-flash dark reload persistence check
    await page.goto("/dev/ui");
    await page.getByRole("button", { name: "Dark", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload({ waitUntil: "domcontentloaded" });
    const immediateTheme = await page.evaluate(() => document.documentElement.dataset.theme);
    expect(immediateTheme).toBe("dark");
    await expect(page.getByTestId("dev-ui-gallery")).toBeVisible();

    // Reduced-motion + keyboard-only navigation check on /feed (fresh nav -> SkipLink) and /dev/ui + Cord
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/feed");
    await expect(page.getByRole("banner")).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: /Skip to/i })).toBeFocused();

    await page.goto("/dev/ui");
    await expect(page.getByTestId("dev-ui-gallery")).toBeVisible();

    if (!isMobile) {
      const cord = page.getByTestId("light-switch-cord");
      await cord.focus();
      await expect(cord).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    } else {
      const lightBtn = page.getByRole("button", { name: "Light", exact: true });
      await lightBtn.focus();
      await expect(lightBtn).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
