import type { WorldId } from "../contracts";
import { LOOP } from "./clock";
import { LAYERS, type LayerName } from "./scores";
import list from "./stems/stems.json";

// Recorded loops. A layer listed in stems/stems.json plays its file; any other layer plays its score.
//
// To add one, put the file at stems/<world>/<layer>.m4a and list it:
//   "deck": { "bed": { "gain": 1, "source": "where it came from", "licence": "CC BY 4.0" } }
//
// Each file is AAC at about 96 kbps and holds eight bars at 72 beats a minute in D minor, following
// the chords in scores/shared.ts. It begins with the last 0.25 seconds of the loop and finishes with
// the first 0.25 seconds again, which hides the silence that encoders add.

export const PAD = 0.25;
export const WORLD_BYTES = 1_600_000;

export interface Stem { gain: number; source: string; licence: string }
export type StemList = Record<WorldId, Partial<Record<LayerName, Stem>>>;
export type StemSource = (world: WorldId, layer: LayerName) => { url: string; gain: number } | null;

const files = import.meta.glob<string>("./stems/*/*.m4a", { query: "?url", import: "default", eager: true });

export const builtInStems: StemSource = (world, layer) => {
  const stem = (list as StemList)[world][layer], url = files[`./stems/${world}/${layer}.m4a`];
  return stem && url ? { url, gain: stem.gain } : null;
};

/** Problems with a list of stems, given the size in bytes of each file that exists ("deck/bed"). */
export function checkStems(stems: StemList, sizes: Record<string, number>): string[] {
  const problems: string[] = [], listed = new Set<string>();
  for (const [world, layers] of Object.entries(stems)) {
    let total = 0;
    for (const [layer, stem] of Object.entries(layers)) {
      const id = `${world}/${layer}`;
      listed.add(id);
      if (!LAYERS.includes(layer as LayerName)) problems.push(`${id} is not a layer`);
      if (!stem.source || !stem.licence) problems.push(`${id} needs a source and a licence`);
      if (!(stem.gain > 0 && stem.gain <= 2)) problems.push(`${id} needs a gain above 0 and up to 2`);
      if (sizes[id] === undefined) problems.push(`${id} has no file`);
      total += sizes[id] ?? 0;
    }
    if (total > WORLD_BYTES) problems.push(`${world} is ${total} bytes, over the limit of ${WORLD_BYTES}`);
  }
  for (const id of Object.keys(sizes)) if (!listed.has(id)) problems.push(`${id} is not listed`);
  return problems;
}

/** Downloads and decodes loops, and keeps those of the two most recent levels. */
export class StemLoader {
  #ctx: BaseAudioContext;
  #worlds = new Map<WorldId, Map<string, Promise<AudioBuffer>>>();
  constructor(ctx: BaseAudioContext) { this.#ctx = ctx; }

  load(world: WorldId, url: string): Promise<AudioBuffer> {
    const loops = this.#worlds.get(world) ?? new Map<string, Promise<AudioBuffer>>();
    this.#worlds.delete(world);
    this.#worlds.set(world, loops);
    if (this.#worlds.size > 2) this.#worlds.delete(this.#worlds.keys().next().value!);
    let loop = loops.get(url);
    if (!loop) {
      loop = decode(this.#ctx, url).then((buffer) => {
        if (buffer.duration < PAD + LOOP) throw new Error(`${url} is shorter than eight bars`);
        return buffer;
      });
      loop.catch(() => loops.delete(url));
      loops.set(url, loop);
    }
    return loop;
  }
}

export async function decode(ctx: BaseAudioContext, url: string): Promise<AudioBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return ctx.decodeAudioData(await response.arrayBuffer());
}
