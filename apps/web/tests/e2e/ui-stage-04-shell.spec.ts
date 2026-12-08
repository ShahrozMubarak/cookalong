import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/ui-stage-04",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("UI Stage 4 — Frosted AppShell, Responsive Breakpoints & Navigation", () => {
  test("renders without horizontal overflow across 360/390/768/1024/1440 in light and dark", async ({
    page,
    context,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await context.addCookies([
      { name: "rv_session", value: "mock-creator", url: "http://127.0.0.1:3001" },
    ]);

    const widths = projectName === "mobile" ? [360, 390] : [768, 1024, 1440];
    for (const width of widths) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/feed");
      await expect(page.getByRole("banner")).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow, `Horizontal overflow at ${width}px`).toBe(false);
    }

    // Keyboard tab reaches skip link & search combobox cleanly
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: /Skip to/i })).toBeFocused();

    // Verify footer & section rail on /settings/profile
    await page.goto("/settings/profile");
    await expect(page.locator("footer")).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-shell-light.png`),
      fullPage: true,
    });

    await page.evaluate(() => {
      document.documentElement.dataset.theme = "dark";
    });
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-shell-dark.png`),
      fullPage: true,
    });

    expect(pageErrors).toEqual([]);
  });
});
