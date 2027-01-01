import { expect, test } from "@playwright/test";

const routes = ["/play/", "/play/deck/", "/play/city/", "/play/road/", "/play/sky/", "/play/book/", "/doors/02/", "/doors/26/"];

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  for (const route of routes) {
    test(`${route} has one heading and links`, async ({ page }) => {
      const response = await page.goto(route);
      expect(response?.status()).toBe(200);
      await expect(page.locator("h1")).toHaveCount(1);
      expect(await page.locator("main a[href]").count()).toBeGreaterThan(0);
    });
  }
});
