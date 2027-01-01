import { expect, test } from "@playwright/test";
import { settle } from "./settle";
import { playRoutes } from "./site";

for (const route of [...playRoutes, "/doors/22/"]) {
  test(`touch at 375px on ${route}`, async ({ page }) => {
    await page.goto(route);
    expect(await page.evaluate(() => navigator.maxTouchPoints)).toBeGreaterThan(0);
    await settle(page);
    const width = () => page.evaluate(() => document.documentElement.scrollWidth);
    expect(await width()).toBeLessThanOrEqual(375);
    if (route.startsWith("/play/")) {
      const hud = page.locator("#play-hud");
      await hud.locator("summary").tap();
      await expect(hud.locator("form")).toBeInViewport({ ratio: 1 });
      await hud.locator("summary").tap();
    }
    if (route === "/play/deck/") {
      await page.getByRole("button", { name: "Take this job" }).first().tap();
      await page.getByRole("button", { name: "Commit this plan" }).tap({ timeout: 15_000 });
      await expect(page.locator(".deck-panel")).toContainText("2,167 MW");
      expect(await width()).toBeLessThanOrEqual(375);
      await page.getByRole("button", { name: "Log this reading" }).tap();
      await expect(page.getByRole("button", { name: "TSMC", exact: true })).toBeVisible({ timeout: 15_000 });
    }
  });
}
