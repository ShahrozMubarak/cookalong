import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/ui-checkpoint-b",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("UI Checkpoint B — Island, Voice Orb, Delight, Reorder & Token/Axe Gate", () => {
  test("verifies Block B features cumulatively across desktop and mobile light/dark", async ({
    page,
    context,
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
      // Chromium rejects in-flight MSW service worker update checks if navigation interrupts registration
      if (!err.message.includes("Failed to update a ServiceWorker")) {
        pageErrors.push(err.message);
      }
    });

    await context.addCookies([
      { name: "rv_session", value: "mock-creator", url: "http://127.0.0.1:3001" },
    ]);
    await page.addInitScript(() => {
      window.localStorage.setItem("cookalong.timer_bg_notice.v1", "1");
    });

    if (!isMobile) {
      await page.setViewportSize({ width: 1440, height: 900 });
    } else {
      await page.setViewportSize({ width: 390, height: 844 });
    }

    // 1. Token + Axe scan across key Block B routes (light & dark)
    const routes = [
      { name: "dev-ui", url: "/dev/ui" },
      { name: "feed", url: "/feed" },
      { name: "cook", url: "/cook/20000000-0000-4000-8000-000000000001" },
      { name: "studio", url: "/studio" },
    ] as const;

    for (const r of routes) {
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

    // Reset theme to light for interactive feature verification
    await page.evaluate(() => {
      window.localStorage.setItem("cookalong.theme.v1", "light");
      document.documentElement.dataset.theme = "light";
      document.documentElement.style.colorScheme = "light";
    });

    // 2. Island state cycle, Voice Orb fallback + Island large, Delight & Reorder on /dev/ui
    await page.goto("/dev/ui");
    await page.waitForLoadState("networkidle");
    const island = page.getByTestId("cookalong-island");

    await page.getByRole("button", { name: "Island Compact" }).click();
    await expect(island).toHaveAttribute("data-island-size", "compact");
    await page.getByRole("button", { name: "Island Split" }).click();
    await expect(island).toHaveAttribute("data-island-size", "split");
    await page.getByRole("button", { name: "Island Alert" }).click();
    await expect(island).toHaveAttribute("data-island-size", "alert");
    await page.getByRole("button", { name: "Clear Island" }).click();

    // Voice Orb fallback + fixture audio + Island large
    const orbSection = page.getByTestId("dev-ui-voice-orb-section");
    await orbSection.scrollIntoViewIfNeeded();
    await orbSection.getByRole("button", { name: "Test fixture audio" }).click();
    await expect(orbSection.getByTestId("voice-orb-level")).not.toHaveText("Level: 0.00");
    await orbSection.getByRole("switch", { name: "Force CSS fallback" }).click();
    await expect(orbSection.getByTestId("voice-orb-button")).toHaveAttribute(
      "data-orb-mode",
      "fallback",
    );
    await orbSection.getByRole("button", { name: "Show orb in Island" }).click();
    await expect(island).toHaveAttribute("data-island-size", "large");
    await expect(island).toContainText(/Mic activates only while this orb is visible/i);
    await page.getByRole("button", { name: "Clear Island" }).click();

    // Delight components & Receipt in Island
    const delightSection = page.getByTestId("dev-ui-delight-section");
    await delightSection.scrollIntoViewIfNeeded();
    await delightSection.getByRole("button", { name: "Drop a pinch" }).click();
    await expect(delightSection.getByTestId("spice-jar")).toContainText("Cumin · 10 cooks");
    await delightSection.getByRole("button", { name: "Print shopping receipt" }).click();
    await expect(island).toHaveAttribute("data-island-size", "large");
    await expect(island.getByTestId("receipt-print")).toContainText("+1 more");
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-island-receipt-light.png`),
      fullPage: false,
    });
    await page.getByRole("button", { name: "Clear Island" }).click();

    // Drag & Reorder persistence
    const reorderSection = page.getByTestId("dev-ui-reorder-section");
    await reorderSection.scrollIntoViewIfNeeded();
    await page.getByRole("button", { name: "Move down Slice red onions" }).click();
    await expect(page.getByTestId("demo-reorder-list-live")).toContainText(
      /Moved Slice red onions to position 2 of 4\./,
    );
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("dev-ui-gallery")).toBeVisible();
    await expect(page.locator('[data-testid="demo-reorder-list"] > li').nth(1)).toContainText(
      "Slice red onions",
    );

    // 3. Cross-route live cooking timer + audio persistence
    await page.goto("/cook/20000000-0000-4000-8000-000000000001");
    await expect(page.getByRole("heading", { name: "Step 1 / 4" })).toBeVisible();
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await page.getByRole("button", { name: /Start timer/i }).click();
    await expect(island).toHaveAttribute("data-island-size", "split");

    await page.goto("/feed");
    await expect(island).toBeVisible();
    await expect(island).toHaveAttribute("data-island-kind", /audio-playing|timer-running/);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-feed-live-island-light.png`),
      fullPage: false,
    });

    // 4. Reduced-motion final states verification
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/dev/ui");
    await expect(
      page.getByTestId("dev-ui-voice-orb-section").getByTestId("voice-orb-button"),
    ).toHaveAttribute("data-orb-mode", "reduced-motion");
    await expect(page.getByTestId("dev-ui-delight-section").getByTestId("receipt-print")).toHaveAttribute(
      "data-delight-state",
      "final",
    );

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
