import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/stage-24",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Stage 24 — Security Headers, XSS, Open-Redirect & Edge Hardening", () => {
  test.setTimeout(90_000);

  test("verifies CSP/security headers, blocks open-redirect, neutralizes XSS, and survives offline/multi-tab/throttle edge cases", async ({
    page,
    context,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    const cspViolations: string[] = [];
    const dialogTriggers: string[] = [];
    const pageErrors: string[] = [];

    page.on("dialog", async (dialog) => {
      dialogTriggers.push(dialog.message());
      await dialog.dismiss();
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (e) => {
        (window as unknown as { __cspViolations?: string[] }).__cspViolations = [
          ...((window as unknown as { __cspViolations?: string[] }).__cspViolations ?? []),
          `${e.violatedDirective}:${e.blockedURI}`,
        ];
      });
    });

    // 1. Check security & CSP headers on SSR response
    const homeRes = await page.goto("/");
    expect(homeRes).not.toBeNull();
    const headers = homeRes!.headers();
    expect(headers["content-security-policy"]).toContain("default-src 'self'");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");

    // 2. Open-redirect attempt via /login?returnTo=//evil.com/steal stays on app origin
    await page.goto("/login?returnTo=//evil.com/steal");
    await page.getByLabel("Email").fill("viewer@cookalong.test");
    await page.getByLabel("Password").fill("Password123!");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).not.toHaveURL(/evil\.com/);
    await expect(page).toHaveURL(/127\.0\.0\.1:3001\/feed/);

    // Check CSP violations on /feed
    const recordedCsp = await page.evaluate(
      () => (window as unknown as { __cspViolations?: string[] }).__cspViolations ?? [],
    );
    cspViolations.push(...recordedCsp);
    expect(cspViolations).toEqual([]);

    // 3. XSS + Urdu RTL + Emoji inside /vaults renders inert and fits viewport
    await context.addCookies([
      { name: "rv_session", value: "mock-creator", url: "http://127.0.0.1:3001" },
    ]);
    await page.goto("/vaults");
    const xssPayload = '<img src=x onerror="alert(1)"> بریانی 🍛🔥';
    await page.getByLabel("Vault name").fill(xssPayload);
    await page.getByRole("button", { name: "Create vault" }).click();
    await expect(page.getByRole("link", { name: xssPayload })).toBeVisible();
    expect(dialogTriggers).toEqual([]);

    if (projectName === "mobile") {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
    }

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-xss-rtl-vaults.png`),
      fullPage: true,
    });

    // 4. Double-tap Save action & slow-network handling on recipe page
    await page.route("**/api/v1/recipes/*", async (route) => {
      await new Promise((r) => setTimeout(r, 150));
      await route.continue();
    });
    await page.goto("/r/lahori-chicken-karahi");
    await expect(page.getByRole("heading", { name: "Lahori Chicken Karahi" })).toBeVisible();
    const saveBtn = page.getByRole("button", { name: /^(Save|Saved)$/i }).first();
    await saveBtn.dblclick();
    await expect(saveBtn).toBeVisible();

    // 5. Offline/online flapping + 2 tabs in cooking mode
    await page.goto("/cook/20000000-0000-4000-8000-000000000001");
    await expect(page.getByRole("heading", { name: "Step 1 / 4" })).toBeVisible();
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByRole("heading", { name: "Step 2 / 4" })).toBeVisible();

    await context.setOffline(true);
    await expect(page.getByRole("heading", { name: "Step 2 / 4" })).toBeVisible();
    await context.setOffline(false);

    // Second tab opens same recipe cooking session cleanly without crash
    const secondTab = await context.newPage();
    await secondTab.goto("/cook/20000000-0000-4000-8000-000000000001");
    await expect(secondTab.getByRole("heading", { name: /Step \d+ \/ 4/ })).toBeVisible();
    await secondTab.close();

    // 6. Session expiry 401 redirect on protected route
    await context.clearCookies();
    await page.goto("/dawat");
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fdawat/);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-session-expiry-login.png`),
      fullPage: true,
    });

    expect(pageErrors).toEqual([]);
  });
});
