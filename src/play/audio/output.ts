// SPDX-License-Identifier: MIT
import { Fader } from "./fader";

export type Bus = "music" | "effects" | "voice";
export type BusPrefs = Record<Bus, { volume: number; muted: boolean }>;
export const initialBuses = (): BusPrefs => ({
  music: { volume: 1, muted: false },
  effects: { volume: 1, muted: false },
  voice: { volume: 1, muted: false },
});
export const clamp = (v: number) => Math.min(1, Math.max(0, v));

// The transfer curve is linear through 0.55 and bends smoothly to a ceiling.
// A short symmetric low pass gives the reconstructed waveform headroom too.
// The offline tests check both the intersample peaks and the combined filter bound.
export const CEILING = 0.76;
export const SMOOTH = [0.2, 0.6, 0.2];
function limiter(ctx: BaseAudioContext): WaveShaperNode {
  const shape = ctx.createWaveShaper(), knee = 0.55, span = CEILING - knee;
  shape.curve = Float32Array.from({ length: 4097 }, (_, i) => {
    const x = i / 2048 - 1;
    if (Math.abs(x) <= knee) return x;
    const t = Math.min(1, (Math.abs(x) - knee) / (2 * span));
    return Math.sign(x) * (knee + span * t * (2 - t));
  });
  const smooth = ctx.createConvolver(), kernel = ctx.createBuffer(1, SMOOTH.length, ctx.sampleRate);
  kernel.getChannelData(0).set(SMOOTH);
  smooth.normalize = false;
  smooth.buffer = kernel;
  shape.connect(smooth).connect(ctx.destination);
  return shape;
}

/** Live and offline use the same buses, master volume, visibility gate and final limiter. */
export class Output {
  readonly music: GainNode;
  readonly effects: GainNode;
  readonly voice: GainNode;
  readonly volume: Fader;
  readonly gate: Fader;
  #levels: Record<Bus, Fader>;

  constructor(ctx: BaseAudioContext, buses = initialBuses(), volume = 1, audible = true) {
    const master = ctx.createGain(), gate = ctx.createGain(), now = ctx.currentTime;
    master.connect(gate).connect(limiter(ctx));
    this.volume = new Fader(master.gain, volume ** 2, now);
    this.gate = new Fader(gate.gain, audible ? 1 : 0, now);
    this.music = ctx.createGain();
    this.effects = ctx.createGain();
    this.voice = ctx.createGain();
    const connect = (bus: Bus) => {
      this[bus].connect(master);
      return new Fader(this[bus].gain, buses[bus].muted ? 0 : buses[bus].volume ** 2, now);
    };
    this.#levels = { music: connect("music"), effects: connect("effects"), voice: connect("voice") };
  }

  adjust(bus: Bus, { volume, muted }: BusPrefs[Bus], now: number): void {
    this.#levels[bus].to(muted ? 0 : volume ** 2, now, now, 0.05);
  }
}
