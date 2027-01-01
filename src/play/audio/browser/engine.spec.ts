import { expect, test, type Page } from "@playwright/test";
import { harness } from "./playwright.config";

async function open(page: Page, setup: string): Promise<void> {
  await page.goto(harness);
  await page.waitForFunction(() => window.lab);
  await page.evaluate(setup);
  await page.evaluate(() => { document.querySelector("#start")!.addEventListener("click", () => void window.engine.unlock()); });
}
const state = (page: Page) => page.evaluate(() => window.engine.state);
const level = (page: Page) => page.evaluate(() => window.lab.level());
const plain = "window.engine = new lab.SoundEngine(); engine.setWorld('deck')";

test("is silent and makes no audio context before a gesture, then plays", async ({ page }) => {
  await open(page, `${plain}; engine.setIntensity(2); engine.cue("open"); engine.setVolume(0.5); engine.setMuted(true); engine.setMuted(false)`);
  expect(await state(page)).toBe("locked");
  expect(await page.evaluate(() => window.lab.contexts.length)).toBe(0);
  await page.click("#start");
  await expect.poll(() => state(page)).toBe("running");
  await expect.poll(() => level(page)).toBeGreaterThan(0.001);
  expect(await page.evaluate(() => window.lab.contexts.length)).toBe(1);
});

test("mute fades to silence, rests the clock, and comes back", async ({ page }) => {
  await open(page, `${plain}; window.told = []; engine.onState((s) => told.push(s))`);
  await page.click("#start");
  await expect.poll(() => level(page)).toBeGreaterThan(0.001);
  await page.evaluate(() => window.engine.setMuted(true));
  await expect.poll(() => page.evaluate(() => window.lab.contexts[0].state)).toBe("suspended");
  expect(await state(page)).toBe("muted");
  await page.evaluate(() => window.engine.setMuted(false));
  await expect.poll(() => state(page)).toBe("running");
  await expect.poll(() => level(page)).toBeGreaterThan(0.001);
  expect(await page.evaluate("told")).toEqual(expect.arrayContaining(["running", "muted"]));
});

test("volume zero is silent", async ({ page }) => {
  await open(page, `${plain}; engine.setVolume(0)`);
  await page.click("#start");
  await expect.poll(() => state(page)).toBe("running");
  await page.waitForTimeout(1500);
  expect(await level(page)).toBeLessThan(0.00001);
});

test("a hidden tab goes quiet and returns", async ({ page }) => {
  await open(page, plain);
  await page.click("#start");
  await expect.poll(() => state(page)).toBe("running");
  const hide = (hidden: boolean) => page.evaluate((hidden) => {
    Object.defineProperty(document, "hidden", { value: hidden, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
  await hide(true);
  await expect.poll(() => state(page)).toBe("suspended");
  await hide(false);
  await expect.poll(() => state(page)).toBe("running");
});

test("files play when listed, fall back to the score when missing, and are not fetched when saving data", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => { if (r.url().includes("missing")) asked.push(r.url()); });
  await open(page, "window.engine = new lab.SoundEngine({ saveData: false, stems: (w, l) => l === 'bed' ? { url: w === 'deck' ? lab.toneStem() : '/missing.m4a', gain: 1 } : null }); engine.setWorld('deck')");
  await page.click("#start");
  await expect.poll(() => level(page), { timeout: 15_000 }).toBeGreaterThan(0.05); // the tone is far louder than the score
  await page.evaluate(() => window.engine.setWorld("road"));
  await expect.poll(() => asked.length).toBe(1);
  await expect.poll(() => level(page), { timeout: 20_000 }).toBeLessThan(0.05);
  await page.waitForTimeout(1000);
  expect(await level(page)).toBeGreaterThan(0.0005);

  await open(page, "window.engine = new lab.SoundEngine({ saveData: true, stems: () => ({ url: '/missing.m4a', gain: 1 }) }); engine.setWorld('deck')");
  await page.click("#start");
  await expect.poll(() => level(page)).toBeGreaterThan(0.001);
  expect(asked).toHaveLength(1);
});

test("captions run with the clip, and when sound is locked", async ({ page }) => {
  await open(page, `
    window.heard = []; lab.onCaption((c) => heard.push(c && c.text));
    window.engine = new lab.SoundEngine({
      clips: [{ id: "a", seconds: 1, lines: [{ at: 0, text: "One." }, { at: 0.5, text: "Two." }], source: "s", licence: "l" }],
      clipUrl: () => lab.toneStem(),
    }); engine.setWorld("deck")`);
  await page.evaluate("engine.say('a')");
  expect(await page.evaluate("heard")).toEqual(["One.", "Two.", null]);
  await page.click("#start");
  await expect.poll(() => state(page)).toBe("running");
  const said = page.evaluate("engine.say('a')");
  await expect.poll(() => level(page), { intervals: [50] }).toBeGreaterThan(0.05);
  await said;
  expect(await page.evaluate("heard.slice(3)")).toEqual(["One.", "Two.", null]);
  await expect.poll(() => level(page)).toBeLessThan(0.05);
  await page.evaluate("engine.say('nothing')");
});
