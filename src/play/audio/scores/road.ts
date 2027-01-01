import { BAR, BEAT } from "../clock";
import { air, drone, strike, THUMB, thud, tone } from "../synth";
import { CHORDS, each, ROOTS, type Line, type Score } from "./shared";

/** The quiet theme. It belongs to the bed, so the road has a tune even with no job open. */
export const line: Line = [
  [0, 0, 62, 1.5], [0, 2, 65, 1], [0, 3, 67, 1], [1, 0, 69, 3],
  [2, 0, 70, 1.5], [2, 2, 69, 1], [2, 3, 65, 1], [3, 0, 62, 3],
  [4, 0, 67, 1.5], [4, 2, 65, 1], [4, 3, 62, 1], [5, 0, 58, 3],
  [6, 0, 60, 1.5], [6, 2, 64, 1], [6, 3, 67, 1], [7, 0, 64, 3],
];
export const answer: Line = [
  [1, 1, 77, 1], [1, 2, 76, 2], [3, 1, 74, 1], [3, 2, 72, 2], [5, 1, 70, 1], [5, 2, 74, 2], [7, 1, 72, 1], [7, 2, 69, 2],
];

/** The quietest level: wind, a low fifth and a small plucked tune. */
export const road: Score = {
  bed: {
    level: 1, room: 0.45,
    hold: (kit, at) => [
      ...air(kit, at, { low: 180, high: 700, level: 0.022, swell: 0.6, rate: 0.05 }),
      ...drone(kit, at, { note: 38, level: 0.014, type: "triangle", cutoff: 300 }),
    ],
    play(kit, bar) {
      each(line, bar, (note, at) => strike(kit, { note, at, level: 0.05, body: THUMB, pan: 0.1 }));
      CHORDS[bar.bar].slice(0, 3).forEach((note, i) => tone(kit, {
        note, at: bar.at, seconds: BAR * 0.8, level: 0.012, type: "triangle", attack: 1.3, release: 1.5, pan: i * 0.4 - 0.4,
      }));
    },
  },
  pulse: {
    level: 0.68, room: 0.2,
    play(kit, { at }) { for (const beat of [0, 0.5, 2]) thud(kit, { at: at + beat * BEAT, level: beat === 0.5 ? 0.05 : 0.1, note: 36, fade: 0.4 }); },
  },
  bass: {
    level: 0.80, room: 0.15,
    play: (kit, { bar, at }) => tone(kit, { note: ROOTS[bar], at, seconds: BAR * 0.85, level: 0.055, type: "sawtooth", cutoff: 260, attack: 0.5, release: 0.6 }),
  },
  melody: {
    level: 2.34, room: 0.6,
    play: (kit, bar) => each(answer, bar, (note, at, seconds) => tone(kit, { note, at, seconds, level: 0.024, attack: 0.12, release: 0.5, pan: -0.3 })),
  },
  lift: {
    level: 1.64, room: 0.6,
    play(kit, { bar, at }) {
      CHORDS[bar].forEach((note, i) => tone(kit, { note: note + 12, at, seconds: BAR * 0.8, level: 0.012, type: "triangle", attack: 0.9, release: 1.2, pan: i * 0.4 - 0.6 }));
    },
  },
};
