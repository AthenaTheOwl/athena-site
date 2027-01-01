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
const waitForTone = (page: Page, peak: number) =>
  expect.poll(() => page.evaluate((amplitude) => window.lab.toneError(amplitude), peak), { timeout: 20_000 }).toBeLessThan(0.005);
const plain = "window.engine = new lab.SoundEngine(); engine.setWorld('deck')";

test("is silent and makes no audio context before a gesture, then plays", async ({ page }) => {
  await open(page, `${plain}; engine.setIntensity(2); engine.cue("open"); engine.setVolume(0.5); engine.setMuted(true); engine.setMuted(false)`);
  expect(await state(page)).toBe("locked");
  expect(await page.evaluate(() => window.engine.beat)).toBeNull();
  expect(await page.evaluate(() => window.lab.contexts.length)).toBe(0);
  await page.click("#start");
  await expect.poll(() => state(page)).toBe("running");
  await expect.poll(() => level(page)).toBeGreaterThan(0.001);
  await expect.poll(() => page.evaluate(() => window.engine.beat)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.lab.contexts.length)).toBe(1);
});

test("a mute during device startup keeps the first music samples silent", async ({ page }) => {
  await open(page, plain);
  await page.evaluate(() => {
    // The first click starts the real device. Mute before the resume promise resolves.
    document.querySelector("#start")!.addEventListener("click", () => {
      window.engine.setMuted(true);
      const samples: number[] = [];
      Object.assign(window, { startupLevels: samples });
      const probe = setInterval(() => {
        samples.push(window.lab.level());
        if (window.engine.state === "muted" && window.lab.contexts[0].state === "suspended") clearInterval(probe);
      }, 8);
    }, { once: true });
  });
  await page.click("#start");
  await expect.poll(() => state(page)).toBe("muted");
  await expect.poll(() => page.evaluate(() => window.lab.contexts[0].state)).toBe("suspended");
  const samples = await page.evaluate<number[]>("window.startupLevels");
  expect(samples.length).toBeGreaterThan(0);
  expect(Math.max(...samples)).toBe(0);
  await page.evaluate(() => window.engine.setMuted(false));
  await expect.poll(() => level(page)).toBeGreaterThan(0.001);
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

test("volume runs from zero to one, and anything else is held to that", async ({ page }) => {
  await open(page, "window.engine = new lab.SoundEngine({ saveData: false, stems: () => [lab.stemSet({ bed: lab.toneStem() })] }); engine.setVolume(1); engine.setWorld('deck')");
  await page.click("#start");
  const full = 0.25 / Math.SQRT2; // the test tone
  await waitForTone(page, 0.25);
  for (const [volume, share] of [[5, 1], [0.5, 0.25], [NaN, 0.25], [-1, 0]]) {
    await page.evaluate((v) => window.engine.setVolume(v), volume);
    await expect.poll(async () => Math.abs((await level(page)) - full * share)).toBeLessThan(0.01);
  }
});

test("the top level plays once for a loop, and can be asked for again", async ({ page }) => {
  await page.goto(harness);
  await page.waitForFunction(() => window.lab);
  const lifts = await page.evaluate(() => {
    const { Mix, BAR, LOOP, RATE } = window.lab;
    const ctx = new OfflineAudioContext(1, RATE, RATE), mix = new Mix(ctx, ctx.destination, () => []);
    const lift = () => mix.layers.includes("deck/score/lift");
    const seen: boolean[] = [];
    mix.setWorld("deck", 0);
    mix.setIntensity(4, 0); mix.tick(1); seen.push(lift());
    mix.setIntensity(4, 5); mix.tick(LOOP - BAR); seen.push(lift());
    mix.tick(LOOP + BAR); seen.push(lift(), mix.layers.length === 4);
    mix.setIntensity(4, LOOP + 2 * BAR); seen.push(lift());
    return seen;
  });
  expect(lifts).toEqual([true, true, false, true, true]);
});

test("recorded loops take over when ready, a fallback format is tried, and the score covers the rest", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => { if (r.url().includes("missing")) asked.push(new URL(r.url()).pathname); });
  await open(page, `
    const missing = (n) => lab.stemSet({ bed: "/missing-" + n, pulse: "/missing-" + n + "-pulse" });
    window.engine = new lab.SoundEngine({ saveData: false, stems: (w) => w === "deck" ? [missing(1), lab.stemSet({ bed: lab.toneStem(0, 0.5) })] : w === "road" ? [missing(2)] : [] });
    engine.setVolume(1);
    engine.setWorld("deck")`);
  await page.click("#start");
  await waitForTone(page, 0.5);
  await page.evaluate(() => window.engine.setWorld("road"));
  await expect.poll(() => level(page), { timeout: 20_000 }).toBeLessThan(0.1);
  await page.waitForTimeout(1000);
  expect(await level(page)).toBeGreaterThan(0.0005);
  expect(asked).toEqual(["/missing-1", "/missing-2"]); // one try shows a format does not work
});

