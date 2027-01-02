// Automatic accessibility checks, the keyboard path through the start screen, and reduced motion.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { settle } from "./settle";
import { playRoutes } from "./site";

for (const route of [...playRoutes, "/doors/02/"]) {
  test(`${route} has no serious accessibility violation`, async ({ page }) => {
    await page.goto(route);
    await settle(page);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });
}

/** Presses Tab until the element has focus. False if it never does. */
async function tabTo(page: Page, element: Locator) {
  for (let i = 0; i < 60; i += 1) {
    await page.keyboard.press("Tab");
    if (await element.evaluate((node) => node === document.activeElement)) return true;
  }
  return false;
}

test("the mode group takes one Tab stop and arrow keys reach every mode", async ({ page }) => {
  await page.goto("/play/#walk");
  const buttons = page.locator(".play-mode input");
  await expect(buttons).toHaveCount(3);
  expect(await tabTo(page, buttons.first())).toBe(true);
  for (const value of ["full", "quick", "reduced"]) {
    const selected = page.locator(".play-mode input:checked");
    await expect(selected).toBeFocused();
    await expect(selected).toHaveValue(value);
    await expect(selected).toHaveCSS("outline-style", "solid");
    await expect(page.locator("html")).toHaveAttribute("data-play-mode", value);
    await page.keyboard.press("ArrowRight");
  }
  await expect(buttons.first()).toBeChecked();
  await expect(buttons.first()).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(buttons.last()).toBeChecked();
  await expect(buttons.last()).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator('[data-enter="sound"]')).toBeFocused();
});
test("every Tab stop on the start screen shows where focus is", async ({ page }) => {
  await page.goto("/play/");
  await settle(page);
  const controls = page.locator("main").locator("a[href], button:not([disabled]), input:not([type=radio]), input[type=radio]:checked, select").filter({ visible: true });
  const count = await controls.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i += 1) {
    await page.goto("/play/");
    await settle(page);
    const control = controls.nth(i);
    const label = (await control.textContent())?.trim();
    expect(await tabTo(page, control), `Tab reaches "${label}"`).toBe(true);
    const mark = await control.evaluate((node) => {
      const style = getComputedStyle(node);
      return (style.outlineStyle !== "none" && style.outlineWidth !== "0px") || style.boxShadow !== "none";
    });
    expect(mark, `"${label}" shows focus`).toBe(true);
  }
});

test("Just read is chosen with the keyboard and lands on the home page", async ({ page }) => {
  await page.goto("/play/");
  await settle(page);
  const read = page.locator("main").locator("a, button").filter({ hasText: /just read/i }).first();
  expect(await tabTo(page, read)).toBe(true);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/:\d+\/#read$/);
});

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  for (const route of playRoutes) {
    test(`${route} holds still`, async ({ page }) => {
      await page.goto(route);
      await settle(page);
      await page.waitForTimeout(500);
      const moving = await page.evaluate(() => document.getAnimations()
        .filter((a) => a.playState === "running")
        .map((a) => (a as CSSAnimation).animationName ?? a.constructor.name));
      expect(moving, "no running CSS or web animation").toEqual([]);
      await expect(page.locator("html")).toHaveAttribute("data-play-mode", "reduced");
      const picture = () => page.evaluate(() => [...document.querySelectorAll("canvas")].map((c) => c.toDataURL()).join());
      const before = await picture();
      await page.waitForTimeout(600);
      expect((await picture()) === before, "the drawing does not change while nobody acts").toBe(true);
    });
  }
});
