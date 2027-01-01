// Test page: exposes the sound code to the browser tests. Nothing on the site loads it.
import { onCaption } from "../captions";
import { barTime, BAR, LOOP } from "../clock";
import { playCue } from "../cues";
import { SoundEngine } from "../engine";
import { Mix } from "../mix";
import { Output } from "../output";
import { truePeak } from "./peaks";
import type { LayerName } from "../scores";
import { FileLayer } from "../layers";
import { builtInStems, loadSet, type StemSet, type StemSource } from "../stems";
import { hz } from "../synth";

const RATE = 44100;
const PAD = 0.25;

/** Renders the real mix without playing it. `plan` changes world or intensity at given seconds. */
async function render(seconds: number, plan: (mix: Mix, at: (time: number, run: (now: number) => void) => void, ctx: OfflineAudioContext, output: Output) => void, stems: StemSource = () => [], rate = RATE) {
  const ctx = new OfflineAudioContext(2, Math.round(seconds * rate), rate);
  const output = new Output(ctx);
  const mix = new Mix(ctx, output.music, stems);
  const jobs: [number, (now: number) => void][] = [];
  plan(mix, (time, run) => jobs.push([time, run]), ctx, output);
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

/** Integrated loudness estimate using K weighting and overlapping 400 ms gates. */
async function measure(buffer: AudioBuffer, from = 0, to = buffer.duration) {
  const rate = buffer.sampleRate;
  const ctx = new OfflineAudioContext(2, buffer.length, rate), source = ctx.createBufferSource();
  const k = Math.tan(Math.PI * 1681.974450955533 / rate), q = 0.7071752369554196;
  const h = 10 ** (3.999843853973347 / 20), b0 = h ** 0.49966677415454;
  const shelf = ctx.createIIRFilter(
    [h + b0 * k / q + k * k, 2 * (k * k - h), h - b0 * k / q + k * k],
    [1 + k / q + k * k, 2 * (k * k - 1), 1 - k / q + k * k],
  );
  const r = Math.tan(Math.PI * 38.13547087602444 / rate), d = r / 0.5003270373238773;
  const high = ctx.createIIRFilter([1, -2, 1], [1, 2 * (r * r - 1) / (1 + d + r * r), (1 - d + r * r) / (1 + d + r * r)]);
  source.buffer = buffer;
  source.connect(shelf).connect(high).connect(ctx.destination);
  source.start();
  const weighted = await ctx.startRendering();
  const a = Math.floor(from * rate), b = Math.min(buffer.length, Math.round(to * rate));
  const stride = Math.round(rate / 10), power = new Float64Array(Math.ceil((b - a) / stride));
  let peak = 0, bad = 0, offset = 0;
  for (let c = 0; c < 2; c++) {
    const raw = buffer.getChannelData(c), w = weighted.getChannelData(c);
    for (let i = a; i < b; i++) {
      if (!Number.isFinite(raw[i])) bad++;
      peak = Math.max(peak, Math.abs(raw[i]));
      offset += raw[i];
      power[Math.floor((i - a) / stride)] += w[i] * w[i];
    }
  }
  const blocks: number[] = [];
  for (let i = 0; (i + 4) * stride <= b - a; i++) {
    const energy = (power[i] + power[i + 1] + power[i + 2] + power[i + 3]) / (4 * stride);
    if (energy > 10 ** ((-70 + 0.691) / 10)) blocks.push(energy);
  }
  const mean = (values: number[]) => values.reduce((sum, x) => sum + x, 0) / Math.max(1, values.length);
  const relative = mean(blocks) / 10;
  const loudness = -0.691 + 10 * Math.log10(mean(blocks.filter((x) => x > relative)));
  const ungated = -0.691 + 10 * Math.log10(power.reduce((n, e) => n + e, 0) / (b - a));
  return { loudness, ungated, peak: 20 * Math.log10(peak + 1e-9), bad, offset: offset / (b - a) / 2 };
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

const toneHz = Math.round(hz(62) * LOOP) / LOOP;

/** A steady tone as a stem file: a whole number of waves in the loop, with the repeat on both sides. */
function toneStem(extra = 0, level = 0.25): string {
  const buffer = new AudioBuffer({ length: Math.round((LOOP + 2 * PAD) * RATE) + extra, numberOfChannels: 2, sampleRate: RATE });
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) data[i] = level * Math.sin(2 * Math.PI * toneHz * (i / RATE - PAD));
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

/** Match the reference waveform at the output, independent of where the sample
 * window starts. A loud note in the fallback score can match RMS alone. */
function toneError(peak: number): number {
  const tap = taps[taps.length - 1];
  const data = new Float32Array(tap.fftSize);
  tap.getFloatTimeDomainData(data);
  const step = 2 * Math.PI * toneHz / tap.context.sampleRate;
  let sine = 0, cosine = 0;
  for (let i = 0; i < data.length; i++) {
    sine += data[i] * Math.sin(i * step);
    cosine += data[i] * Math.cos(i * step);
  }
  const phase = Math.atan2(cosine, sine);
  let error = 0;
  for (let i = 0; i < data.length; i++) error += (data[i] - peak * Math.sin(i * step + phase)) ** 2;
  return Math.sqrt(error / data.length);
}

const lab = { render, measure, truePeak, Output, wav, toneStem, toneError, stemSet, loadSet, builtInStems, FileLayer, playCue, SoundEngine, Mix, onCaption, contexts, level, barTime, BAR, LOOP, PAD, RATE };
export type Lab = typeof lab;
declare global { interface Window { lab: Lab; engine: SoundEngine } }
window.lab = lab;
