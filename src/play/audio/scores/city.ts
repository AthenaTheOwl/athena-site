import { BEAT } from "../clock";
import { BELL, BOX, drone, puff, strike, thud, tone } from "../synth";
import { CHORDS, each, ROOTS, type Line, type Score } from "./shared";

export const line: Line = [
  [0, 0, 74, 1], [0, 1, 77, 0.5], [0, 1.5, 76, 0.5], [0, 2, 74, 1], [0, 3, 69, 1],
  [1, 0, 72, 1.5], [1, 2, 69, 2],
  [2, 0, 70, 1], [2, 1, 74, 0.5], [2, 1.5, 72, 0.5], [2, 2, 70, 1], [2, 3, 65, 1], [3, 0, 69, 3],
  [4, 0, 67, 1], [4, 1, 70, 1], [4, 2, 74, 1], [4, 3, 79, 1], [5, 0, 77, 1.5], [5, 2, 74, 2],
  [6, 0, 76, 1], [6, 1, 72, 1], [6, 2, 69, 2], [7, 0, 72, 1], [7, 1, 70, 1], [7, 2, 69, 2],
];

/** Clockwork: ticking, a bellows breathing in and out, and bells. */
export const city: Score = {
  bed: {
    level: 1, room: 0.18,
    hold: (kit, at) => drone(kit, at, { note: 38, level: 0.018, type: "square", cutoff: 190 }),
    play(kit, { bar, at }) {
      for (let beat = 0; beat < 4; beat++) {
        const when = at + beat * BEAT, tock = beat % 2;
        puff(kit, { at: when, attack: 0.001, fade: 0.025, level: 0.28, tune: tock ? 1900 : 2700, q: 7, pan: tock ? 0.2 : -0.2 });
        strike(kit, { note: tock ? 86 : 93, at: when, level: 0.008, body: [[1, 1, 0.06]], pan: tock ? 0.2 : -0.2 });
      }
      puff(kit, { at, attack: 1.3 * BEAT, fade: 0.7 * BEAT, level: 0.07, tune: 420, slide: 760, q: 0.8 });
      puff(kit, { at: at + 2 * BEAT, attack: 0.5 * BEAT, fade: 1.4 * BEAT, level: 0.05, tune: 620, slide: 300, q: 0.8 });
      CHORDS[bar].forEach((note, i) => tone(kit, {
        note, at, seconds: 2.6 * BEAT, level: 0.02, type: "square", cutoff: 1100, attack: 1.3 * BEAT, release: 1.2 * BEAT, pan: 0.36 - i * 0.24,
      }));
    },
  },
  pulse: {
    level: 1.07, room: 0.08,
    play(kit, { at }) {
      for (const beat of [0, 2]) thud(kit, { at: at + beat * BEAT, level: 0.14, note: 38, fade: 0.18 });
      for (let i = 0; i < 12; i++) { // three teeth to the beat
        if (i % 3) puff(kit, { at: at + i * BEAT / 3, attack: 0.001, fade: 0.018, level: 0.12, tune: 3600 + (i % 3) * 500, q: 8, pan: 0.5 });
      }
    },
  },
  bass: {
    level: 1.02, room: 0.05,
    play(kit, { bar, at }) {
      const root = ROOTS[bar];
      const fifth = root + 7;
      [root, fifth, root, fifth].forEach((note, beat) => {
        tone(kit, { note, at: at + beat * BEAT, seconds: 0.16, level: beat % 2 ? 0.08 : 0.12, type: "triangle", attack: 0.006, release: 0.3 });
      });
    },
  },
  melody: { level: 3.72, room: 0.35, play: (kit, bar) => each(line, bar, (note, at) => strike(kit, { note: note + 12, at, level: 0.05, body: BOX, pan: -0.2 })) },
  lift: {
    level: 1.93, room: 0.5,
    play(kit, { bar, at }) {
      const chord = CHORDS[bar];
      [chord[3], chord[2], chord[1], chord[2]].forEach((note, beat) => strike(kit, { note: note + 12, at: at + beat * BEAT, level: 0.045, body: BELL, pan: beat % 2 ? 0.4 : -0.4 }));
    },
  },
};
