import type { Intensity, SoundWorld, WorldId } from "../contracts";
import { BAR, barTime, LOOP, nextBar } from "./clock";
import { Fader } from "./fader";
import { FileLayer, type LayerSource, SynthLayer } from "./layers";
import { LAYERS, type LayerName, SCORES } from "./scores";
import { type Loop, StemLoader, type StemSource } from "./stems";
import { makeNoise, makeRoom } from "./synth";

const AHEAD = 1;
const DUCK = 10 ** (-9 / 20);
const PAGE = { level: 0.45, cutoff: 1400 };
const OPEN = { level: 1, cutoff: 18000 };

interface Playing { fader: Fader; source: LayerSource; on: boolean; endsAt: number }

/**
 * Decides which layers sound and when. Every method takes the time it happens,
 * so the same code plays live and renders offline for measurement.
 */
export class Mix {
  readonly noise: AudioBuffer;
  #ctx: BaseAudioContext;
  #in: GainNode;
  #room: ConvolverNode;
  #page: { level: Fader; cutoff: Fader };
  #duck: Fader;
  #loader: StemLoader;
  #playing = new Map<string, Playing>();
  /** Levels whose recorded loops are ready. */
  #loops = new Map<WorldId, Loop[]>();
  #origin = 0;
  #world: SoundWorld | null = null;
  #music: WorldId = "road";
  #level: Intensity = 0;
  /** When the lift began, "due" before it has, null when there is none. */
  #lift: number | "due" | null = null;

  constructor(ctx: BaseAudioContext, out: AudioNode, stems: StemSource, now = 0) {
    this.#ctx = ctx;
    this.#loader = new StemLoader(ctx, stems);
    this.noise = makeNoise(ctx);
    this.#in = ctx.createGain();
    this.#room = ctx.createConvolver();
    this.#room.buffer = makeRoom(ctx);
    const filter = ctx.createBiquadFilter(), page = ctx.createGain(), duck = ctx.createGain();
    this.#in.connect(filter);
    this.#room.connect(filter);
    filter.connect(page).connect(duck).connect(out);
    this.#page = { level: new Fader(page.gain, OPEN.level, now), cutoff: new Fader(filter.frequency, OPEN.cutoff, now) };
    this.#duck = new Fader(duck.gain, 1, now);
  }

  /** The level whose music is playing. Ordinary pages keep the last one. */
  get music(): WorldId { return this.#music; }
  /** The layers that are on, such as "deck/score/bed" or "deck/file/bed". */
  get layers(): string[] { return [...this.#playing].filter(([, p]) => p.on).map(([id]) => id); }

  setWorld(world: SoundWorld, now: number): void {
    if (world === this.#world) return;
    this.#world = world;
    if (world !== "page") {
      this.#music = world;
      for (const other of this.#loops.keys()) if (other !== world) this.#loops.delete(other);
      void this.#loader.load(world).then((loops) => {
        if (!loops || this.#music !== world || this.#loops.has(world)) return;
        this.#loops.set(world, loops);
        this.update(this.#ctx.currentTime, 2 * BAR);
      });
    }
    this.update(now, 2 * BAR);
  }
  setIntensity(level: Intensity, now: number): void {
    if (level === this.#level) return;
    this.#level = level;
    this.#lift = level === 4 ? "due" : null;
    this.update(now, BAR);
  }
  setDuck(on: boolean, now: number): void { this.#duck.to(on ? DUCK : 1, now, now, on ? 0.25 : 0.8); }

  /** Brings what is playing into line with what is wanted, from the next bar. */
  update(now: number, seconds: number): void {
    if (!this.#world) return;
    const first = this.#playing.size === 0;
    if (first) this.#origin = now + 0.05;
    const at = first ? this.#origin : barTime(nextBar(now + 0.03, this.#origin), this.#origin);
    if (first) seconds = BAR / 2;

    const page = this.#world === "page";
    if (this.#lift === "due" && !page) this.#lift = at;
    const on = new Set<LayerName>(LAYERS.slice(0, page ? 1 : Math.min(this.#level, 3) + 1));
    if (!page && typeof this.#lift === "number" && at < this.#lift + LOOP - 0.01) on.add("lift");

    // All recorded loops of a level start together and run silently until wanted. Scores run only while heard.
    const loops = this.#loops.get(this.#music), prefix = `${this.#music}/${loops ? "file" : "score"}/`;
    const heard = new Set([...on].map((layer) => prefix + layer));
    const kept = loops ? new Set(loops.map((loop) => prefix + loop.layer)) : heard;
    for (const id of kept) if (!this.#playing.has(id)) this.#add(id, now, at, loops);
    for (const [id, playing] of this.#playing) {
      if (playing.on !== heard.has(id)) {
        playing.on = !playing.on;
        playing.fader.to(playing.on ? 1 : 0, now, at, seconds);
      }
      if (kept.has(id)) playing.endsAt = Infinity;
      else if (playing.endsAt === Infinity) playing.endsAt = at + seconds;
    }

    const tone = page ? PAGE : OPEN;
    this.#page.level.to(tone.level, now, at, seconds);
    this.#page.cutoff.to(tone.cutoff, now, at, seconds);
    this.tick(now);
  }

  /** Call several times a second. Schedules the coming bars and lets go of layers that have faded. */
  tick(now: number): void {
    if (typeof this.#lift === "number" && now >= this.#lift + LOOP - BAR / 2) {
      this.#lift = null;
      this.#level = 3; // so that asking for 4 again plays the lift again
      this.update(now, BAR);
    }
    for (const [id, playing] of this.#playing) {
      if (now >= playing.endsAt) {
        playing.source.stop(now);
        this.#playing.delete(id);
      } else playing.source.fill(now + AHEAD);
    }
  }

  #add(id: string, now: number, at: number, loops?: Loop[]): void {
    const [world, , layer] = id.split("/") as [WorldId, string, LayerName];
    const score = SCORES[world][layer];
    const gain = this.#ctx.createGain();
    gain.connect(this.#in);
    let source: LayerSource;
    if (loops) source = new FileLayer(this.#ctx, gain, loops.filter((loop) => loop.layer === layer), this.#origin);
    else {
      const send = this.#ctx.createGain(), level = this.#ctx.createGain();
      send.gain.value = score.room;
      level.gain.value = score.level;
      level.connect(gain).connect(send).connect(this.#room);
      source = new SynthLayer({ ctx: this.#ctx, out: level, noise: this.noise }, score, this.#origin);
    }
    source.start(at);
    this.#playing.set(id, { source, on: false, endsAt: Infinity, fader: new Fader(gain.gain, 0, now) });
  }
}
