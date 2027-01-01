import { BAR, BEAT } from "../clock";
import { tone, type Kit } from "../synth";

export const LAYERS = ["bed", "pulse", "bass", "melody", "lift"] as const;
export type LayerName = (typeof LAYERS)[number];

/** Which bar of eight this is, when it starts, and a number that keeps counting. */
export interface Bar { bar: number; at: number; count: number }
export interface LayerScore {
  /** Balance within the level, set by measuring each layer alone. */
  level: number;
  /** How much is sent to the shared room, 0 to 1. */
  room: number;
  /** Sounds that run for as long as the layer does. */
  hold?(kit: Kit, at: number): AudioScheduledSourceNode[];
  /** Everything that starts inside one bar. */
  play?(kit: Kit, bar: Bar): void;
}
export type Score = Record<LayerName, LayerScore>;

/** Every level follows the same eight chords, so two of them can overlap during a crossfade. */
export const CHORDS: readonly (readonly number[])[] = [
  [53, 57, 60, 64], [53, 57, 60, 64], // D minor 9
  [53, 58, 60, 65], [53, 58, 62, 65], // B flat
  [55, 58, 62, 65], [55, 58, 62, 65], // G minor 7
  [55, 57, 60, 64], [52, 57, 60, 64], // A minor 7
];
export const ROOTS: readonly number[] = [38, 38, 34, 34, 43, 43, 45, 45];

/** [bar, beat, note, beats]. Notes are MIDI numbers; 60 is middle C. */
export type Line = readonly (readonly [number, number, number, number])[];

export function each(line: Line, bar: Bar, play: (note: number, at: number, seconds: number) => void): void {
  for (const [b, beat, note, beats] of line) if (b === bar.bar) play(note, bar.at + beat * BEAT, beats * BEAT);
}

/** Spread the chord across the stereo field. A quieter, slowly beating octave
 * opens behind it. Staggered envelopes keep the harmony moving between bars. */
export function swell(kit: Kit, { bar, at, count }: Bar, level: number, attack: number): void {
  const drift = Math.sin(count * Math.PI / 6);
  CHORDS[bar].forEach((note, i) => {
    const pan = [-0.38, 0.55, 0.26, -0.64][i];
    const when = at + i * 0.064;
    tone(kit, {
      note, at: when, seconds: BAR * 0.82, level, type: "triangle", cutoff: 760,
      attack: attack + i * 0.09, release: 1.75, pan, detune: pan * 4,
    });
    if (i === 1 || i === 3) tone(kit, {
      note: note + 12, at: when + 0.19, seconds: BAR * 0.75, level: level * (0.42 + drift * pan * 0.22),
      attack: attack + 0.55, release: 2.3, pan: -pan, detune: -pan * 7,
    });
  });
}
