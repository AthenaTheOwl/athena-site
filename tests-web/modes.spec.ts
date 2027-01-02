// SPDX-License-Identifier: MIT
import { expect, test, type Locator, type Page } from "@playwright/test";

const start = async (page: Page, mode: string) => {
  await page.goto("/play/#walk");
  await page.locator('.play-mode input[value="' + mode + '"]').check();
  await page.locator('[data-enter="quiet"]').click();
  await expect(page.locator('[data-play-world="deck"]')).toHaveAttribute("data-ready", "true");
  await expect(page.locator("html")).toHaveAttribute("data-play-mode", mode);
};
const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
const current = (page: Page) => page.evaluate(() => window.__play!.state.read());

test("independent mix and mode survive reload and master mute", async ({ page }) => {
  await page.goto("/play/");
  const bar = page.locator("#play-hud");
  await bar.locator("summary").click();
  for (const [bus, value] of [["Music", "0.35"], ["Effects", "0.55"], ["Voice", "0.75"]]) {
    const slider = bar.getByRole("slider", { name: bus + " volume" });
    await slider.fill(value);
    await bar.getByLabel("Mute " + bus.toLowerCase(), { exact: true }).check();
  }
  await bar.getByLabel("Mute effects", { exact: true }).uncheck();
  await bar.getByLabel("Play mode").selectOption("quick");
  await bar.locator("summary").click();
  await bar.locator("[data-sound]").click();
  await expect(bar.locator("[data-sound]")).toHaveText("Mute");
  await bar.locator("[data-sound]").click();
  await page.reload();
  await expect(bar.locator("[data-sound]")).toHaveText("Turn sound on");
  expect((await current(page)).prefs).toMatchObject({
    sound: "off", mode: "quick",
    buses: { music: { volume: 0.35, muted: true }, effects: { volume: 0.55, muted: false }, voice: { volume: 0.75, muted: true } },
  });
  await bar.locator("summary").click();
  await expect(bar.getByLabel("Mute voice", { exact: true })).toBeChecked();
  await expect(bar.getByRole("slider", { name: "Effects volume" })).toHaveValue("0.55");
  await expect(bar.getByLabel("Play mode")).toHaveValue("quick");
});

test("a system motion preference is the first choice until changed", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/play/#walk");
  await expect(page.locator('.play-mode [value="reduced"]')).toBeChecked();
  await page.locator('.play-mode [value="quick"]').check();
  await page.reload();
  await expect(page.locator('.play-mode [value="quick"]')).toBeChecked();
});

for (const touch of [true, false]) {
  test.describe(touch ? "375px touch" : "desktop", () => {
    test.use({ viewport: touch ? { width: 375, height: 760 } : { width: 1280, height: 820 }, hasTouch: touch });
    for (const mode of ["quick", "reduced", "full"]) {
      test(mode + " reaches a real stop, machine and road", async ({ page }) => {
        test.setTimeout(90_000);
        const act = (l: Locator) => touch ? l.tap() : l.click();
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));
        page.on("console", (message) => { if (message.type() === "error") errors.push(message.text() + " at " + message.location().url); });
        await start(page, mode);
        const quick = mode === "quick";
        await expect(page.locator(".stage")).toHaveCount(quick ? 0 : 1);
        const deck = page.locator(".deck-panel");
        if (!quick) await act(deck.getByRole("button", { name: /^Take this job/ }).first());
        await act(deck.getByRole("button", { name: "Commit this plan" }));
        await expect(deck).toContainText("4,833 MW");
        await act(deck.getByRole("button", { name: "Log this reading" }));
        await expect(deck.getByRole("button", { name: "TSMC" })).toBeVisible({ timeout: 15000 });
        await noOverflow(page);

        await page.goto("/play/city/?job=shortfall-fee");
        await expect(page.locator(".city-bench")).toBeVisible();
        await act(page.getByRole("button", { name: "Pull the lever" }));
        await expect(page.locator(".city-act h3")).toHaveText("What do you make of it?", { timeout: 10000 });
        await act(page.locator(".city-act ol button").first());
        await act(page.locator(".city-act").getByRole("button", { name: "Fairly sure" }));
        await expect(page.locator(".city-act")).toHaveAttribute("data-outcome", /right|wrong|partly/);
        await noOverflow(page);
        const cases = page.locator(".city-act a").first();
        await act(cases);
        await expect(page.locator(".case :target")).toHaveCount(1);
        // Opening the next URL aborts any outstanding import. First verify the actual
        // door activity has mounted alongside the selected case and its fallback.
        await expect(page.locator('[data-playable="settlement-rule"] .playable-host')).toBeAttached();
        await expect(page.locator('[data-playable="settlement-rule"] [data-playable-fallback]')).toBeHidden();
        expect((await current(page)).log.filter((e) => e.k === "call.made")).toMatchObject([{ subject: "machine:shortfall-fee", confidence: 2 }]);

        await page.goto("/play/road/");
        const road = page.locator('[data-play-world="road"]');
        await expect(road).toHaveAttribute("data-ready", "true");
        if (quick) await act(road.locator(".road-quick button").first());
        else {
          await act(road.getByRole("button", { name: "Choose a road" }));
          await act(road.getByRole("dialog").getByRole("button").filter({ hasText: /Recorded link|Footpath/ }).first());
        }
        await expect.poll(async () => (await current(page)).log.filter((e) => e.k === "road.taken").length).toBe(1);
        await noOverflow(page);
        await act(road.getByRole(quick ? "link" : "button", { name: /^Open door/ }).first());
        await expect(page).toHaveURL(/\/doors\/\d\d\//);
        await expect.poll(async () => (await current(page)).log.filter((e) => e.k === "door.opened" && e.world === "page").length).toBe(2);
        expect(errors).toEqual([]);
      });
    }
  });
}