test("nothing is fetched when the browser is saving data", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => { if (r.url().includes("missing")) asked.push(r.url()); });
  await open(page, "window.engine = new lab.SoundEngine({ saveData: true, stems: () => [lab.stemSet({ bed: '/missing' })] }); engine.setWorld('deck')");
  await page.click("#start");
  await expect.poll(() => level(page)).toBeGreaterThan(0.001);
  expect(asked).toEqual([]);
});

const spoken = `
  const tone = lab.toneStem(); // made once, because it takes a busy browser a second or more
  window.heard = []; lab.onCaption((c) => heard.push(c && c.text));
  window.engine = new lab.SoundEngine({
    clips: [
      { id: "a", seconds: 1, lines: [{ at: 0, text: "One." }, { at: 0.5, text: "Two." }], source: "s", licence: "l" },
      { id: "long", seconds: 20, lines: [{ at: 0, text: "Start." }, { at: 2, text: "Later." }], source: "s", licence: "l" },
    ],
    clipUrl: () => tone,
  }); engine.setBusVolume("music", 0.5); engine.setWorld("deck")`;
const heard = (page: Page) => page.evaluate("heard") as Promise<(string | null)[]>;

test("captions run with the clip, and alone when sound is locked or muted", async ({ page }) => {
  await open(page, spoken);
  await page.evaluate("engine.say('a')");
  expect(await heard(page)).toEqual(["One.", "Two.", null]);
  await page.click("#start");
  await expect.poll(() => state(page)).toBe("running");
  const said = page.evaluate("engine.say('a')");
  await expect.poll(() => level(page), { intervals: [50] }).toBeGreaterThan(0.05);
  await said;
  expect((await heard(page)).slice(3)).toEqual(["One.", "Two.", null]);
  await expect.poll(() => level(page)).toBeLessThan(0.05);
  await page.evaluate("engine.setMuted(true); engine.say('a')");
  expect((await heard(page)).slice(6)).toEqual(["One.", "Two.", null]);
  await page.evaluate("engine.say('nothing')");
});

const stops: [string, string, string][] = [
  ["its signal aborts", "stopper.abort()", ""],
  ["the page changes", "document.dispatchEvent(new Event('astro:before-swap'))", ""],
  ["the visitor mutes", "engine.setMuted(true)", "engine.setMuted(false)"],
  ["the visitor mutes the voice", "engine.setBusMuted('voice', true)", "engine.setBusMuted('voice', false)"],
  ["the tab is hidden",
    "Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange'))",
    "Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange'))"],
];
for (const [why, stop, undo] of stops) {
  test(`a clip and its captions stop for good when ${why}`, async ({ page }) => {
    await open(page, `${spoken}; window.stopper = new AbortController(); window.over = false`);
    await page.click("#start");
    await expect.poll(() => state(page)).toBe("running");
    await page.evaluate(`void Promise.all([
      engine.say('long', stopper.signal),
      engine.say('a', stopper.signal, 'wait')
    ]).then(() => { over = true; })`);
    await expect.poll(() => heard(page), { timeout: 20_000 }).toEqual(["Start."]);
    await expect.poll(() => level(page), { intervals: [50] }).toBeGreaterThan(0.05);
    await page.evaluate(stop);
    await expect.poll(() => page.evaluate("over")).toBe(true);
    if (undo) await page.evaluate(undo);
    await expect.poll(() => state(page)).toBe("running");
    await page.waitForTimeout(2500);
    expect(await heard(page)).toEqual(["Start.", null]);
    const after = await level(page);
    expect(after).toBeLessThan(0.05); // the clip is gone
    expect(after).toBeGreaterThan(0.001); // the music is back
  });
}

test("a clip stopped while it is still loading is never heard", async ({ page }) => {
  await open(page, `${spoken}; window.stopper = new AbortController()`);
  await page.click("#start");
  await expect.poll(() => state(page)).toBe("running");
  await page.evaluate("{ const done = engine.say('long', stopper.signal); stopper.abort(); done }");
  await page.evaluate("engine.say('long', stopper.signal)");
  expect(await heard(page)).toEqual([]);
});

test("music phase follows the actual start across loops, world changes and intensity changes", async ({ page }) => {
  await page.goto(harness);
  await page.waitForFunction(() => window.lab);
  const beats = await page.evaluate(() => {
    const { RATE, Mix, BAR } = window.lab;
    const ctx = new OfflineAudioContext(2, RATE, RATE), mix = new Mix(ctx, ctx.destination, () => []);
    const empty = mix.beatAt(0);
    mix.setWorld("city", 1);
    const early = mix.beatAt(1.02);
    mix.setIntensity(2, 2);
    mix.setWorld("page", 4);
    mix.setWorld("city", 7);
    return [empty, early, mix.beatAt(1.05 + BAR * 8.125)];
  });
  expect(beats.slice(0, 2)).toEqual([null, 0]);
  expect(beats[2]).toBeCloseTo(32.5);
});

