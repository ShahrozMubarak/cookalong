import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/checkpoint-d",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Checkpoint D — Block D Creator Studio Verification & Accessibility", () => {
  test("D1–D5: Onboard, Builder, Fake Mic Recorder/Uploads, AI Build/Review Guard & v1->v2 Publish", async ({
    page,
    context,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    await context.addInitScript(() => {
      class MockMediaRecorder {
        static isTypeSupported = () => true;
        state = "inactive";
        mimeType = "audio/webm";
        ondataavailable: ((ev: { data: Blob }) => void) | null = null;
        onstop: (() => void) | null = null;
        start() {
          this.state = "recording";
          this.ondataavailable?.({ data: new Blob(["checkpoint-d-audio"], { type: "audio/webm" }) });
        }
        pause() {
          this.state = "paused";
        }
        resume() {
          this.state = "recording";
        }
        stop() {
          this.state = "inactive";
          this.onstop?.();
        }
      }
      (window as unknown as { MediaRecorder: unknown }).MediaRecorder = MockMediaRecorder;
      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: {
          enumerateDevices: async () => [
            { deviceId: "mic-studio", kind: "audioinput", label: "Studio Mic" },
          ],
          getUserMedia: async () => ({ getTracks: () => [{ stop: () => {} }] }),
        },
      });
    });

    await context.addCookies([
      { name: "rv_session", value: "mock-viewer", url: "http://127.0.0.1:3001" },
    ]);

    // D1: Viewer denied /studio -> onboards to creator
    await page.goto("/studio");
    await expect(page.getByText("You do not have permission to view this page.")).toBeVisible();

    await page.goto("/studio/onboard");
    await page.getByLabel("Channel name").fill("Checkpoint Kitchen");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Become a creator" }).click();
    await page.waitForURL(/\/studio$/);
    await expect(page.getByRole("heading", { name: "Creator Studio" })).toBeVisible();

    // D2: Create draft, edit allergens, paste ingredients
    await page.goto("/studio/recipes/new");
    await page.getByLabel("Recipe title").fill("Checkpoint D Nihari");
    await page.getByRole("button", { name: "Create draft" }).click();
    await page.waitForURL(/\/studio\/recipes\/.*\/edit\?tab=details/);

    await page.getByLabel("peanut").check();
    await expect(page.getByLabel("Detected allergens")).toContainText("peanut");

    await page.getByRole("tab", { name: /Ingredients/i }).click();
    await page.getByRole("button", { name: "Paste list" }).click();
    await page.getByRole("textbox", { name: "Paste ingredient lines" }).fill("500 g beef shank\n2 tbsp ghee");
    await page.getByRole("button", { name: "Add parsed ingredients" }).click();
    await expect(page.locator('input[value="500 g beef shank"]').first()).toBeVisible();

    // D3: Record step audio & view Upload Manager queue
    await page.getByRole("tab", { name: /Steps/i }).click();
    await page.getByRole("button", { name: "Start recording" }).first().click();
    await page.getByRole("button", { name: "Stop recording" }).click();
    await page.getByRole("button", { name: "Use this recording" }).click();
    await expect(page.getByText(/Attached audio clip:/i).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Uploads/i })).toBeVisible();

    // D4: AI Build, Review, Preview Honesty Guard & Approve
    await page.getByRole("tab", { name: "AI", exact: true }).click();
    await page.getByRole("button", { name: "Estimate & build (Magic)" }).click();
    await page.getByRole("button", { name: "Start AI build" }).click();
    await expect(page.getByText("Creator AI review")).toBeVisible({ timeout: 10000 });
    await expect(page.getByText("AI generated", { exact: true }).first()).toBeVisible();

    await page.getByRole("button", { name: "Preview in cooking mode" }).click();
    await expect(page.getByText(/AI generated visual for/i)).toHaveCount(0);

    await page.getByRole("tab", { name: "AI", exact: true }).click();
    await page.getByRole("button", { name: "Approve" }).first().click();
    await expect(page.getByText("Images pending: 0")).toBeVisible();

    // D5: Publish v1 -> v2 with changelog
    await page.getByRole("button", { name: "Continue to publish" }).click();
    await page.getByRole("button", { name: "Publish recipe" }).click();
    await expect(page.getByText("Recipe published", { exact: true }).first()).toBeVisible();

    await page.getByLabel(/Version changelog/i).fill("Added step 1 narration and visual");
    await page.getByRole("button", { name: "Publish recipe" }).click();
    await expect(page.getByText("v2", { exact: true })).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-studio-builder.png`),
      fullPage: true,
    });
  });

  test("D6: Analytics, CSV export, Inbox, Insights, AI Ledger & Settings", async ({
    page,
    context,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    await context.addCookies([
      { name: "rv_session", value: "mock-creator", url: "http://127.0.0.1:3001" },
    ]);

    await page.goto("/studio/recipes/20000000-0000-4000-8000-000000000001/analytics");
    await expect(page.getByText("1,450", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Export CSV" }).click();
    await expect(page.getByText("Analytics CSV exported", { exact: true }).first()).toBeVisible();

    await page.getByRole("tab", { name: "Retention" }).click();
    await expect(page.getByRole("img", { name: "Audience retention curve" })).toBeVisible();
    await page.getByRole("tab", { name: "Steps" }).click();
    await expect(page.getByRole("link", { name: "Edit this step" }).first()).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-analytics.png`),
      fullPage: true,
    });

    await page.goto("/studio/inbox");
    await page.getByRole("button", { name: "Mark read" }).first().click();
    await expect(page.getByText("1 unread")).toBeVisible();

    await page.goto("/studio/insights");
    await expect(page.getByRole("link", { name: "Fix this" }).first()).toBeVisible();

    await page.goto("/studio/ai");
    await expect(page.getByText("Credits remaining")).toBeVisible();

    await page.goto("/studio/settings");
    await page.getByLabel("Grams for katori").fill("160");
    await page.getByRole("button", { name: "Save Studio settings" }).click();
    await expect(page.getByText("Studio settings saved", { exact: true }).first()).toBeVisible();
  });

  test("D7: Axe WCAG 2A/2AA audit & zero runtime page errors across all 10 Studio routes", async ({
    page,
    context,
  }, testInfo) => {
    test.setTimeout(90_000);
    const projectName = testInfo.project.name;
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await context.addCookies([
      { name: "rv_session", value: "mock-creator", url: "http://127.0.0.1:3001" },
    ]);

    const routes = [
      "/studio",
      "/studio/onboard",
      "/studio/recipes",
      "/studio/recipes/new",
      "/studio/recipes/20000000-0000-4000-8000-000000000001/edit",
      "/studio/recipes/20000000-0000-4000-8000-000000000001/analytics",
      "/studio/inbox",
      "/studio/insights",
      "/studio/ai",
      "/studio/settings",
    ];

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

    expect(pageErrors).toEqual([]);
    await page.goto("/studio");
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-studio-overview.png`),
      fullPage: true,
    });
  });
});
