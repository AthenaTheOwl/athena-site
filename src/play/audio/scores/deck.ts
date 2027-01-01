import { BEAT } from "../clock";
import { type Kit, pluck, puff, thud, tone } from "../synth";
import { CHORDS, each, ROOTS, type Line, type Score } from "./shared";

// Keep the rising fifth, then let the top of each phrase bend back down.
export const line: Line = [
  [0, 0.5, 62, 0.5], [0, 1.25, 69, 0.75], [0, 2.5, 65, 1],
  [1, 0.75, 64, 1.25], [1, 2.75, 60, 0.5], [1, 3.5, 62, 0.5],
  [2, 0.5, 58, 0.5], [2, 1.25, 65, 0.75], [2, 2.5, 62, 1],
  [3, 0.75, 60, 1.25], [3, 2.75, 57, 0.5],
  [4, 0.5, 55, 0.5], [4, 1.25, 62, 0.75], [4, 2.5, 65, 1],
  [5, 0.75, 62, 1.25], [5, 2.75, 58, 0.5], [5, 3.5, 57, 0.5],
  [6, 0.5, 57, 0.5], [6, 1.25, 64, 0.75], [6, 2.5, 60, 1],
  [7, 0.75, 67, 1.25], [7, 2.75, 64, 0.5], [7, 3.5, 60, 0.5],
];

// Sixteenth-note positions, with a short octave pickup into the downbeat.
const RIFF = [0, 3, 6, 8, 10, 11, 14] as const;
function riff(kit: Kit, root: number, at: number, turn: boolean): void {
  for (const step of RIFF) {
    const strong = step === 0 || step === 8;
    const note = root + (step === 11 ? 12 : step === 14 && turn ? 7 : 0);
    const when = at + step * BEAT / 4;
    const weight = strong ? 1 : step === 10 ? 0.45 : 0.74;
    pluck(kit, { note, at: when, level: 0.083 * weight, decay: strong ? 1.08 : 0.68,
      color: strong ? 5.6 : 3.8, pan: 0 });
    // The clipped octave gives the bass a hard edge on small speakers.
    tone(kit, { note: note + 12, at: when + 0.009, type: "square", cutoff: 390,
      seconds: strong ? 0.18 : 0.08, attack: 0.016, release: 0.12, level: 0.015 * weight, detune: -6 });
  }
}

export const deck: Score = {
  bed: {
    level: 1.59, room: 0.23,
    play(kit, bar) {
      const root = ROOTS[bar.bar];
      riff(kit, root, bar.at, bar.bar % 2 === 1);
      // Leave the centre clear for the riff. Let the chords trail behind it.
      [0, 2].forEach((index, i) => tone(kit, {
        note: CHORDS[bar.bar][index], at: bar.at + 0.08, type: "sawtooth",
        cutoff: 525, level: 0.016, seconds: BEAT * 2.8, attack: 0.62,
        release: 1.38, pan: i ? 0.58 : -0.58, detune: i ? 4 : -5,
      }));
      each(line, bar, (note, at, seconds) => {
        const pan = bar.bar % 2 ? 0.22 : -0.22;
        pluck(kit, { note, at, level: 0.045, decay: seconds + 0.78, pan, color: 2.85 });
        tone(kit, { note, at: at + BEAT * 0.75, seconds: 0.09, level: 0.009, attack: 0.07,
          release: 1.08, detune: -5, pan: -pan * 2 });
      });
    },
  },
  pulse: {
    level: 0.9, room: 0.08,
    play(kit, { at, bar, count }) {
      const kicks = bar % 2 ? [0, 0.75, 1.75, 2.5, 3.75] : [0, 0.75, 1.5, 2, 2.75];
      for (const beat of kicks) thud(kit, {
        at: at + beat * BEAT, level: beat % 1 ? 0.108 : 0.16, note: 31, fade: 0.26,
      });
      // A late backbeat with a short, dark snare. No continuous cymbal layer.
      for (const beat of [1, 3]) {
        const hit = at + beat * BEAT + 0.018;
        tone(kit, { note: 58, slide: 53, at: hit, seconds: 0.045, level: 0.062, attack: 0.004, release: 0.105 });
        puff(kit, { at: hit, attack: 0.003, fade: 0.085, level: 0.12, tune: 1250, q: 1.3, slide: 660, pan: 0.1 });
      }
      if (count % 4 === 3) thud(kit, { at: at + 3.5 * BEAT, note: 45, level: 0.065, fade: 0.16 });
    },
  },
  bass: {
    level: 1.37, room: 0.03,
    play(kit, { bar, at }) {
      for (const beat of [0, 1.5, 2, 2.75, 3.5]) {
        const when = at + beat * BEAT + 0.035;
        tone(kit, { note: ROOTS[bar] - 12, at: when, seconds: beat % 2 ? 0.17 : 0.35, level: 0.116,
          type: "triangle", cutoff: 180, attack: 0.064, release: 0.17 });
        tone(kit, { note: ROOTS[bar], at: when, seconds: 0.13, level: 0.064,
          type: "sawtooth", cutoff: 285, attack: 0.052, release: 0.15, detune: 4 });
      }
    },
  },
  melody: {
    level: 1.86, room: 0.64,
    play(kit, { bar, at }) {
      const note = CHORDS[bar][bar % 2 ? 0 : 1] + 12;
      const start = at + (bar % 2 ? 0.5 : 1.75) * BEAT;
      for (const side of [-1, 1]) tone(kit, {
        note: note - 0.18, slide: note, at: start + (side + 1) * 0.026,
        seconds: BEAT * 1.28, level: 0.038, type: "triangle", cutoff: 980,
        attack: 0.19, release: 1.07, pan: side * 0.53, detune: side * 6,
      });
    },
  },
  lift: {
    level: 1.9, room: 0.45,
    play(kit, { bar, at }) {
      [2, 1, 0, 2, 1, 0].forEach((index, i) => pluck(kit, {
        note: CHORDS[bar][index] + 12, at: at + [1, 2, 5, 9, 12, 13][i] * BEAT / 4,
        level: i % 3 ? 0.103 : 0.068, decay: 0.85, pan: i % 2 ? 0.59 : -0.59, color: 2.4,
      }));
    },
  },
};
