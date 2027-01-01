// SPDX-License-Identifier: MIT
import { expect, test, type Page } from "@playwright/test";

// Observe the requests while still running the site's sound engine.
async function listen(page: Page, path = "/play/city/") {
  await page.goto(path);
  await expect(page.locator('[data-play-world="city"]')).toHaveAttribute("data-ready", "true");
  return page.evaluateHandle(() => {
    const sound = window.__play!.sound;
    const calls = { cues: [] as string[], levels: [] as number[], lines: [] as string[] };
    const cue = sound.cue.bind(sound), level = sound.setIntensity.bind(sound), say = sound.say.bind(sound);
    sound.cue = (name) => { calls.cues.push(name); cue(name); };
    sound.setIntensity = (n) => { calls.levels.push(n); level(n); };
    sound.say = (id, ...args) => { calls.lines.push(id); return say(id, ...args); };
    return calls;
  });
}

test("a direct City arrival waits for sound and does not greet again on unmute", async ({ page }) => {
  const heard = await listen(page);
  const toggle = page.locator("#play-hud [data-sound]");
  await toggle.click();
  await expect.poll(async () => (await heard.jsonValue()).lines).toEqual(["city-arrival"]);
  await toggle.click();
  await expect.poll(() => page.evaluate(() => window.__play!.sound.state)).toBe("muted");
  await toggle.click();
  await expect.poll(() => page.evaluate(() => window.__play!.sound.state)).toBe("running");
  expect((await heard.jsonValue()).lines).toEqual(["city-arrival"]);
});

test("the lever sounds on each pull, the arrangement grows once per machine and survives a mode change", async ({ page }) => {
  const heard = await listen(page, "/play/city/?job=shortfall-fee");
  const hud = page.locator("#play-hud");
  await hud.locator("[data-sound]").click();
  await expect.poll(() => page.evaluate(() => window.__play!.sound.state)).toBe("running");
  expect((await heard.jsonValue()).lines).toEqual([]);
  const act = page.locator(".city-act");
  for (let i = 0; i < 2; i++) {
    if (i) await act.getByRole("button", { name: "Set it again" }).click();
    await page.getByRole("button", { name: "Pull the lever" }).press("Enter");
    await expect(act.locator("h3")).toHaveText("What do you make of it?", { timeout: 10_000 });
    await act.locator("ol button").first().click();
    await act.getByRole("button", { name: "Fairly sure" }).click();
    await expect(act).toHaveAttribute("data-outcome", /right|wrong|partly/);
  }
  const before = await heard.jsonValue();
  expect(before.cues.filter((c) => c === "lever")).toHaveLength(2);
  expect(before.levels).toEqual([1]);
  await hud.locator("summary").click();
  await hud.getByLabel("Play mode").selectOption("quick");
  await expect(page.locator(".city-quick")).toBeAttached();
  expect((await heard.jsonValue()).levels.at(-1)).toBe(1);
});
