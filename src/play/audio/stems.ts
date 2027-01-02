// SPDX-License-Identifier: MIT
import type { WorldId } from "../contracts";
import { BAR } from "./clock";
import { LAYERS, type LayerName } from "./scores";
import list from "./stems/stems.json";

// Recorded loops. A level plays its score until all of its loops have arrived, then crosses over to them.
// A level with no loops, or whose loops do not load or do not match each other, keeps its score.
//
// Put files at stems/<level>/<name>.<ext> and describe them in stems/stems.json:
//
//   "deck": {
//     "rate": 48000,
//     "formats": [
//       { "ext": "webm", "start": 12000, "end": 1932000 },
//       { "ext": "m4a", "start": 12000, "end": 1932000 }
//     ],
//     "stems": [{ "name": "rain", "layer": "bed", "gain": 1, "source": "where it came from", "licence": "CC BY 4.0" }]
//   }
//
// Formats are tried in order, for the whole level at once. The first is meant to be Opus at about 96 kbps
// and the next a fallback for browsers that cannot decode it. Encoders add silence at the ends of a file by
// different amounts, so each format has its own loop points, counted in frames at `rate`. Leave some of the
// loop's own repeat outside both points. All files of a level have the same length, and the loop is a whole
// number of bars at 96 beats a minute. Sixteen bars are 40 seconds, or 1,920,000 frames at 48 kHz.
// Several stems may share a layer.

export const LEVEL_BYTES = 1_600_000;

export interface StemFormat { ext: string; start: number; end: number }
export interface Stem { name: string; layer: LayerName; gain: number; source: string; licence: string }
export interface StemLevel { rate: number; formats: StemFormat[]; stems: Stem[] }
export type StemList = Partial<Record<WorldId, StemLevel>>;

/** One format of a level, ready to fetch. Loop points are in seconds. */
export interface StemSet { start: number; end: number; stems: { layer: LayerName; gain: number; url: string }[] }
export type StemSource = (world: WorldId) => StemSet[];
export interface Loop { layer: LayerName; gain: number; buffer: AudioBuffer; start: number; end: number }

const files = import.meta.glob<string>("./stems/*/*.{webm,ogg,m4a,wav}", { query: "?url", import: "default", eager: true });

export const builtInStems: StemSource = (world) => {
  const level = (list as StemList)[world];
  return (level?.formats ?? []).map(({ ext, start, end }) => ({
    start: start / level!.rate,
    end: end / level!.rate,
    stems: level!.stems.map(({ name, layer, gain }) => ({ layer, gain, url: files[`./stems/${world}/${name}.${ext}`] })),
  }));
};

/** Problems with a list of stems, given the size in bytes of each file that exists ("deck/rain.webm"). */
export function checkStems(list: StemList, sizes: Record<string, number>): string[] {
  const problems: string[] = [], listed = new Set<string>();
  for (const [world, { rate, formats, stems }] of Object.entries(list)) {
    if (formats.length < 2) problems.push(`${world} needs a fallback format`);
    if (!stems.some((stem) => stem.layer === "bed")) problems.push(`${world} has no bed`);
    for (const { name, layer, gain, source, licence } of stems) {
      if (!LAYERS.includes(layer)) problems.push(`${world}/${name} names no layer`);
      if (!source || !licence) problems.push(`${world}/${name} needs a source and a licence`);
      if (!(gain > 0 && gain <= 2)) problems.push(`${world}/${name} needs a gain above 0 and up to 2`);
    }
    for (const { ext, start, end } of formats) {
      const bars = (end - start) / rate / BAR;
      if (!(start > 0 && bars > 0.5) || Math.abs(bars - Math.round(bars)) > 1e-6) problems.push(`${world} ${ext} does not loop on whole bars`);
      let total = 0;
      for (const { name } of stems) {
        const id = `${world}/${name}.${ext}`;
        listed.add(id);
        if (sizes[id] === undefined) problems.push(`${id} has no file`);
        total += sizes[id] ?? 0;
      }
      if (total > LEVEL_BYTES) problems.push(`${world} ${ext} is ${total} bytes, over the limit of ${LEVEL_BYTES}`);
    }
  }
  for (const id of Object.keys(sizes)) if (!listed.has(id)) problems.push(`${id} is not listed`);
  return problems;
}

/** Decodes one whole set. Fails if any file is missing, too short, or a different length from the others. */
export async function loadSet(ctx: BaseAudioContext, set: StemSet): Promise<Loop[]> {
  const fetchLoop = async ({ url, ...stem }: StemSet["stems"][number]): Promise<Loop> =>
    ({ ...stem, start: set.start, end: set.end, buffer: await decode(ctx, url) });
  // The first file shows whether this browser can decode the format, before the rest are fetched.
  const first = await fetchLoop(set.stems[0]);
  const loops = [first, ...await Promise.all(set.stems.slice(1).map(fetchLoop))];
  if (loops.some((loop) => loop.buffer.length !== first.buffer.length)) throw new Error("The loops differ in length");
  if (first.buffer.duration < set.end) throw new Error("The loops are shorter than their loop points");
  return loops;
}

/** Loads levels, and keeps the two most recent. */
export class StemLoader {
  #levels = new Map<WorldId, Promise<Loop[] | null>>();
  constructor(private ctx: BaseAudioContext, private source: StemSource) {}

  /** The loops of the first format that works, or null when there are none. */
  load(world: WorldId): Promise<Loop[] | null> {
    const level = this.#levels.get(world) ?? this.#first(this.source(world));
    this.#levels.delete(world);
    this.#levels.set(world, level);
    if (this.#levels.size > 2) this.#levels.delete(this.#levels.keys().next().value!);
    return level;
  }
  async #first(sets: StemSet[]): Promise<Loop[] | null> {
    for (const set of sets) {
      try { return await loadSet(this.ctx, set); } catch { /* try the next format */ }
    }
    return null;
  }
}

export async function decode(ctx: BaseAudioContext, url: string, signal?: AbortSignal): Promise<AudioBuffer> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return ctx.decodeAudioData(await response.arrayBuffer());
}
