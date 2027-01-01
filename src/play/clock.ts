// SPDX-License-Identifier: MIT
import grid from "./grid.json";

export const BEAT = 60 / grid.bpm;
export const BAR = grid.beatsPerBar * BEAT;
export const BARS = grid.bars;
export const LOOP = BARS * BAR;
export type ShiftMark = "call" | "reveal" | "receipt";

/** The soundtrack supplies the playhead while audible. Keep its last position
 * when it drops out, with a monotonic fallback that needs no audio permission. */
export function createClock(now = () => performance.now() / 1000) {
  let anchor = now(), offset = 0, paused = false;
  let read: (() => number | null) | null = null;

  function seek(seconds: number) {
    offset = seconds;
    anchor = now();
  }
  function seconds() {
    if (paused) return offset;
    const sample = read?.();
    if (sample != null && Number.isFinite(sample)) {
      seek(sample);
      return sample;
    }
    return offset + (now() - anchor);
  }
  return {
    seconds, seek,
    follow(source: typeof read) {
      seek(seconds());
      read = source;
    },
    pause() {
      if (paused) return;
      seek(seconds());
      paused = true;
    },
    resume() {
      if (!paused) return;
      anchor = now();
      paused = false;
    },
    mark(name: ShiftMark) {
      const at = seconds();
      window.dispatchEvent(new CustomEvent("shift:mark", { detail: { name, beat: at / BEAT, seconds: at } }));
    },
  };
}

/** The stage and any workbench drawing over it share the same silent epoch. */
const clocks = new WeakMap<object, ReturnType<typeof createClock>>();
export function sceneClock(sound: { readonly beat: number | null }) {
  const current = clocks.get(sound);
  if (current) return current;
  const clock = createClock();
  clock.follow(() => {
    const beat = sound.beat;
    return beat == null ? null : beat * BEAT;
  });
  clocks.set(sound, clock);
  return clock;
}
