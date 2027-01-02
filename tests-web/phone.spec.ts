import { expect, test } from "@playwright/test";
import { settle } from "./settle";
import { playRoutes } from "./site";

for (const route of [...playRoutes, "/doors/22/"]) {
  test(`touch at 375px on ${route}`, async ({ page }) => {
    await page.goto(route);
    await settle(page);
    // Emulated WebKit can report zero physical touch points. Check delivery of
    // a real touch event to the page instead of relying on a hardware count.
    await page.evaluate(() => {
      document.addEventListener("touchstart", (event) => {
        if (event.isTrusted && event.touches.length === 1) document.documentElement.dataset.tapped = "yes";
      }, { capture: true, once: true });
    });
    await page.locator("h1").first().tap();
    await expect(page.locator("html")).toHaveAttribute("data-tapped", "yes");
    const width = () => page.evaluate(() => document.documentElement.scrollWidth);
    expect(await width()).toBeLessThanOrEqual(375);
    if (route === "/play/extra-50/") {
      await page.getByRole("button", { name: "Options" }).tap();
      await expect(page.getByRole("dialog")).toBeInViewport({ ratio: 1 });
      await page.locator("[data-display]").tap();
      await page.getByRole("button", { name: "Reduced motion" }).tap();
      await page.getByRole("button", { name: "Done" }).tap();
      await page.getByRole("button", { name: "Keep the $65 fee" }).tap();
      await page.locator("[data-level]").selectOption("2");
      await page.locator("[data-sign]").tap();
      await page.locator("[data-change]").tap();
      await expect(page.locator("[data-screen=buyer]")).toContainText("$1,900");
      await page.getByRole("button", { name: "See receipt" }).tap();
      await expect(page.locator("[data-screen=receipt]")).toContainText("$150");
      expect(await width()).toBeLessThanOrEqual(375);
    } else if (route.startsWith("/play/")) {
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
