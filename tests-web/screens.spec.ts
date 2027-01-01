// Check for overflow and keep a picture for visual review.
import { expect, test } from "@playwright/test";
import { settle } from "./settle";
import { playRoutes } from "./site";

test.skip(({ browserName }) => browserName !== "chromium", "One set is enough");

for (const [width, height] of [[375, 812], [390, 844], [768, 1024], [1440, 900]]) {
  for (const route of [...playRoutes, "/doors/02/"]) {
    test(`picture of ${route} at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(route);
      await settle(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const name = route.replace(/^\/|\/$/g, "").replace(/\//g, "-");
      await page.screenshot({ path: `test-results/screens/${name}-${width}.png`, fullPage: true });
    });
  }
}
