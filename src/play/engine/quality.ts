import type { Quality } from "../contracts";

const STEPS: Quality[] = [
  { scale: 2, effects: true, fps: 60 },
  { scale: 1.5, effects: true, fps: 60 },
  { scale: 1, effects: true, fps: 60 },
  { scale: 1, effects: false, fps: 60 },
  { scale: 1, effects: false, fps: 30 },
];
const WINDOW = 60;

/** Averages 60 frames and steps down when they run slow. Never steps back up. */
export class QualityMeter {
  #step: number;
  #sum = 0;
  #count = 0;
  #failed = false;

  constructor(pixelRatio: number) {
    this.#step = pixelRatio > 1.5 ? 0 : pixelRatio > 1 ? 1 : 2;
  }
  get quality(): Quality { return STEPS[this.#step]; }

  /** Returns what changed after this frame, if anything. */
  push(frameMs: number): "lower" | "failed" | null {
    if (frameMs > 250) return null; // the tab was away
    this.#sum += frameMs;
    if (++this.#count < WINDOW) return null;
    const average = this.#sum / this.#count;
    this.#sum = this.#count = 0;
    // A 50 Hz screen averages 20 ms, so allow a little over.
    if (average <= (this.quality.fps === 60 ? 20.5 : 40)) return null;
    if (this.#step < STEPS.length - 1) { this.#step += 1; return "lower"; }
    if (this.#failed) return null;
    this.#failed = true;
    return "failed";
  }
}
