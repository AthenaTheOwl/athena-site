// The instruments. Each one schedules ordinary Web Audio nodes that end by themselves.

export interface Kit { ctx: BaseAudioContext; out: AudioNode; noise: AudioBuffer }

export const hz = (note: number): number => 440 * 2 ** ((note - 69) / 12);

/** Repeatable random numbers, so a level sounds the same on each visit and in tests. */
export function random(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeNoise(ctx: BaseAudioContext, seconds = 4): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0), next = random(72);
  for (let i = 0; i < data.length; i++) data[i] = next() * 2 - 1;
  return buffer;
}

export function makeRoom(ctx: BaseAudioContext, seconds = 2.4): AudioBuffer {
  const length = Math.round(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel), next = random(11 + channel);
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      const left = 1 - i / length;
      smooth += (next() * 2 - 1 - smooth) * (0.15 + 0.5 * left); // the tail gets darker
      data[i] = smooth * left ** 3;
    }
  }
  return buffer;
}

function place(kit: Kit, pan: number): AudioNode {
  if (!pan) return kit.out;
  const panner = kit.ctx.createStereoPanner();
  panner.pan.value = pan;
  panner.connect(kit.out);
  return panner;
}

export interface Tone {
  note: number; at: number; seconds: number; level: number;
  type?: OscillatorType; attack?: number; release?: number; cutoff?: number; pan?: number; detune?: number;
  /** Slide to this note by the end. */
  slide?: number;
}
/** A held note with a soft start and end. */
export function tone(kit: Kit, t: Tone): void {
  const { ctx } = kit, attack = t.attack ?? 0.02, release = t.release ?? 0.15;
  const hold = Math.max(t.at + attack, t.at + t.seconds), end = hold + release;
  const osc = ctx.createOscillator(), env = ctx.createGain();
  osc.type = t.type ?? "sine";
  osc.frequency.setValueAtTime(hz(t.note), t.at);
  if (t.slide !== undefined) osc.frequency.exponentialRampToValueAtTime(hz(t.slide), hold);
  osc.detune.value = t.detune ?? 0;
  env.gain.setValueAtTime(0, t.at);
  env.gain.linearRampToValueAtTime(t.level, t.at + attack);
  env.gain.setValueAtTime(t.level, hold);
  env.gain.linearRampToValueAtTime(0, end);
  if (t.cutoff) {
    const filter = ctx.createBiquadFilter();
    filter.frequency.value = t.cutoff;
    osc.connect(filter).connect(env);
  } else osc.connect(env);
  env.connect(place(kit, t.pan ?? 0));
  osc.start(t.at);
  osc.stop(end + 0.02);
}

/** Overtones of a struck sound: [times the note, loudness, seconds to fade]. */
export type Body = readonly (readonly [number, number, number])[];
export const GLASS: Body = [[1, 1, 1.6], [2, 0.3, 0.8], [3.01, 0.12, 0.4]];
export const BELL: Body = [[0.5, 0.35, 2.6], [1, 1, 2.2], [1.19, 0.3, 1.5], [2, 0.45, 1.1], [2.74, 0.2, 0.6]];
export const BOX: Body = [[1, 1, 1.1], [3.9, 0.16, 0.25], [7.1, 0.05, 0.1]];
export const THUMB: Body = [[1, 1, 1.3], [2, 0.12, 0.5], [5.4, 0.06, 0.08]];

export function strike(kit: Kit, s: { note: number; at: number; level: number; body: Body; pan?: number }): void {
  const to = place(kit, s.pan ?? 0);
  for (const [times, loud, fade] of s.body) {
    const osc = kit.ctx.createOscillator(), env = kit.ctx.createGain();
    osc.frequency.value = hz(s.note) * times;
    env.gain.setValueAtTime(0, s.at);
    env.gain.linearRampToValueAtTime(s.level * loud, s.at + 0.004);
    env.gain.exponentialRampToValueAtTime(0.00005, s.at + fade);
    env.gain.linearRampToValueAtTime(0, s.at + fade + 0.01);
    osc.connect(env).connect(to);
    osc.start(s.at);
    osc.stop(s.at + fade + 0.02);
  }
}

/** A breath or a tick of filtered noise. */
export function puff(kit: Kit, p: { at: number; attack: number; fade: number; level: number; tune: number; q?: number; pan?: number; slide?: number }): void {
  const source = kit.ctx.createBufferSource(), filter = kit.ctx.createBiquadFilter(), env = kit.ctx.createGain();
  source.buffer = kit.noise;
  source.loop = true;
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(p.tune, p.at);
  if (p.slide) filter.frequency.exponentialRampToValueAtTime(p.slide, p.at + p.attack + p.fade);
  filter.Q.value = p.q ?? 1;
  env.gain.setValueAtTime(0, p.at);
  env.gain.linearRampToValueAtTime(p.level, p.at + p.attack);
  env.gain.linearRampToValueAtTime(0, p.at + p.attack + p.fade);
  source.connect(filter).connect(env).connect(place(kit, p.pan ?? 0));
  source.start(p.at, (p.at * 1.37) % 3);
  source.stop(p.at + p.attack + p.fade + 0.02);
}

/** A soft drum. */
export function thud(kit: Kit, d: { at: number; level: number; note?: number; fade?: number }): void {
  const note = d.note ?? 33, fade = d.fade ?? 0.3;
  tone(kit, { note: note + 10, slide: note, at: d.at, seconds: fade * 0.4, level: d.level, attack: 0.005, release: fade * 0.6 });
}

/** A soft pluck. The upper harmonics close faster than the fundamental. */
export function pluck(kit: Kit, p: {
  note: number; at: number; level: number; decay: number; pan: number; color: number;
}): void {
  const { ctx } = kit, { note, at, level, decay } = p;
  const osc = ctx.createOscillator(), env = ctx.createGain(), filter = ctx.createBiquadFilter();
  const pitch = hz(note);
  osc.type = "sawtooth";
  osc.frequency.value = pitch;
  filter.Q.value = 1;
  filter.frequency.setValueAtTime(pitch * 1.1, at);
  filter.frequency.exponentialRampToValueAtTime(Math.min(2600, pitch * p.color), at + 0.034);
  filter.frequency.exponentialRampToValueAtTime(pitch * 0.93, at + decay * 0.63);
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(level, at + 0.024);
  env.gain.exponentialRampToValueAtTime(level * 0.004, at + decay);
  env.gain.linearRampToValueAtTime(0, at + decay + 0.04);
  osc.connect(filter).connect(env).connect(place(kit, p.pan));
  osc.start(at);
  osc.stop(at + decay + 0.05);
}
