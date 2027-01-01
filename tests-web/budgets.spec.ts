// What a first visit to a page downloads, as it would travel: text gzipped, the rest as is.
import { gzipSync } from "node:zlib";
import { expect, test, type Page, type Response } from "@playwright/test";
import { playRoutes, SAMPLE } from "./site";

const KB = 1024;
test.skip(({ browserName }) => browserName !== "chromium", "Bytes are the same in every browser");

async function weigh(page: Page, route: string) {
  const responses: Response[] = [];
  page.on("response", (response) => responses.push(response));
  await page.goto(route);
  await page.waitForLoadState("networkidle");
  let total = 0, images = 0;
  for (const response of responses) {
    const body = await response.body();
    const type = response.headers()["content-type"] ?? "";
    const size = /text|javascript|json|svg/.test(type) ? gzipSync(body).length : body.length;
    total += size;
    if (type.startsWith("image/")) images += size;
  }
  return { total, images };
}

for (const route of playRoutes.filter((r) => r !== SAMPLE)) {
  test(`${route} stays within its download limit`, async ({ page }) => {
    const { total, images } = await weigh(page, route);
    const limit = route === "/play/" ? 60 * KB : 750 * KB;
    console.log(`${route}: ${(total / KB).toFixed(1)} KB of ${limit / KB} KB, images ${(images / KB).toFixed(1)} KB`);
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThanOrEqual(limit);
    expect(images).toBeLessThanOrEqual(500 * KB);
  });
}
