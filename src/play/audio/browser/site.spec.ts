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
