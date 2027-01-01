// SPDX-License-Identifier: MIT
import { expect, test } from "@playwright/test";
import { manifest } from "./site";

test("a playable stop can be cancelled, reopened and logged exactly once", async ({ page }) => {
  // Use the built sample module in a real deck stop. Production jobs have their own controls.
  const fixture = structuredClone(manifest);
  fixture.jobs.find(job => job.id === "buildout")!.steps[0]!.playable = "sample";
  await page.route("**/play/manifest.json", route => route.fulfill({ json: fixture }));
  await page.goto("/play/#walk");
  await page.locator('.play-mode [value="quick"]').check();
  await page.locator('[data-enter="quiet"]').click();
  const finish = page.getByRole("button", { name: "Finish the sample" });
  const records = () => page.evaluate(() => window.__play!.state.read().log.filter(e => e.k === "playable.done" || e.k === "job.step"));
  await expect(finish).toBeVisible();
  await page.locator(".deck-panel").getByRole("button", { name: "Close", exact: true }).click();
  await expect(finish).toHaveCount(0);
  expect(await records()).toEqual([]);
  await page.goto("/play/deck/?job=buildout");
  await expect(finish).toBeVisible();
  await finish.evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
  await expect(page.getByRole("button", { name: "TSMC", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "TSMC", exact: true })).toBeVisible();
  expect(await records()).toMatchObject([
    { k: "playable.done", id: "sample", figures: { place: "world" } },
    { k: "job.step", job: "buildout", step: 1, reading: { place: "world" } },
  ]);
});
