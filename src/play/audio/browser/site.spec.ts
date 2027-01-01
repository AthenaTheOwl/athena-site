import { expect, test, type Page } from "@playwright/test";

interface Sample { wall: number; clock: number; level: number; path: string }
declare global { interface Window { heard: { contexts: AudioContext[]; samples: Sample[] } } }

/** Records the audio clock and the level sent to the speakers 20 times a second, across page changes. */
async function listen(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const heard = (window.heard = { contexts: [] as AudioContext[], samples: [] as Sample[] });
    const connect = AudioNode.prototype.connect as (this: AudioNode, ...args: unknown[]) => AudioNode;
    AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
      const ctx = this.context;
      if (ctx instanceof AudioContext && args[0] === ctx.destination) {
        heard.contexts.push(ctx);
        const tap = ctx.createAnalyser(), data = new Float32Array((tap.fftSize = 8192));
        connect.call(this, tap);
        setInterval(() => {
          tap.getFloatTimeDomainData(data);
          const level = Math.sqrt(data.reduce((sum, x) => sum + x * x, 0) / data.length);
          heard.samples.push({ wall: performance.now() / 1000, clock: ctx.currentTime, level, path: location.pathname });
        }, 50);
      }
      return connect.apply(this, args);
    } as typeof AudioNode.prototype.connect;
  });
}

const state = (page: Page) => page.evaluate(() => window.__play?.sound.state);

test("a deep link stays silent until a click, then plays", async ({ page }) => {
  await listen(page);
  await page.goto("/play/city/");
  await page.waitForFunction(() => window.__play);
  expect(await state(page)).toBe("locked");
  expect(await page.evaluate(() => window.heard.contexts.length)).toBe(0);
  await page.evaluate(() => {
    const button = document.body.appendChild(document.createElement("button"));
    button.id = "unlock-test";
    button.style.cssText = "position:fixed;top:0;left:0;z-index:9999";
    button.textContent = "Sound";
    button.onclick = () => { void window.__play!.sound.unlock(); window.__play!.sound.setWorld("city"); };
  });
  await page.click("#unlock-test");
  await expect.poll(() => state(page)).toBe("running");
  await expect.poll(() => page.evaluate(() => window.heard.samples.at(-1)!.level)).toBeGreaterThan(0.001);
});

const main = (page: Page) => page.locator("h1").first();

test("one audio clock runs without a break from a level to home, to an essay and back", async ({ page }) => {
  await listen(page);
  await page.goto("/play/deck/");
  await page.locator("#play-hud [data-sound]").click();
  await expect.poll(() => state(page)).toBe("running");
  await page.waitForTimeout(2000); // past the first fade in
  const from = await page.evaluate(() => window.heard.samples.length);

  await page.locator("nav a[href='/']").first().click();
  await expect(page).toHaveURL((url) => url.pathname === "/");
  await expect(main(page)).toHaveText("Vignesh Gopalakrishnan");
  await page.waitForTimeout(3000);
  await page.locator("main a[href^='/essays/']:not([href='/essays/'])").first().click();
  await expect(page).toHaveURL(/\/essays\/.+/);
  await expect(main(page)).toBeVisible();
  const essay = new URL(page.url()).pathname;
  await page.waitForTimeout(3000);
  await page.goBack();
  await expect(page).toHaveURL((url) => url.pathname === "/");
  await page.goBack();
  await expect(page).toHaveURL(/\/play\/deck\//);
  await page.waitForTimeout(3000);

  const { samples, contexts, now } = await page.evaluate((from) => ({
    samples: window.heard.samples.slice(from), contexts: window.heard.contexts.length, now: window.__play!.sound.state,
  }), from);
  expect(contexts).toBe(1);
  expect(now).toBe("running");
  const paths = [...new Set(samples.map((s) => s.path))];
  expect(paths).toEqual(["/play/deck/", "/", essay]);

  // A paused clock never catches up, so a break of any length shows as drift over the whole trip.
  // Single readings can arrive late while the page is busy, in Firefox by up to about 0.2 seconds.
  const first = samples[0], last = samples.at(-1)!;
  const drift = last.clock - first.clock - (last.wall - first.wall);
  const worst = Math.max(...samples.slice(1).map((s, i) => Math.abs(s.clock - samples[i].clock - (s.wall - samples[i].wall))));
  const quietest = Math.min(...samples.map((s) => s.level));
  console.log(`${(last.wall - first.wall).toFixed(1)} s, drift ${(drift * 1000).toFixed(0)} ms, worst step ${(worst * 1000).toFixed(0)} ms, quietest ${quietest.toFixed(4)}`);
  expect(Math.abs(drift)).toBeLessThan(0.15);
  expect(worst).toBeLessThan(0.5);
  expect(quietest).toBeGreaterThan(0.0005);
});

const sound = (page: Page) => page.locator("#play-hud [data-sound]");
const level = (page: Page) => page.evaluate(() => window.heard.samples.at(-1)?.level ?? 0);

test("mute holds across pages and sound returns on request", async ({ page }) => {
  await listen(page);
  await page.goto("/play/deck/");
  await sound(page).click();
  await expect.poll(() => level(page)).toBeGreaterThan(0.001);
  await sound(page).click();
  await expect.poll(() => state(page)).toBe("muted");
  await page.locator("nav a[href='/']").first().click();
  await expect(main(page)).toHaveText("Vignesh Gopalakrishnan");
  await expect.poll(() => page.evaluate(() => window.heard.contexts[0].state)).toBe("suspended");
  expect(await state(page)).toBe("muted");
  await sound(page).click();
  await expect.poll(() => state(page)).toBe("running");
  await expect.poll(() => level(page)).toBeGreaterThan(0.0005);
});

test("a tab hidden in the middle of a page change stays quiet until it returns", async ({ page }) => {
  await listen(page);
  await page.goto("/play/deck/");
  await sound(page).click();
  await expect.poll(() => level(page)).toBeGreaterThan(0.001);
  const hide = (hidden: boolean) => {
    Object.defineProperty(document, "hidden", { value: hidden, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  };
  await page.evaluate(`document.addEventListener("astro:before-swap", () => (${hide})(true), { once: true })`);
  await page.locator("nav a[href='/']").first().click();
  await expect(main(page)).toHaveText("Vignesh Gopalakrishnan");
  await expect.poll(() => state(page)).toBe("suspended");
  await page.evaluate(hide, false);
  await expect.poll(() => state(page)).toBe("running");
  await expect.poll(() => level(page)).toBeGreaterThan(0.0005);
  expect(await page.evaluate(() => window.heard.contexts.length)).toBe(1);
});

test("a reload is silent and offers to resume", async ({ page }) => {
  await listen(page);
  await page.goto("/play/deck/");
  await sound(page).click();
  await expect.poll(() => state(page)).toBe("running");
  await page.reload();
  await expect(sound(page)).toHaveText("Resume sound");
  expect(await state(page)).toBe("locked");
  expect(await page.evaluate(() => window.heard.contexts.length)).toBe(0);
  await sound(page).click();
  await expect.poll(() => state(page)).toBe("running");
  await expect.poll(() => level(page)).toBeGreaterThan(0.001);
});
