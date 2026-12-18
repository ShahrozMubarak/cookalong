import { expect, test } from "@playwright/test";

test("guest can browse or use ingredients without signing in", async ({ page }) => {
  await page.goto("/?landing=1");
  await expect(page.getByTestId("landing-hero")).toBeVisible();
  await expect(page.getByTestId("final-cta-button")).toHaveAttribute("href", "/explore");
  await expect(page.getByRole("link", { name: "Use what I have" })).toHaveAttribute("href", "/fridge");
  const image = page.getByTestId("landing-hero").locator("img");
  await expect.poll(() => image.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("the demo stays usable without speech or motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => Object.defineProperty(window, "speechSynthesis", { value: undefined }));
  await page.goto("/?landing=1");
  await page.getByTestId("landing-hear-recipe").click();
  await page.getByRole("link", { name: /Audio unavailable/ }).click();
  await expect(page.getByText(/Slice the garlic/)).toBeVisible();
  const next = page.getByRole("button", { name: "Next step" });
  await expect(page.getByRole("button", { name: "Previous step" })).toBeDisabled();
  for (let i = 0; i < 3; i++) await next.click();
  await expect(next).toBeDisabled();
  await expect(page.getByText(/Toss the spaghetti/)).toBeVisible();
  await expect(page.locator(".kt-plate")).toHaveCSS("animation-name", "none");
});

test("servings update ingredient quantities within bounds", async ({ page }) => {
  await page.goto("/?landing=1");
  const fewer = page.getByRole("button", { name: "Fewer servings" });
  const more = page.getByRole("button", { name: "More servings" });
  await fewer.click();
  await expect(fewer).toBeDisabled();
  await expect(page.getByText("100 g", { exact: true })).toBeVisible();
  for (let i = 1; i < 8; i++) await more.click();
  await expect(more).toBeDisabled();
  await expect(page.getByText("800 g", { exact: true })).toBeVisible();
});
