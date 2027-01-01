// Test page: exposes the sound code to the browser tests. Nothing on the site loads it.
import { onCaption } from "../captions";
import { barTime, BAR, LOOP } from "../clock";
import { playCue } from "../cues";
import { SoundEngine } from "../engine";
import { Mix } from "../mix";
import type { LayerName } from "../scores";
import { FileLayer } from "../layers";
import { builtInStems, loadSet, type StemSet, type StemSource } from "../stems";
import { hz } from "../synth";

const RATE = 44100;
const PAD = 0.25;

/** Renders the real mix without playing it. `plan` changes world or intensity at given seconds. */
async function render(seconds: number, plan: (mix: Mix, at: (time: number, run: (now: number) => void) => void, ctx: OfflineAudioContext) => void, stems: StemSource = () => []) {
  const ctx = new OfflineAudioContext(2, Math.round(seconds * RATE), RATE);
  const mix = new Mix(ctx, ctx.destination, stems);
  const jobs: [number, (now: number) => void][] = [];
  plan(mix, (time, run) => jobs.push([time, run]), ctx);
  jobs.sort((a, b) => a[0] - b[0]);
  const step = (now: number) => {
    while (jobs.length && jobs[0][0] <= now) jobs.shift()![1](now);
    mix.tick(now);
  };
  // Chromium can pause a render and schedule as it goes, as the live engine does. Firefox schedules it all first.
  for (let now = 0; now < seconds; now += 0.25) {
    if (now && "suspend" in ctx) void ctx.suspend(now).then(() => { step(ctx.currentTime); void ctx.resume(); });
    else step(now);
  }
  return ctx.startRendering();
}

/** Loudness by the BS.1770 weighting, without gating, and the highest sample. */
async function measure(buffer: AudioBuffer, from = 0, to = buffer.duration) {
  const ctx = new OfflineAudioContext(2, buffer.length, RATE), source = ctx.createBufferSource();
  const shelf = ctx.createBiquadFilter(), high = ctx.createBiquadFilter();
  shelf.type = "highshelf"; shelf.frequency.value = 1500; shelf.gain.value = 4;
  high.type = "highpass"; high.frequency.value = 38; high.Q.value = -6;
  source.buffer = buffer;
  source.connect(shelf).connect(high).connect(ctx.destination);
  source.start();
  const weighted = await ctx.startRendering();
  const a = Math.floor(from * RATE), b = Math.floor(to * RATE);
  let peak = 0, power = 0, bad = 0, offset = 0;
  for (let c = 0; c < 2; c++) {
    const raw = buffer.getChannelData(c), w = weighted.getChannelData(c);
    for (let i = a; i < b; i++) {
      if (!Number.isFinite(raw[i])) bad++;
      peak = Math.max(peak, Math.abs(raw[i]));
      offset += raw[i];
      power += w[i] * w[i];
    }
  }
  return { loudness: -0.691 + 10 * Math.log10(power / (b - a) + 1e-12), peak: 20 * Math.log10(peak + 1e-9), bad, offset: offset / (b - a) / 2 };
}

function wav(buffer: AudioBuffer): Blob {
  const n = buffer.length, view = new DataView(new ArrayBuffer(44 + n * 4));
  const text = (at: number, s: string) => { for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i)); };
  text(0, "RIFF"); view.setUint32(4, 36 + n * 4, true); text(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 2, true);
  view.setUint32(24, buffer.sampleRate, true); view.setUint32(28, buffer.sampleRate * 4, true);
  view.setUint16(32, 4, true); view.setUint16(34, 16, true); text(36, "data"); view.setUint32(40, n * 4, true);
  const channels = [buffer.getChannelData(0), buffer.getChannelData(Math.min(1, buffer.numberOfChannels - 1))];
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) view.setInt16(44 + i * 4 + c * 2, Math.max(-1, Math.min(1, channels[c][i])) * 32767, true);
  return new Blob([view], { type: "audio/wav" });
}

/** A steady tone as a stem file: a whole number of waves in the loop, with the repeat on both sides. */
function toneStem(extra = 0, level = 0.25): string {
  const cycles = Math.round(hz(62) * LOOP);
  const buffer = new AudioBuffer({ length: Math.round((LOOP + 2 * PAD) * RATE) + extra, numberOfChannels: 2, sampleRate: RATE });
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) data[i] = level * Math.sin((2 * Math.PI * cycles * (i / RATE - PAD)) / LOOP);
  }
  return URL.createObjectURL(wav(buffer));
}

/** One level's loops, from files for the named layers. */
const stemSet = (urls: Partial<Record<LayerName, string>>): StemSet => ({
  start: PAD, end: PAD + LOOP,
  stems: Object.entries(urls).map(([layer, url]) => ({ layer: layer as LayerName, gain: 1, url })),
});

/** Level of the running engine over time, read from a tap on whatever it sends to the speakers. */
const contexts: AudioContext[] = [];
const taps: AnalyserNode[] = [];
const connect = AudioNode.prototype.connect as (this: AudioNode, ...args: unknown[]) => AudioNode;
AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
  if (args[0] === this.context.destination && this.context instanceof AudioContext) {
    const tap = this.context.createAnalyser();
    connect.call(this, tap);
    contexts.push(this.context);
    taps.push(tap);
  }
  return connect.apply(this, args);
} as typeof AudioNode.prototype.connect;
function level(): number {
  const data = new Float32Array(2048);
  taps[taps.length - 1].getFloatTimeDomainData(data);
  return Math.sqrt(data.reduce((sum, x) => sum + x * x, 0) / data.length);
}

const lab = { render, measure, wav, toneStem, stemSet, loadSet, builtInStems, FileLayer, playCue, SoundEngine, Mix, onCaption, contexts, level, barTime, BAR, LOOP, PAD, RATE };
export type Lab = typeof lab;
declare global { interface Window { lab: Lab; engine: SoundEngine } }
window.lab = lab;
