import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/stage-20",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Stage 20 — Studio Analytics, Inbox, Insights & AI Usage", () => {
  test("creator explores 8 analytics tabs, exports CSV, triages Inbox, checks Insights & AI ledger", async ({
    page,
    context,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    await context.addCookies([
      { name: "rv_session", value: "mock-creator", url: "http://127.0.0.1:3001" },
    ]);

    // 1. Recipe Analytics across tabs
    await page.goto("/studio/recipes/20000000-0000-4000-8000-000000000001/analytics");
    await expect(page.getByRole("heading", { name: "Recipe Analytics" })).toBeVisible();
    await expect(page.getByText("1,450", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Export CSV" }).click();
    await expect(page.getByText("Analytics CSV exported", { exact: true }).first()).toBeVisible();

    await page.getByRole("tab", { name: "Retention" }).click();
    await expect(page.getByRole("img", { name: "Audience retention curve" })).toBeVisible();

    await page.getByRole("tab", { name: "Steps" }).click();
    await expect(page.getByRole("link", { name: "Edit this step" }).first()).toBeVisible();

    await page.getByRole("tab", { name: "Audience" }).click();
    await expect(page.getByText(/Time-of-day cooking heatmap/i)).toBeVisible();

    await page.getByRole("tab", { name: "Traffic" }).click();
    await page.getByRole("tab", { name: "Comments" }).click();
    await page.getByRole("tab", { name: "Versions" }).click();
    await expect(page.getByText("improved", { exact: true })).toBeVisible();
    await page.getByRole("tab", { name: "Insights" }).click();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-recipe-analytics.png`),
      fullPage: true,
    });

    // Empty state analytics
    await page.goto("/studio/recipes/20000000-0000-4000-8000-000000000001/analytics?empty=1");
    await expect(page.getByText("Not enough listens yet")).toBeVisible();

    // 2. Studio Inbox
    await page.goto("/studio/inbox");
    await expect(page.getByRole("heading", { name: "Creator Inbox" })).toBeVisible();
    await expect(page.getByText("2 unread")).toBeVisible();
    await page.getByRole("button", { name: "Mark read" }).first().click();
    await expect(page.getByText("1 unread")).toBeVisible();

    // 3. Studio Insights
    await page.goto("/studio/insights");
    await expect(page.getByRole("heading", { name: "Studio Insights" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Fix this" }).first()).toBeVisible();

    // 4. Studio AI Credits & Usage
    await page.goto("/studio/ai");
    await expect(page.getByRole("heading", { name: "AI Credits & Usage" })).toBeVisible();
    await expect(page.getByText("Credits remaining")).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-studio-ai-usage.png`),
      fullPage: true,
    });
  });
});
