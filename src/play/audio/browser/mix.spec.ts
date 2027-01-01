import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { harness } from "./playwright.config";

const worlds = ["deck", "city", "road"] as const;
type Reading = { loudness: number; ungated: number; peak: number; bad: number; offset: number };

test.beforeEach(async ({ page }) => {
  await page.goto(harness);
  await page.waitForFunction(() => window.lab);
});

/** Target loudness of the bed and the change in the mix from adding each part. */
const aim = { deck: [-19, -28, -27, -26, -28], city: [-19, -29, -27, -27, -28], road: [-19.5, -28, -27, -26, -28] };
for (const world of worlds) {
  test(`${world}: the idle score keeps a quiet high end behind the narrator`, async ({ page }) => {
    // Relative energy catches a returning wash of rain even if the master is turned down.
    // Measure only the bed. The narrator and the short effects have their own bright sounds.
    const ratio = await page.evaluate(async (world) => {
      const { render, LOOP, RATE } = window.lab;
      const bed = await render(LOOP, (mix, at) => at(0, (now) => mix.setWorld(world, now)));
      const ctx = new OfflineAudioContext(2, bed.length, RATE);
      const source = ctx.createBufferSource();
      source.buffer = bed;
      const above = ctx.createBiquadFilter();
      above.type = "highpass";
      above.frequency.value = 3000;
      above.Q.value = -3;
      source.connect(above).connect(ctx.destination);
      source.start();
      const power = (audio: AudioBuffer) => {
        let sum = 0;
        for (let c = 0; c < audio.numberOfChannels; c++) {
          const samples = audio.getChannelData(c);
          for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
        }
        return sum;
      };
      return 10 * Math.log10(power(await ctx.startRendering()) / power(bed));
    }, world);
    console.log(world, "high-pass energy relative to bed, dB", ratio);
    expect(ratio).toBeLessThan(-24);
  });

  test(`${world}: each layer can be heard and nothing clips`, async ({ page }, info) => {
    const { layers, whole }: { layers: Reading[]; whole: Reading } = await page.evaluate(async (world) => {
      const { render, measure, BAR } = window.lab;
      const seconds = 4 * BAR;
      const mixes = await Promise.all(([0, 1, 2, 3, 4] as const).map((level) =>
        render(seconds, (mix, at) => at(0, (now) => { mix.setIntensity(level, now); mix.setWorld(world, now); }))));
      // Subtract consecutive renders to measure each part's contribution after limiting.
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
    console.log(info.project.name, world, "ungated/peak", [...layers, whole].map((r) => `${r.ungated.toFixed(1)}/${r.peak.toFixed(1)}`).join("  "),
      "bed/full LUFS", layers[0].loudness.toFixed(1), whole.loudness.toFixed(1));
    // Include the rests in the layer balance, especially on sparse percussion.
    layers.forEach((r, i) => expect.soft(Math.abs(r.ungated - aim[world][i]), `layer ${i}`).toBeLessThan(1.5));
    expect(Math.abs(layers[0].loudness + 18)).toBeLessThan(2);
    expect(whole.bad).toBe(0);
    expect(Math.abs(whole.loudness + 18)).toBeLessThan(2);
    expect(Math.abs(whole.offset)).toBeLessThan(0.002);
    expect(whole.peak).toBeLessThan(-2.3);
  });
}

for (const rate of [44100, 48000]) test(`limiter holds a crossfade, effects and loud voice below -1 dBTP at ${rate} Hz`, async ({ page }) => {
  // Fourfold interpolation of the whole offline render can take over two minutes on a busy CPU.
  test.setTimeout(180_000);
  const reading = await page.evaluate(async (rate) => {
    const { render, measure, playCue, truePeak } = window.lab;
    const result = await render(20, (mix, at, ctx, output) => {
      at(0, (now) => { mix.setIntensity(4, now); mix.setWorld("deck", now); });
      at(6, (now) => mix.setWorld("city", now));
      for (let t = 6; t < 16; t += 0.5) playCue({ ctx, out: output.effects, noise: mix.noise }, "call", "city", t);
      at(8, (now) => mix.setDuck(true, now));
      at(12, (now) => mix.setDuck(false, now));
      const voice = ctx.createBufferSource();
      const clip = ctx.createBuffer(1, 4 * rate, rate);
      const data = clip.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.sin(i * 2 * Math.PI * (310 + 100 * i / rate) / rate);
      // Firefox can acquire a copy at assignment, so fill the buffer first.
      voice.buffer = clip;
      voice.connect(output.voice);
      voice.start(8.1);
    }, undefined, rate);
    return { ...await measure(result), truePeak: truePeak(result) };
  }, rate);
  console.log(rate, reading);
  expect(reading.bad).toBe(0);
  expect(reading.peak).toBeGreaterThan(-2.6); // The voice exercised the output ceiling.
  expect(reading.peak).toBeLessThan(-1);
  expect(reading.truePeak).toBeGreaterThanOrEqual(reading.peak - 1e-6);
  expect(reading.truePeak).toBeLessThan(-1);
});

test("duck reaches 8 dB by the voice attack and releases back to the same mix", async ({ page }) => {
  const drops = await page.evaluate(async () => {
    const { render, measure } = window.lab;
    const run = (duck: boolean) => render(8, (mix, at) => {
      at(0, (now) => mix.setWorld("deck", now));
      at(3, (now) => mix.setDuck(duck, now));
      at(5, (now) => mix.setDuck(false, now));
    });
    const [before, during] = await Promise.all([run(false), run(true)]);
    return Promise.all([2, 3.12, 6].map(async (start) =>
      (await measure(before, start, start + 0.8)).loudness - (await measure(during, start, start + 0.8)).loudness));
  });
  console.log("Music attenuation, dB", drops);
  expect(drops[0]).toBeCloseTo(0, 1);
  expect(drops[1]).toBeCloseTo(8, 1);
  expect(drops[2]).toBeCloseTo(0, 1);
});

test("each bus adjusts and mutes its own tone while both other tones remain at unity", async ({ page }) => {
  const readings = await page.evaluate(async () => {
    const { Output, RATE } = window.lab;
    const ctx = new OfflineAudioContext(2, 3 * RATE, RATE), output = new Output(ctx);
    const buses = ["music", "effects", "voice"] as const;
    const frequencies = [240, 550, 880];
    buses.forEach((bus, i) => {
      const source = ctx.createOscillator(), gain = ctx.createGain();
      source.frequency.value = frequencies[i];
      gain.gain.value = 0.1;
      source.connect(gain).connect(output[bus]);
      source.start();
      output.adjust(bus, { volume: 0.5, muted: false }, i + 0.2);
      output.adjust(bus, { volume: 0.5, muted: true }, i + 0.4);
      output.adjust(bus, { volume: 0.5, muted: false }, i + 0.6);
      output.adjust(bus, { volume: 1, muted: false }, i + 0.8);
    });
    const data = (await ctx.startRendering()).getChannelData(0);
    // Project the output onto each tone over whole cycles, cancelling the other two.
    return buses.map((_, i) => [0.1, 0.3, 0.5, 0.7, 0.9].map((offset) => frequencies.map((frequency) => {
      const start = Math.round((i + offset) * RATE);
      let x = 0, y = 0;
      for (let n = start; n < start + RATE / 10; n++) {
        x += data[n] * Math.cos(2 * Math.PI * frequency * n / RATE);
        y += data[n] * Math.sin(2 * Math.PI * frequency * n / RATE);
      }
      return 2 * Math.hypot(x, y) / (RATE / 10);
    })));
  });
  readings.forEach((steps, bus) => steps.forEach((tones, step) => tones.forEach((tone, i) => {
    expect(tone).toBeCloseTo(i === bus ? [0.1, 0.025, 0, 0.025, 0.1][step] : 0.1, 3);
  })));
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
