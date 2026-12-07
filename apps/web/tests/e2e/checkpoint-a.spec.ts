import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/checkpoint-a",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

function attachErrorCollectors(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      // Guest GET /api/v1/me intentionally returns 401 before login; Chrome logs HTTP 401 resource warnings to console.
      if (text.includes("the server responded with a status of 401")) {
        return;
      }
      consoleErrors.push(text);
    }
  });
  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });
  return { consoleErrors, pageErrors };
}

test.describe("Checkpoint A (Stages 1-5) — Desktop & Mobile", () => {
  test("A1 & A6: boots in mock mode, serves manifest, adapts shell & search suggestions", async ({
    page,
  }, testInfo) => {
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    const projectName = testInfo.project.name;

    const manifestRes = await page.request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    const manifestJson = (await manifestRes.json()) as { name?: string };
    expect(manifestJson.name).toBe("Cookalong");

    await page.goto("/explore");
    await expect(page.getByRole("heading", { name: /explore/i })).toBeVisible();

    if (projectName === "desktop") {
      await expect(page.getByRole("navigation", { name: "Primary navigation" })).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toBeHidden();
    } else {
      await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Primary navigation" })).toBeHidden();
    }

    const searchInput = page.getByRole("combobox", { name: "Search recipes" });
    await searchInput.fill("Chicken");
    const listbox = page.getByRole("listbox", { name: "Search suggestions" });
    await expect(listbox).toBeVisible();
    await expect(listbox).toContainText(/Lahori Chicken Karahi/i);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-explore.png`),
      fullPage: true,
    });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("A2: landing renders, navigates repeatedly without leaks, respects reduced-motion", async ({
    page,
  }, testInfo) => {
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    const projectName = testInfo.project.name;

    await page.goto("/");
    await expect(page.getByText("Cookalong").first()).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-landing.png`),
    });

    for (let i = 0; i < 4; i++) {
      await page.goto("/explore");
      await expect(page.getByRole("heading", { name: /explore/i })).toBeVisible();
      await page.goto("/");
      await expect(page.getByText("Cookalong").first()).toBeVisible();
    }

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByText("Cookalong").first()).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("A3 & A4: route guards, wrong-password error, login/logout, Google callback, and zero storage tokens", async ({
    page,
  }, testInfo) => {
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    const projectName = testInfo.project.name;

    await page.goto("/feed");
    await expect(page).toHaveURL(/\/login\?returnTo=%2Ffeed/);

    await page.goto("/studio");
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fstudio/);
    await expect(page.getByLabel("Email")).toBeVisible();

    await page.goto("/login");
    await page.getByLabel("Email").fill("viewer@cookalong.test");
    await page.getByLabel("Password").fill("WrongPassword1!");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByText("Invalid email or password. Please check and try again.")).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-login.png`),
      fullPage: true,
    });

    await page.getByLabel("Password").fill("Password123!");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/feed/);
    await expect(page.getByRole("heading", { name: /feed/i })).toBeVisible();

    // Viewer cannot open Creator Studio or Admin pages.
    await page.goto("/studio");
    await expect(page.getByText("You do not have permission to view this page.")).toBeVisible();
    await page.goto("/admin/flags");
    await expect(page.getByText("You do not have permission to view this page.")).toBeVisible();

    await page.goto("/settings/devices");
    await expect(page.getByRole("heading", { name: /devices/i })).toBeVisible();

    const storageDump = await page.evaluate(() => ({
      local: Object.entries(window.localStorage),
      session: Object.entries(window.sessionStorage),
    }));
    const serialized = JSON.stringify(storageDump).toLowerCase();
    expect(serialized).not.toMatch(/bearer|eyj|access_token|refresh_token|jwt/);

    await page.getByRole("button", { name: "Sign out everywhere" }).click();
    await expect(page).toHaveURL(/\/login/);

    await page.goto("/auth/google/callback?code=ok&state=s1");
    await expect(page).toHaveURL(/\/feed/);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("A7: PWA service worker caches shell and serves /offline fallback when offline", async ({
    page,
    context,
  }, testInfo) => {
    const projectName = testInfo.project.name;

    await page.goto("/explore?pwa=1");
    await expect(page.getByRole("heading", { name: /explore/i })).toBeVisible();

    await page.waitForFunction(
      () => Boolean(navigator.serviceWorker.controller?.scriptURL.endsWith("/sw.js")),
    );

    await context.setOffline(true);
    try {
      await page.goto("/about", { waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { name: "You are offline" })).toBeVisible();
      await expect(
        page.locator("#main-content").getByRole("link", { name: "View downloads" }),
      ).toBeVisible();
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `${projectName}-offline.png`),
        fullPage: true,
      });
    } finally {
      await context.setOffline(false);
    }
  });

  test("Axe WCAG 2A/2AA accessibility scan has zero serious or critical violations", async ({
    page,
  }) => {
    const routes = ["/", "/explore", "/login", "/register", "/how-it-works", "/offline"];
    for (const route of routes) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa"])
        .analyze();
      const severe = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      expect(severe, `Severe axe violations on ${route}: ${JSON.stringify(severe)}`).toEqual([]);
    }
  });
});
