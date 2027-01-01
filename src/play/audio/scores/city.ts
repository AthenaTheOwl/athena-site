import { BEAT } from "../clock";
import { clank, tick } from "../clockwork";
import { type Body, pluck, puff, strike, thud, tone } from "../synth";
import { CHORDS, each, ROOTS, swell, type Line, type Score } from "./shared";

// Alternating hands, with three, three and two eighth notes between accents.
export const line: Line = [
  [0, 0, 77, 1], [0, 1.5, 69, 1], [0, 3, 72, 1],
  [1, 0, 76, 1], [1, 1.5, 69, 1], [1, 3, 65, 1],
  [2, 0, 77, 1], [2, 1.5, 70, 1], [2, 3, 72, 1],
  [3, 0, 74, 1], [3, 1.5, 65, 1.5],
  [4, 0, 77, 1], [4, 1.5, 67, 1], [4, 3, 70, 1],
  [5, 0, 74, 1], [5, 1.5, 70, 1], [5, 3, 67, 1],
  [6, 0, 76, 1], [6, 1.5, 69, 1], [6, 3, 72, 1],
  [7, 0, 67, 1], [7, 1.5, 64, 1.5],
];

const CHIME: Body = [[1, 1, 3.8], [2.01, 0.24, 1.35], [3, 0.07, 0.55]];

export const city: Score = {
  bed: {
    level: 1, room: 0.47,
    play(kit, bar) {
      swell(kit, bar, 0.019, 1.25);
      // The escapement keeps straight eighths under the hammers' 3 + 3 + 2.
      for (let i = 0; i < 8; i++) {
        const high = i % 2 === 0;
        tick(kit, bar.at + i * BEAT / 2, high, high ? 0.023 : 0.031, high ? -0.38 : 0.34);
      }
      const root = ROOTS[bar.bar];
      tone(kit, { note: root, at: bar.at, seconds: BEAT * 2.6, level: 0.036,
        type: "triangle", attack: 0.27, release: 1.21 });
      each(line, bar, (note, at) => {
        const pan = note >= 72 ? 0.33 : -0.33;
        strike(kit, { note, at, level: 0.046, body: CHIME, pan });
        // On alternate passes a recessed lower hammer answers the upper one.
        if (bar.count % 16 < 8 || note >= 72) pluck(kit, {
          note: note - 12, at: at + BEAT * 0.5, level: 0.034, decay: 0.85, color: 3.8, pan: -pan,
        });
      });
    },
  },
  pulse: {
    level: 0.76, room: 0.12,
    play(kit, { at, count }) {
      // The piston lands with each hammer. Its return stroke fits between them.
      for (const beat of [0, 1.5, 3]) {
        const hit = at + beat * BEAT;
        thud(kit, { at: hit, note: 38, level: 0.135, fade: 0.24 });
        clank(kit, hit + 0.024, beat === 0 ? 0.11 : 0.084, beat === 1.5 ? 0.26 : -0.18);
      }
      for (const beat of [1, 2.5]) {
        const back = at + beat * BEAT;
        strike(kit, { note: 74, at: back, level: 0.04, body: [[1, 1, 0.35], [2, 0.24, 0.21]], pan: -0.22 });
        puff(kit, { at: back + 0.03, attack: 0.035, fade: 0.16, level: 0.075, tune: 1440, slide: 380, q: 2.8, pan: 0.3 });
      }
      // Wind the spring into alternate downbeats, leaving every eighth bar open.
      if (count % 2 === 1 && count % 8 !== 7) {
        for (const [i, beat] of [3.5, 3.68, 3.82, 3.92].entries()) {
          tick(kit, at + beat * BEAT, i % 2 === 1, 0.06 + i * 0.012, -0.42 + i * 0.24);
        }
      }
    },
  },
  bass: {
    level: 1.46, room: 0.09,
    play(kit, { bar, at }) {
      const root = ROOTS[bar];
      [root, root + 7, root + 12, root + 7].forEach((note, i) => pluck(kit, {
        note, at: at + (i + 0.25) * BEAT, level: 0.12, decay: 1.04, color: 4.6, pan: 0,
      }));
    },
  },
  melody: {
    level: 1.71, room: 0.65,
    play(kit, { bar, at }) {
      [1, 3].forEach((index, i) => tone(kit, {
        note: CHORDS[bar][index], at: at + (i * 2 + 0.5) * BEAT, seconds: BEAT, level: 0.046,
        type: "triangle", attack: 0.42, release: 1.25, pan: i ? -0.25 : 0.25, detune: i ? -4 : 4,
      }));
    },
  },
  lift: {
    level: 1.54, room: 0.7,
    play(kit, { bar, at }) {
      [3, 1, 0, 2].forEach((index, i) => strike(kit, {
        note: CHORDS[bar][index] + 12, at: at + (i + 0.75) * BEAT, level: 0.048,
        body: CHIME, pan: i % 2 ? 0.48 : -0.48,
      }));
    },
  },
};
