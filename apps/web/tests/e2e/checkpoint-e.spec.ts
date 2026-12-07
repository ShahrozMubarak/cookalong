import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/checkpoint-e",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Checkpoint E — Block E Advanced, Hardening & Accessibility", () => {
  test("E1–E3: Dawat planner/run mode, Heirloom vaults/export, and Moderation/Admin flows", async ({
    page,
    context,
  }, testInfo) => {
    test.setTimeout(90_000);
    const projectName = testInfo.project.name;

    await context.addCookies([
      { name: "rv_session", value: "mock-creator", url: "http://127.0.0.1:3001" },
    ]);

    // E1: Dawat planner + run mode
    await page.goto("/dawat");
    await expect(page.getByRole("heading", { name: "Dawat Planner" })).toBeVisible();
    const dishButtons = page.getByTestId("dawat-dish-picker").locator("button");
    await dishButtons.nth(0).click();
    await dishButtons.nth(0).click();
    await page.getByRole("button", { name: "Create plan" }).click();
    await expect(page.getByTestId("dawat-start-by")).toBeVisible();
    await page.getByRole("button", { name: "Save plan" }).click();
    await expect(page).toHaveURL(/\/dawat\/d0000000-/);

    await page.goto("/dawat/d0000000-0000-4000-8000-000000000001/run");
    await expect(page.getByTestId("run-item-now").first()).toBeVisible();
    await page.getByRole("button", { name: "Advance +5 min" }).click();
    await expect(page.getByText(/Clock offset: \+5m/)).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-dawat-run.png`),
      fullPage: true,
    });

    // E2: Heirloom vaults + non-member 404 + book export
    await page.goto("/vaults/v0000000-0000-4000-8000-000000000099");
    await expect(page.getByTestId("vault-not-found")).toBeVisible();

    await page.goto("/vaults/v0000000-0000-4000-8000-000000000001");
    await expect(page.getByRole("heading", { name: "Nani's Kitchen Archive" })).toBeVisible();
    await page.getByRole("button", { name: "Export book" }).click();
    await expect(page.getByRole("link", { name: "Download PDF" })).toBeVisible({ timeout: 5000 });
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-vault-detail.png`),
      fullPage: true,
    });

    // E3: Role boundaries & Admin/Mod consoles
    await context.clearCookies();
    await context.addCookies([
      { name: "rv_session", value: "mock-viewer", url: "http://127.0.0.1:3001" },
    ]);
    await page.goto("/mod");
    await expect(page.getByText("You do not have permission to view this page.")).toBeVisible();
    await page.goto("/admin/flags");
    await expect(page.getByText("You do not have permission to view this page.")).toBeVisible();

    // Viewer accepts family vault invite
    await page.goto("/vault-invite/demo-family-invite");
    await expect(page.getByText("Khan Family Classics")).toBeVisible();
    await page.getByRole("button", { name: "Accept invite" }).click();
    await expect(page).toHaveURL(/\/vaults\/v0000000-0000-4000-8000-000000000002/);

    // Admin moderates item + toggles kill-switch + checks costs/metrics
    await context.clearCookies();
    await context.addCookies([
      { name: "rv_session", value: "mock-admin", url: "http://127.0.0.1:3001" },
    ]);
    await page.goto("/mod/items/mod00000-0000-4000-8000-000000000001");
    await expect(page.getByTestId("mod-copy-evidence")).toBeVisible();
    await page.getByRole("button", { name: "Allow", exact: true }).click();
    await expect(page.getByText("Updated verdict: approved", { exact: true }).first()).toBeVisible();

    await page.goto("/admin/flags");
    const row = page.getByTestId("flag-row-ai.images");
    await row.getByRole("button", { name: "Disable" }).click();
    await page.getByRole("button", { name: "Confirm disable" }).click();
    await expect(row.getByText("disabled", { exact: true })).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-admin-flags.png`),
      fullPage: true,
    });
  });

  test("E4–E5: CSP headers and Axe WCAG 2A/2AA audit across all 11 Block E routes", async ({
    page,
    context,
  }, testInfo) => {
    test.setTimeout(90_000);
    const projectName = testInfo.project.name;
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await context.addCookies([
      { name: "rv_session", value: "mock-admin", url: "http://127.0.0.1:3001" },
    ]);

    const routes = [
      "/dawat",
      "/dawat/d0000000-0000-4000-8000-000000000001",
      "/dawat/d0000000-0000-4000-8000-000000000001/run",
      "/vaults",
      "/vaults/v0000000-0000-4000-8000-000000000001",
      "/vault-invite/demo-family-invite",
      "/mod",
      "/mod/items/mod00000-0000-4000-8000-000000000001",
      "/admin/flags",
      "/admin/costs",
      "/admin/metrics",
    ];

    for (const route of routes) {
      const response = await page.goto(route);
      expect(response?.headers()["content-security-policy"]).toContain("default-src 'self'");
      await page.waitForLoadState("networkidle");
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa"])
        .analyze();
      const severe = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      expect(severe, `Severe axe violations on ${route}: ${JSON.stringify(severe)}`).toEqual([]);
    }

    expect(pageErrors).toEqual([]);
    await page.goto("/dawat");
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-dawat-overview.png`),
      fullPage: true,
    });
  });
});
