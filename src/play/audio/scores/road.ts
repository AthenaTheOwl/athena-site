import { BAR, BEAT } from "../clock";
import { hz, type Kit, tone } from "../synth";
import { CHORDS, each, ROOTS, type Line, type Score } from "./shared";

// The upper line drifts over the bar line. Leave space for a lower answer.
export const line: Line = [
  [0, 0, 69, 2.75], [0, 3, 76, 1], [1, 0, 74, 3],
  [2, 0, 72, 2.75], [2, 3, 65, 1], [3, 0, 70, 3],
  [4, 0, 67, 2.75], [4, 3, 74, 1], [5, 0, 77, 3],
  [6, 0, 76, 2.75], [6, 3, 72, 1], [7, 0, 69, 3],
];
export const answer: Line = [
  [1, 1.5, 65, 1], [1, 2.75, 64, 1], [3, 1.5, 62, 2],
  [5, 1.5, 58, 1], [5, 2.75, 62, 1], [7, 1.5, 60, 2],
];

// Two bowed tones reach the same note from opposite sides, then separate
// slightly as the vibrato opens. The tail stays clear of the next phrase.
function choir({ ctx, out }: Kit, note: number, at: number, seconds: number): void {
  for (const side of [-1, 1]) {
    const start = at + (side + 1) * 0.063, end = start + seconds + 2.6;
    const attack = Math.min(0.77, seconds * 0.62);
    const osc = ctx.createOscillator(), vibrato = ctx.createOscillator();
    const depth = ctx.createGain(), env = ctx.createGain(), pan = ctx.createStereoPanner();
    osc.type = "triangle";
    osc.frequency.value = hz(note);
    osc.detune.setValueAtTime(side * 19 - 11, start);
    osc.detune.linearRampToValueAtTime(side * 5, start + attack);
    vibrato.frequency.value = 4.45 + side * 0.33;
    depth.gain.setValueAtTime(0, start);
    depth.gain.linearRampToValueAtTime(7, start + seconds);
    vibrato.connect(depth).connect(osc.detune);
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(0.015, start + attack);
    env.gain.linearRampToValueAtTime(0.012, start + seconds);
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    env.gain.linearRampToValueAtTime(0, end + 0.05);
    pan.pan.value = side * 0.78;
    osc.connect(env).connect(pan).connect(out);
    osc.start(start);
    vibrato.start(start);
    osc.stop(end + 0.06);
    vibrato.stop(end + 0.06);
  }
}

export const road: Score = {
  bed: {
    level: 1.25, room: 0.53,
    play(kit, bar) {
      const { at, count } = bar;
      // Open voicings with a shifting upper extension. The low root stays centred.
      tone(kit, { note: ROOTS[bar.bar], at, seconds: BEAT * 2.6, level: 0.022, attack: 1.05, release: 2.25 });
      CHORDS[bar.bar].forEach((note, i) => {
        const side = i % 2 ? 1 : -1;
        tone(kit, { note: i === 1 || i === 3 ? note + 12 : note, at: at + i * 0.11,
          type: "triangle", cutoff: 970, level: 0.015, attack: 1.04 + i * 0.27,
          seconds: BAR * 0.86, release: 2.66, detune: side * (3 + i),
          pan: [0.72, -0.84, -0.62, 0.76][i] * (count % 16 < 8 ? 1 : -1) });
      });
      each(line, bar, (note, when, seconds) => {
        choir(kit, note, when, seconds);
        if (seconds > BEAT) tone(kit, {
          note: note + 12, at: when + 0.52, seconds: 1.64, level: 0.0048,
          attack: 1.29, release: 2.62, pan: bar.bar % 2 ? -0.82 : 0.82, detune: -6,
        });
      });
    },
  },
  pulse: {
    level: 1.47, room: 0.58,
    play(kit, { bar, at }) {
      // A pair of reverse swells replaces the drum pattern.
      [2, 1].forEach((index, i) => {
        const note = CHORDS[bar][index] + 12;
        tone(kit, { note, at: at + i * BEAT * 2, seconds: 1.22, attack: 1.17, release: 0.74,
          level: 0.03, pan: i ? -0.76 : 0.76, detune: i ? 4 : -4 });
      });
    },
  },
  bass: {
    level: 1, room: 0.17,
    play: (kit, { bar, at }) => tone(kit, {
      note: ROOTS[bar], at, seconds: BAR * 0.74, level: 0.043, type: "triangle",
      cutoff: 190, attack: 1.1, release: 1.62, detune: -4,
    }),
  },
  melody: {
    level: 1.19, room: 0.68,
    play: (kit, bar) => each(answer, bar, (note, at, seconds) => {
      tone(kit, { note, at, seconds, level: 0.048, type: "triangle", cutoff: 840,
        attack: 0.38, release: 2.4, pan: -0.71, detune: -4 });
      tone(kit, { note: note + 12, at: at + BEAT * 0.75, seconds, level: 0.021,
        attack: 0.59, release: 2.27, pan: 0.75, detune: 6 });
    }),
  },
  lift: {
    level: 1.48, room: 0.68,
    play(kit, { bar, at }) {
      // A high reflection lingers after the last swell.
      [3, 1, 2].forEach((index, i) => tone(kit, {
        note: CHORDS[bar][index] + (i === 1 ? 24 : 12), at: at + i * BEAT * 1.25,
        seconds: 1.21, level: i === 1 ? 0.009 : 0.017, attack: 0.83,
        release: 2.63, pan: i * 0.81 - 0.81, detune: i * 5 - 3,
      }));
    },
  },
};
