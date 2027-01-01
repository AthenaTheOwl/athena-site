// Pictures for a person to look at. Nothing is compared.
import { test } from "@playwright/test";
import { settle } from "./settle";
import { playRoutes } from "./site";

test.skip(({ browserName }) => browserName !== "chromium", "One set is enough");

for (const [width, height] of [[390, 844], [768, 1024], [1440, 900]]) {
  for (const route of [...playRoutes, "/doors/02/"]) {
    test(`picture of ${route} at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(route);
      await settle(page);
      const name = route.replace(/^\/|\/$/g, "").replace(/\//g, "-");
      await page.screenshot({ path: `test-results/screens/${name}-${width}.png`, fullPage: true });
    });
  }
}
