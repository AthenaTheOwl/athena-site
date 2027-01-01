import { BAR, BEAT } from "../clock";
import { air, drone, GLASS, puff, random, strike, thud, tone } from "../synth";
import { CHORDS, each, ROOTS, type Line, type Score } from "./shared";

export const line: Line = [
  [0, 1, 69, 1.5], [0, 2.5, 72, 1.5], [1, 0, 74, 2], [1, 3, 69, 1],
  [2, 0, 70, 1.5], [2, 2, 69, 1.5], [3, 0, 65, 3],
  [4, 1, 67, 1], [4, 2, 70, 1], [4, 3, 74, 1], [5, 0, 72, 1.5], [5, 2, 70, 2],
  [6, 0, 69, 2], [6, 2.5, 67, 1.5], [7, 0, 64, 3],
];

/** Rain on a roof, a low hum and a slow pad. */
export const deck: Score = {
  bed: {
    level: 1, room: 0.25,
    hold: (kit, at) => [
      ...air(kit, at, { low: 1100, high: 6500, level: 0.03 }),
      ...air(kit, at, { low: 90, high: 380, level: 0.05, swell: 0.5, rate: 0.045 }),
      ...drone(kit, at, { note: 38, level: 0.022, type: "sawtooth", cutoff: 260 }),
    ],
    play(kit, { bar, at, count }) {
      CHORDS[bar].forEach((note, i) => tone(kit, {
        note, at, seconds: BAR * 0.8, level: 0.022, type: "sawtooth", cutoff: 900,
        attack: 1.1, release: 1.4, pan: i * 0.3 - 0.45, detune: i % 2 ? 5 : -5,
      }));
      const next = random(count + 1);
      for (let i = 0; i < 9; i++) {
        puff(kit, { at: at + next() * BAR, attack: 0.002, fade: 0.03 + next() * 0.04, level: 0.05 + next() * 0.07, tune: 1800 + next() * 3200, q: 9, pan: next() * 1.6 - 0.8 });
      }
    },
  },
  pulse: {
    level: 0.91, room: 0.1,
    play(kit, { at }) {
      for (const beat of [0, 2.5]) thud(kit, { at: at + beat * BEAT, level: 0.17 });
      for (let i = 0; i < 8; i++) {
        puff(kit, { at: at + i * BEAT / 2, attack: 0.002, fade: 0.05, level: i % 2 ? 0.055 : 0.025, tune: 7000, q: 1.5, pan: i % 4 < 2 ? 0.25 : -0.25 });
      }
    },
  },
  bass: {
    level: 0.83, room: 0,
    play(kit, { bar, at }) {
      for (const [beat, beats] of [[0, 1.6], [2.5, 1.2]]) {
        tone(kit, { note: ROOTS[bar], at: at + beat * BEAT, seconds: beats * BEAT, level: 0.1, type: "sawtooth", cutoff: 340, release: 0.2 });
      }
    },
  },
  melody: {
    level: 2.45, room: 0.5,
    play: (kit, bar) => each(line, bar, (note, at, seconds) => {
      strike(kit, { note, at, level: 0.05, body: GLASS, pan: 0.15 });
      tone(kit, { note, at, seconds, level: 0.022, type: "triangle", attack: 0.05, release: 0.4, pan: -0.15 });
    }),
  },
  lift: {
    level: 3.35, room: 0.5,
    play(kit, { bar, at }) {
      for (let i = 0; i < 8; i++) {
        strike(kit, { note: CHORDS[bar][[0, 2, 1, 3][i % 4]] + 24, at: at + i * BEAT / 2, level: 0.024, body: GLASS, pan: i % 2 ? 0.5 : -0.5 });
      }
    },
  },
};
