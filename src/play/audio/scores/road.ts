import { BAR, BEAT } from "../clock";
import { pluck, thud, tone } from "../synth";
import { CHORDS, each, ROOTS, swell, type Line, type Score } from "./shared";

// A high, sustained call crosses a bar line. Let the lower voice answer in the gaps.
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

export const road: Score = {
  bed: {
    level: 1, room: 0.8,
    play(kit, bar) {
      swell(kit, bar, 0.0135, 1.38);
      tone(kit, { note: ROOTS[bar.bar], at: bar.at, seconds: BEAT * 2.7, level: 0.022,
        attack: 0.75, release: 1.75 });
      each(line, bar, (note, at, seconds) => {
        const attack = Math.min(0.68, seconds * 0.44);
        tone(kit, { note, at, seconds, level: 0.019, attack, release: 1.84, pan: -0.23 });
        tone(kit, { note, at: at + 0.055, seconds, level: 0.009, attack, release: 2.2,
          type: "triangle", detune: 5, cutoff: 1150, pan: 0.45 });
        if (seconds > BEAT) tone(kit, { note: note + 12, at: at + 0.35, seconds: 1.46,
          level: 0.0038, attack: 1.16, release: 2.15, pan: 0.61, detune: -5 });
      });
    },
  },
  pulse: {
    level: 0.91, room: 0.17,
    play(kit, { at }) {
      for (const beat of [0, 0.75, 2.5]) thud(kit, {
        at: at + beat * BEAT, level: beat === 0.75 ? 0.035 : 0.075, note: 33, fade: 0.44,
      });
    },
  },
  bass: {
    level: 0.96, room: 0.08,
    play: (kit, { bar, at }) => tone(kit, {
      note: ROOTS[bar], at, seconds: BAR * 0.76, level: 0.045, type: "triangle",
      cutoff: 190, attack: 0.62, release: 0.85, detune: -4,
    }),
  },
  melody: {
    level: 2.75, room: 0.7,
    play: (kit, bar) => each(answer, bar, (note, at, seconds) => pluck(kit, {
      note, at, level: 0.078, decay: seconds + 1.6, color: 2.6, pan: -0.37,
    })),
  },
  lift: {
    level: 1.34, room: 0.85,
    play(kit, { bar, at }) {
      CHORDS[bar].slice(1).forEach((note, i) => tone(kit, {
        note: note + 12, at: at + i * BEAT, seconds: 1.35, level: 0.013, attack: 0.8,
        release: 2, pan: i * 0.56 - 0.56, detune: i * 4 - 3,
      }));
    },
  },
};
