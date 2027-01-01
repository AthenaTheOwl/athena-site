import { BAR, BARS, barTime, LOOP, nextBar } from "./clock";
import type { LayerScore } from "./scores";
import { PAD } from "./stems";
import type { Kit } from "./synth";

/** One layer of music. It starts on a bar line and keeps its place in the shared eight bars. */
export interface LayerSource {
  start(at: number): void;
  /** Schedule everything that begins before this time. */
  fill(until: number): void;
  stop(at: number): void;
}

/** Plays a score. */
export class SynthLayer implements LayerSource {
  #held: AudioScheduledSourceNode[] = [];
  #next = 0;
  #end = Infinity;
  constructor(private kit: Kit, private score: LayerScore, private origin: number) {}

  start(at: number): void {
    this.#next = nextBar(at, this.origin);
    this.#held = this.score.hold?.(this.kit, at) ?? [];
  }
  fill(until: number): void {
    for (let at; (at = barTime(this.#next, this.origin)) < Math.min(until, this.#end); this.#next++) {
      // After a long stall the past is skipped, so old notes never pile up.
      if (at + BAR / 2 < this.kit.ctx.currentTime) continue;
      this.score.play?.(this.kit, { bar: this.#next % BARS, at, count: this.#next });
    }
  }
  stop(at: number): void {
    this.#end = at;
    for (const node of this.#held) node.stop(at);
  }
}

/** Plays a recorded loop. */
export class FileLayer implements LayerSource {
  #node: AudioBufferSourceNode;
  constructor(kit: Kit, buffer: AudioBuffer, gain: number, private origin: number) {
    this.#node = kit.ctx.createBufferSource();
    this.#node.buffer = buffer;
    this.#node.loop = true;
    this.#node.loopStart = PAD;
    this.#node.loopEnd = PAD + LOOP;
    const level = kit.ctx.createGain();
    level.gain.value = gain;
    this.#node.connect(level).connect(kit.out);
  }
  start(at: number): void { this.#node.start(at, PAD + ((at - this.origin) % LOOP)); }
  fill(): void {}
  stop(at: number): void { this.#node.stop(at); }
}
