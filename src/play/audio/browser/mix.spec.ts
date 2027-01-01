import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { harness } from "./playwright.config";

const worlds = ["deck", "city", "road"] as const;
type Reading = { loudness: number; peak: number; bad: number; offset: number };

test.beforeEach(async ({ page }) => {
  await page.goto(harness);
  await page.waitForFunction(() => window.lab);
});

/** Loudness of each layer alone. The road is meant to be the quietest level. */
const aim = { deck: [-28.5, -29, -28, -27, -29], city: [-29, -31, -29, -29, -30], road: [-33, -34, -33, -32, -34] };
for (const world of worlds) {
  test(`${world}: each layer can be heard and nothing clips`, async ({ page }, info) => {
    const { layers, whole }: { layers: Reading[]; whole: Reading } = await page.evaluate(async (world) => {
      const { render, measure, BAR } = window.lab;
      const seconds = 4 * BAR;
      const mixes = await Promise.all(([0, 1, 2, 3, 4] as const).map((level) =>
        render(seconds, (mix, at) => at(0, (now) => { mix.setIntensity(level, now); mix.setWorld(world, now); }))));
      // Two renders that differ by one layer differ by exactly that layer's sound.
      const alone = mixes.map((mix, i) => {
        if (!i) return mix;
        const only = new AudioBuffer({ length: mix.length, numberOfChannels: 2, sampleRate: mix.sampleRate });
        for (let c = 0; c < 2; c++) {
          const a = mix.getChannelData(c), b = mixes[i - 1].getChannelData(c), to = only.getChannelData(c);
          for (let n = 0; n < to.length; n++) to[n] = a[n] - b[n];
        }
        return only;
      });
      return { layers: await Promise.all(alone.map((b) => measure(b, 2))), whole: await measure(mixes[4], 2) };
    }, world);
    console.log(info.project.name, world, [...layers, whole].map((r) => `${r.loudness.toFixed(1)}/${r.peak.toFixed(1)}`).join("  "));
    layers.forEach((r, i) => expect.soft(Math.abs(r.loudness - aim[world][i]), `layer ${i}`).toBeLessThan(1.5));
    expect(whole.bad).toBe(0);
    expect(Math.abs(whole.offset)).toBeLessThan(0.002);
    expect(whole.peak).toBeLessThan(-3);
  });
}

test("the loudest crossfade with a cue on top stays below full scale", async ({ page }) => {
  const reading: Reading = await page.evaluate(async () => {
    const { render, measure, playCue } = window.lab;
    return measure(await render(20, (mix, at, ctx) => {
      at(0, (now) => { mix.setIntensity(4, now); mix.setWorld("deck", now); });
      at(6, (now) => mix.setWorld("city", now));
      for (let t = 6; t < 16; t += 0.5) playCue({ ctx, out: ctx.destination, noise: mix.noise }, "call", "city", t);
    }));
  });
  expect(reading.bad).toBe(0);
  expect(reading.peak).toBeLessThan(-1);
});

test("a crossfade never drops out and a page is quieter than its level", async ({ page }) => {
  const r = await page.evaluate(async () => {
    const { render, measure } = window.lab;
    const buffer = await render(40, (mix, at) => {
      at(0, (now) => mix.setWorld("deck", now));
      at(10, (now) => mix.setWorld("road", now));
      at(24, (now) => mix.setWorld("page", now));
    });
    const fade = await Promise.all([10, 12, 14, 16, 18].map((t) => measure(buffer, t, t + 2)));
    return { fade, road: await measure(buffer, 20, 24), page: await measure(buffer, 34, 38) };
  });
  for (const part of r.fade) expect(part.loudness).toBeGreaterThan(r.road.loudness - 8);
  expect(r.page.loudness).toBeLessThan(r.road.loudness - 4);
  expect(r.page.loudness).toBeGreaterThan(-60);
});

test("recorded loops repeat without a seam and stay together, whenever they join", async ({ page }) => {
  const worst = await page.evaluate(async () => {
    const { RATE, LOOP, PAD, toneStem, stemSet, loadSet, FileLayer } = window.lab;
    const ctx = new OfflineAudioContext(1, Math.round(LOOP * 1.3 * RATE), RATE);
    const url = toneStem(), loops = await loadSet(ctx, stemSet({ bed: url, pulse: url }));
    loops[1].gain = -1; // two equal loops, one upside down, cancel only while exactly in step
    loops.push({ ...loops[0] });
    new FileLayer(ctx, ctx.destination, loops, 0).start(5);
    const data = (await ctx.startRendering()).getChannelData(0), from = loops[0].buffer.getChannelData(0);
    let worst = 0;
    for (let i = 6 * RATE; i < data.length - 10; i++) worst = Math.max(worst, Math.abs(data[i] - from[Math.round(PAD * RATE) + (i % Math.round(LOOP * RATE))]));
    return worst;
  });
  expect(worst).toBeLessThan(0.001);
});

test("a set is refused when its files differ in length by one frame", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { toneStem, stemSet, loadSet, RATE } = window.lab;
    const set = stemSet({ bed: toneStem(), pulse: toneStem(1) });
    return loadSet(new OfflineAudioContext(1, 1, RATE), set).then(() => "accepted", (error) => error.message);
  });
  expect(result).toBe("The loops differ in length");
});

test("every recorded loop in the site decodes to the same length as the rest of its level", async ({ page }) => {
  await page.evaluate(async () => {
    for (const world of ["deck", "city", "road"] as const) {
      for (const set of window.lab.builtInStems(world)) await window.lab.loadSet(new OfflineAudioContext(1, 1, 48000), set);
    }
  });
});

test("the fullest mix costs little processor time", async ({ page }, info) => {
  test.skip(info.project.name !== "chromium", "needs a render that schedules as it goes");
  const share = await page.evaluate(async () => {
    const from = performance.now();
    await window.lab.render(12, (mix, at) => at(0, (now) => { mix.setIntensity(4, now); mix.setWorld("city", now); }));
    return (performance.now() - from) / 12_000;
  });
  console.log(`share of one core: ${(share * 100).toFixed(1)}%`);
  expect(share).toBeLessThan(0.3);
});

// Set SOUND_OUT to a folder to write listening copies there.
test("listening copies", async ({ page }, info) => {
  const out = process.env.SOUND_OUT;
  test.skip(!out || info.project.name !== "chromium", "only when asked for");
  mkdirSync(out!, { recursive: true });
  for (const world of worlds) {
    const text = await page.evaluate(async (world) => {
      const { render, wav, BAR } = window.lab;
      const buffer = await render(BAR * 24, (mix, at) => {
        at(0, (now) => mix.setWorld(world, now));
        ([1, 2, 3, 4] as const).forEach((n) => at(n * 4 * BAR - 1, (now) => mix.setIntensity(n, now)));
      });
      const reader = new FileReader();
      reader.readAsDataURL(wav(buffer));
      await new Promise((done) => { reader.onload = done; });
      return (reader.result as string).split(",")[1];
    }, world);
    writeFileSync(join(out!, `${world}.wav`), Buffer.from(text, "base64"));
  }
});
