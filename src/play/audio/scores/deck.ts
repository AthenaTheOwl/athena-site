import { BEAT } from "../clock";
import { pluck, thud, tone } from "../synth";
import { CHORDS, each, ROOTS, swell, type Line, type Score } from "./shared";

// A rising fifth slips past the beat, reaches the ninth, then falls away.
export const line: Line = [
  [0, 0.5, 62, 0.75], [0, 1.25, 69, 0.75], [0, 2.5, 76, 1.5],
  [1, 0.5, 74, 0.75], [1, 2.25, 69, 1.5],
  [2, 0.5, 58, 0.75], [2, 1.25, 65, 0.75], [2, 2.5, 72, 1.5],
  [3, 0.5, 74, 1.5], [3, 3.25, 65, 0.75],
  [4, 0.5, 62, 0.75], [4, 1.25, 67, 0.75], [4, 2.5, 74, 1.5],
  [5, 0.5, 77, 0.75], [5, 1.25, 74, 1], [5, 2.75, 70, 1],
  [6, 0.5, 60, 0.75], [6, 1.25, 67, 0.75], [6, 2.5, 76, 1.5],
  [7, 0.5, 72, 1.5], [7, 2.25, 69, 1.5],
];

export const deck: Score = {
  bed: {
    level: 1, room: 0.54,
    play(kit, bar) {
      swell(kit, bar, 0.023, 0.85);
      // Keep some propulsion even before the visitor takes a job.
      for (const beat of [0, 1.5, 2, 3.5]) {
        pluck(kit, { note: ROOTS[bar.bar], at: bar.at + beat * BEAT, level: beat % 1 ? 0.038 : 0.067,
          decay: 1.25, color: 4, pan: 0 });
      }
      each(line, bar, (note, at, seconds) => {
        const pan = bar.bar % 2 ? 0.25 : -0.25;
        pluck(kit, { note, at, level: 0.046, decay: seconds + 1.15, pan, color: 3.2 });
        // A dotted-eighth reply, darker and on the opposite side.
        tone(kit, { note, at: at + BEAT * 0.75, seconds: 0.09, level: 0.008, attack: 0.07,
          release: 1.15, detune: -5, pan: -pan * 2 });
      });
    },
  },
  pulse: {
    level: 0.8, room: 0.06,
    play(kit, { bar, at }) {
      for (const beat of [0, 1, 2, 3]) thud(kit, { at: at + beat * BEAT, level: 0.14, note: 32, fade: 0.32 });
      for (const beat of [0.5, 1.75, 2.5, 3.25]) pluck(kit, {
        note: ROOTS[bar] + 12, at: at + beat * BEAT, level: 0.036, decay: 0.4, color: 5, pan: 0.18,
      });
    },
  },
  bass: {
    level: 1.72, room: 0.04,
    play(kit, { bar, at }) {
      for (const beat of [0.25, 1.25, 2.25, 3.25]) {
        tone(kit, { note: ROOTS[bar] - 12, at: at + beat * BEAT, seconds: 0.32, level: 0.09,
          type: "triangle", cutoff: 185, attack: 0.15, release: 0.26 });
        // Keep the offbeat audible on speakers that roll off the sub-bass.
        tone(kit, { note: ROOTS[bar], at: at + beat * BEAT, seconds: 0.26, level: 0.039,
          type: "triangle", attack: 0.09, release: 0.26 });
      }
    },
  },
  melody: {
    level: 1.7, room: 0.65,
    play(kit, { bar, at }) {
      const note = CHORDS[bar][bar % 2 ? 2 : 1] + 12;
      tone(kit, { note, at, seconds: BEAT * 2.3, level: 0.046, attack: 1.1, release: 1.7, pan: 0.18 });
      tone(kit, { note, at: at + 0.09, seconds: BEAT * 2.3, level: 0.022, type: "triangle",
        attack: 1.35, release: 1.55, detune: -6, pan: -0.42 });
    },
  },
  lift: {
    level: 2.12, room: 0.72,
    play(kit, { bar, at }) {
      [0, 2, 1, 3, 2, 1].forEach((index, i) => pluck(kit, {
        note: CHORDS[bar][index] + 12, at: at + i * BEAT / 2, level: 0.065,
        decay: 1.25, pan: i % 2 ? 0.48 : -0.48, color: 2.7,
      }));
    },
  },
};
