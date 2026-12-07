import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { MOCK_RECIPES } from "../../src/mocks/fixtures/recipes";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/stage-10",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

const STEP_SAMPLE_WAV_SHA256 =
  "6ed709be54017653c6b25f203b641da044248498d3a909113aa0fa10a99a4648";

test.describe("Stage 10: Offline Downloads, Range 206 SW & Offline Cooking — Desktop & Mobile", () => {
  test("downloads pack, verifies Range 206 offline media, cooks offline on reload, and syncs on reconnect", async ({
    page,
    context,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    const recipe = MOCK_RECIPES.find((r) => r.slug === "lahori-chicken-karahi")!;
    let syncedEventsCount = 0;

    // Enable Serwist /sw.js cleanly without mockServiceWorker.js collision, and authenticate cookie for /downloads
    await page.addInitScript(() => {
      window.localStorage.setItem("cookalong.enable_sw_in_mock", "1");
    });
    await context.addCookies([
      {
        name: "rv_session",
        value: "stage10-viewer-session",
        url: "http://127.0.0.1:3001",
      },
    ]);

    // Mock API endpoints via Playwright route when SW mode is forced
    await page.route("**/api/v1/**", async (route) => {
      const url = route.request().url();
      const method = route.request().method();

      if (url.includes("/v1/auth/me") || /\/v1\/me(\?|$)/.test(url)) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            id: "10000000-0000-4000-8000-000000000001",
            handle: "ayesha_cooks",
            display_name: "Ayesha Khan",
            email: "viewer@cookalong.test",
            email_verified: true,
            role: "viewer",
            prefs: { avoid_allergens: [] },
          }),
        });
      }
      if (url.includes("/v1/flags")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ flags: { "voice.control": true } }),
        });
      }
      if (url.includes("/offline-pack")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            recipe_id: recipe.id,
            version_id: recipe.current_version_id,
            version_no: recipe.version_no,
            etag: `"offline-${recipe.id}-v1"`,
            schema_version: 1,
            tier: "standard",
            total_bytes: 80044,
            data: {
              recipe_id: recipe.id,
              title: recipe.title,
              recipe_detail: recipe,
            },
            assets: [
              {
                id: "85000000-0000-4000-8000-000000000001",
                role: "step_audio",
                kind: "audio",
                url: "/fixtures/step-sample.wav",
                bytes: 80044,
                sha256: STEP_SAMPLE_WAV_SHA256,
                mime: "audio/wav",
              },
            ],
          }),
        });
      }
      if (url.includes("/v1/offline/downloads")) {
        return route.fulfill({
          status: method === "POST" ? 201 : 200,
          contentType: "application/json",
          body: JSON.stringify({ id: recipe.id, recipe_id: recipe.id, data: [] }),
        });
      }
      if (url.includes("/v1/offline/check")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ updates: [], up_to_date: [recipe.id] }),
        });
      }
      if (url.includes("/v1/offline/events")) {
        const body = JSON.parse(route.request().postData() ?? "{}");
        syncedEventsCount += Array.isArray(body.events) ? body.events.length : 0;
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            accepted_count: syncedEventsCount,
            rejected_count: 0,
            accepted: [],
            rejected: [],
            synced_session_ids: [],
          }),
        });
      }
      if (url.includes("/transcript")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ id: "t1", words: [] }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [], versions: [], states: {} }),
      });
    });

    // 1. Open recipe page & ensure /sw.js is controlling
    await page.goto(`/r/${recipe.slug}?pwa=1`);
    await page.waitForFunction(
      () => Boolean(navigator.serviceWorker.controller?.scriptURL.endsWith("/sw.js")),
    );

    // 2. Download Standard offline pack
    await page.getByRole("button", { name: /^Download$/i }).first().click();
    await page.getByRole("button", { name: "Download Standard" }).click();
    await expect(page.getByRole("button", { name: /Downloaded/i }).first()).toBeVisible();

    // 3. Visit /downloads and verify pack + storage meter
    await page.goto("/downloads");
    await expect(page.getByRole("heading", { name: "Offline Downloads" })).toBeVisible();
    await expect(page.getByTestId("offline-packs-list")).toContainText(recipe.title);
    await expect(page.getByTestId("offline-packs-list")).toContainText("Ready");
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}.png`),
      fullPage: true,
    });
    await page.waitForLoadState("networkidle");

    // 4. Go offline -> verify Range 206 Partial Content from Serwist SW & offline cook reload
    await context.setOffline(true);
    try {
      const rangeCheck = await page.evaluate(async () => {
        const res = await fetch("/fixtures/step-sample.wav", {
          headers: { Range: "bytes=0-1023" },
        });
        const buf = await res.arrayBuffer();
        return {
          status: res.status,
          contentRange: res.headers.get("Content-Range"),
          acceptRanges: res.headers.get("Accept-Ranges"),
          byteLength: buf.byteLength,
        };
      });
      expect(rangeCheck.status).toBe(206);
      expect(rangeCheck.contentRange).toBe("bytes 0-1023/80044");
      expect(rangeCheck.acceptRanges).toBe("bytes");
      expect(rangeCheck.byteLength).toBe(1024);

      // Navigate directly & reload cooking mode offline -> hydrates from offline pack / cache & advances step
      await page.goto(`/cook/${recipe.id}`, { waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { name: "Step 1 / 4" })).toBeVisible();
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { name: "Step 1 / 4" })).toBeVisible();
      await page.getByRole("button", { name: "Next" }).click();
      await expect(page.getByRole("heading", { name: "Step 2 / 4" })).toBeVisible();
    } finally {
      await context.setOffline(false);
    }

    // 5. Reconnect triggers outbox flush to POST /v1/offline/events
    await page.waitForLoadState("load").catch(() => undefined);
    try {
      await page.evaluate(() => {
        window.dispatchEvent(new Event("online"));
      });
    } catch {
      // Chrome reconnect navigation already triggers PwaRuntime mount flush
    }
    await expect.poll(() => syncedEventsCount, { timeout: 10_000 }).toBeGreaterThan(0);
  });
});
