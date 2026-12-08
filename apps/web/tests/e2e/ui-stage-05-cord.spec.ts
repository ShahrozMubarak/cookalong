import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/ui-stage-05",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("UI Stage 5 — Light-Switch Cord, View Transition & Kitchen Mode", () => {
  test("toggles theme via cord/settings, persists dark across reload, tests Kitchen mode, and captures light/dark screens", async ({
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

    await page.addInitScript(() => {
      if (!window.localStorage.getItem("cookalong.theme.v1")) {
        window.localStorage.setItem("cookalong.theme.v1", "light");
      }
    });

    if (!isMobile) {
      await page.goto("/feed");
      const cord = page.getByTestId("light-switch-cord");
      await expect(cord).toBeVisible();
      await expect(cord).toHaveAttribute("aria-pressed", "false");

      // Drag pull > 28px toggles to dark
      const box = await cord.boundingBox();
      expect(box).not.toBeNull();
      if (box) {
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 34, { steps: 6 });
        await page.mouse.up();
      }
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await expect(cord).toHaveAttribute("aria-pressed", "true");

      // Reload verifies no light flash & persistence in localStorage
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      const storedTheme = await page.evaluate(() =>
        window.localStorage.getItem("cookalong.theme.v1"),
      );
      expect(storedTheme).toBe("dark");

      // 100 rapid toggles must succeed cleanly with zero errors
      await page.evaluate(() => {
        const el = document.querySelector('[data-testid="light-switch-cord"]') as HTMLButtonElement | null;
        if (!el) throw new Error("Cord missing");
        for (let i = 0; i < 100; i += 1) {
          el.click();
        }
      });
      // Started dark, 100 even clicks -> still dark
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

      // Reset to light cleanly
      await cord.click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    }

    // Settings Accessibility: Theme buttons, click sound, & inline cord on mobile
    await page.goto("/settings/accessibility");
    await expect(page.getByRole("group", { name: "Theme" })).toBeVisible();
    await page.getByRole("button", { name: "Dark", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.getByRole("switch", { name: "Light-switch click sound" }).click();
    if (isMobile) {
      await page.getByTestId("settings-light-switch-cord").click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    } else {
      await page.getByRole("button", { name: "Light", exact: true }).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    }

    // Per-session Kitchen mode inside /cook/[recipeId] Options sheet
    await page.goto("/cook/20000000-0000-4000-8000-000000000001");
    await expect(page.getByRole("heading", { name: "Step 1 / 4" })).toBeVisible();
    await page.getByRole("button", { name: "Options" }).click();
    await expect(page.getByRole("switch", { name: "Kitchen mode" })).toBeVisible();
    await page.getByRole("switch", { name: "Kitchen mode" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-kitchen-mode", "true");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    const themeDuringKitchen = await page.evaluate(() =>
      window.localStorage.getItem("cookalong.theme.v1"),
    );
    expect(themeDuringKitchen).toBe("light");
    await page.getByRole("button", { name: "Close" }).click();

    // Leaving cooking mode clears transient Kitchen mode
    await page.goto("/feed");
    await expect(page.locator("html")).toHaveAttribute("data-kitchen-mode", "false");

    // Screenshots in light & dark across 4 key routes
    const routes: Array<{ name: string; url: string }> = [
      { name: "dev-ui", url: "/dev/ui" },
      { name: "feed", url: "/feed" },
      { name: "recipe", url: "/r/lahori-chicken-karahi" },
      { name: "settings", url: "/settings/accessibility" },
    ];

    for (const r of routes) {
      await page.evaluate(() => {
        window.localStorage.setItem("cookalong.theme.v1", "light");
        document.documentElement.dataset.theme = "light";
        document.documentElement.style.colorScheme = "light";
      });
      await page.goto(r.url);
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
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
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `${projectName}-${r.name}-dark.png`),
        fullPage: false,
      });
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