test("idle music drops to the bed and activity restores the requested intensity", async ({ page }) => {
  await page.goto(harness);
  await page.waitForFunction(() => window.lab);
  const trace = await page.evaluate(() => {
    const { RATE, Mix } = window.lab;
    const ctx = new OfflineAudioContext(2, RATE, RATE), mix = new Mix(ctx, ctx.destination, () => []);
    mix.setIntensity(2, 0);
    mix.setWorld("city", 0);
    mix.activity(60);
    mix.tick(239);
    const before = mix.layers;
    mix.tick(240);
    const idle = mix.layers;
    mix.setIntensity(3, 241);
    mix.tick(250);
    const stillIdle = mix.layers;
    mix.activity(251);
    return { before, idle, stillIdle, resumed: mix.layers };
  });
  expect(trace.before).toHaveLength(3);
  expect(trace.idle).toEqual(["city/score/bed"]);
  expect(trace.stillIdle).toEqual(trace.idle);
  expect(trace.resumed).toEqual([...trace.before, "city/score/melody"]);
});

// No music in these tests. Every AudioBufferSourceNode belongs to the voice bus.
const queue = `
  const rate = lab.RATE;
  const tone = new AudioBuffer({ length: 2 * rate, numberOfChannels: 1, sampleRate: rate });
  const data = tone.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = 0.25 * Math.sin(2 * Math.PI * 440 * i / rate);
  const url = URL.createObjectURL(lab.wav(tone));
  window.heard = []; lab.onCaption((c) => heard.push(c && c.text));
  window.windows = [];
  const start = AudioBufferSourceNode.prototype.start, stop = AudioBufferSourceNode.prototype.stop;
  AudioBufferSourceNode.prototype.start = function (when, offset, duration) {
    this.interval = { from: when, to: when + (duration ?? this.buffer.duration) };
    windows.push(this.interval);
    start.call(this, when, offset, duration);
  };
  AudioBufferSourceNode.prototype.stop = function (when) {
    this.interval.to = Math.min(this.interval.to, when);
    stop.call(this, when);
  };
  window.engine = new lab.SoundEngine({
    saveData: false, clipUrl: () => url,
    clips: ["a", "b", "c"].map(id => ({
      id, seconds: id === "c" ? 2 : 0.4, lines: [{ at: 0, text: id }], source: "s", licence: "l",
    })),
  })`;

for (const policy of ["wait", "cut"]) test(`voice sources and captions never overlap under ${policy}`, async ({ page }) => {
  await open(page, queue);
  await page.click("#start");
  await expect.poll(() => state(page)).toBe("running");
  if (policy === "wait") {
    await page.evaluate(`{
      const controller = new AbortController();
      const all = Promise.all([engine.say("a"), engine.say("c", controller.signal, "wait"), engine.say("b", undefined, "wait")]);
      controller.abort();
      all;
    }`);
    expect(await heard(page)).toEqual(["a", null, "b", null]);
  } else {
    await page.evaluate(`window.lines = [engine.say("c"), engine.say("a", undefined, "wait")]; void 0`);
    await expect.poll(() => heard(page)).toEqual(["c"]);
    await page.evaluate(`Promise.all([...lines, engine.say("b", undefined, "cut")])`);
    expect(await heard(page)).toEqual(["c", null, "b", null]);
  }
  const intervals = await page.evaluate("windows") as { from: number; to: number }[];
  expect(intervals).toHaveLength(2);
  expect(intervals[0].to).toBeLessThanOrEqual(intervals[1].from);
  expect(intervals[0].to - intervals[0].from).toBeGreaterThan(0);
  expect(intervals[1].to - intervals[1].from).toBeCloseTo(0.4, 2);
});

test("bus levels apply before unlock, muted cues stay silent and voice mute cancels queued speech", async ({ page }) => {
  await open(page, `${queue}; engine.setVolume(1); engine.setBusMuted("effects", true); engine.setBusVolume("voice", 0.5)`);
  await page.click("#start");
  await expect.poll(() => state(page)).toBe("running");
  await page.evaluate(`engine.cue("owl"); window.lines = Promise.all([engine.say("c"), engine.say("b", undefined, "wait")]); void 0`);
  await expect.poll(() => heard(page)).toEqual(["c"]);
  await expect.poll(async () => Math.abs((await level(page)) - 0.25 ** 2 / Math.SQRT2), { intervals: [30] }).toBeLessThan(0.003);
  await page.evaluate(`engine.setBusMuted("music", true); engine.setBusVolume("voice", 2)`);
  await expect.poll(() => level(page), { intervals: [30] }).toBeGreaterThan(0.17);
  await page.evaluate(`engine.setBusMuted("voice", true); lines`);
  await expect.poll(() => level(page)).toBeLessThan(0.00001);
  expect(await heard(page)).toEqual(["c", null]);
  await page.evaluate(`engine.setBusMuted("effects", false); engine.cue("owl")`);
  await expect.poll(() => level(page), { intervals: [30] }).toBeGreaterThan(0.01);
});
