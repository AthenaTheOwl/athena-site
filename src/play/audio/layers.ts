import { BAR, BARS, barTime, nextBar } from "./clock";
import type { LayerScore } from "./scores";
import type { Loop } from "./stems";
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

/** Plays the recorded loops of one layer. */
export class FileLayer implements LayerSource {
  #nodes: AudioBufferSourceNode[];
  constructor(ctx: BaseAudioContext, out: AudioNode, private loops: Loop[], private origin: number) {
    this.#nodes = loops.map((loop) => {
      const node = ctx.createBufferSource(), level = ctx.createGain();
      node.buffer = loop.buffer;
      node.loop = true;
      node.loopStart = loop.start;
      node.loopEnd = loop.end;
      level.gain.value = loop.gain;
      node.connect(level).connect(out);
      return node;
    });
  }
  start(at: number): void {
    this.#nodes.forEach((node, i) => {
      const { start, end } = this.loops[i];
      node.start(at, start + ((at - this.origin) % (end - start)));
    });
  }
  fill(): void {}
  stop(at: number): void { for (const node of this.#nodes) node.stop(at); }
}
