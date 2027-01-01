import { expect, type Page } from "@playwright/test";

/**
 * Waits for the page to load and for every world and panel on it to start.
 * Waiting for a quiet network is unreliable in Firefox, so this uses the shell's own ready mark.
 */
export async function settle(page: Page) {
  await page.waitForLoadState("load");
  for (const host of await page.locator("[data-play-world], [data-play-panel]").all()) {
    await expect(host).toHaveAttribute("data-ready", "true");
  }
  // Time for a late error to reach the console.
  await page.waitForTimeout(250);
}
