import type { CueName, Intensity, SoundPort, SoundState, SoundWorld } from "../contracts";
import { playCue } from "./cues";
import { Fader } from "./fader";
import { Mix } from "./mix";
import { builtInStems, decode, type StemSource } from "./stems";
import { type Clip, clips as builtInClips, clipUrl, runCaptions } from "./voice";

const FADE = 0.15;
const REPEAT: Partial<Record<CueName, number>> = { step: 0.12 };

export interface SoundOptions {
  stems?: StemSource;
  clips?: Clip[];
  clipUrl?: (id: string) => string | null;
  saveData?: boolean;
}
interface Live { ctx: AudioContext; mix: Mix; volume: Fader; gate: Fader; cues: GainNode; voice: GainNode }

function savingData(): boolean {
  return (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
}

/** Plays the site's sound. Makes no audio context until `unlock` is called from a click or key press. */
export class SoundEngine implements SoundPort {
  #live: Live | null = null;
  #unlocked = false;
  #muted = false;
  #volume = 0.8;
  #world: SoundWorld | null = null;
  #level: Intensity = 0;
  #told: SoundState = "locked";
  #listeners = new Set<(state: SoundState) => void>();
  #sleep: ReturnType<typeof setTimeout> | undefined;
  #speaking: AbortController | null = null;
  #lastCue = new Map<CueName, number>();
  #options: Required<SoundOptions>;

  constructor(options: SoundOptions = {}) {
    const saveData = options.saveData ?? savingData();
    this.#options = {
      saveData,
      stems: saveData ? () => [] : options.stems ?? builtInStems,
      clips: options.clips ?? builtInClips,
      clipUrl: options.clipUrl ?? clipUrl,
    };
  }

  get state(): SoundState {
    if (!this.#unlocked) return "locked";
    if (this.#muted) return "muted";
    return this.#live?.ctx.state === "running" ? "running" : "suspended";
  }

  /** Settles within a second even when the browser refuses. Read `state` to see which it was. */
  async unlock(): Promise<void> {
    let live: Live;
    try { live = this.#live ??= this.#build(); } catch { return; }
    // Muted sound that is already unlocked stays asleep until it is unmuted.
    if (this.#unlocked && this.#muted) return;
    const ready = live.ctx.resume().then(() => this.#changed(), () => {});
    await Promise.race([ready, new Promise((later) => setTimeout(later, 1000))]);
  }

  setWorld(world: SoundWorld): void {
    this.#world = world;
    if (this.#unlocked) this.#live!.mix.setWorld(world, this.#live!.ctx.currentTime);
  }
  setIntensity(level: Intensity): void {
    this.#level = level;
    if (this.#unlocked) this.#live!.mix.setIntensity(level, this.#live!.ctx.currentTime);
  }

  cue(name: CueName): void {
    if (this.state !== "running") return;
    const { ctx, mix, cues } = this.#live!, now = ctx.currentTime;
    if (now - (this.#lastCue.get(name) ?? -1) < (REPEAT[name] ?? 0.05)) return;
    this.#lastCue.set(name, now);
    playCue({ ctx, out: cues, noise: mix.noise }, name, mix.music, now + 0.005);
  }

  /**
   * Plays a clip with its captions. Both stop for good when the signal aborts, the page changes, the visitor
   * mutes, or the tab is hidden. Settles either way. Asked for while muted or locked, it shows captions alone.
   */
  async say(clipId: string, signal?: AbortSignal): Promise<void> {
    const clip = this.#options.clips.find((c) => c.id === clipId);
    if (!clip || signal?.aborted || document.hidden) return;
    this.#speaking?.abort();
    const turn = (this.#speaking = new AbortController()), stop = () => turn.abort(), until = { signal: turn.signal };
    signal?.addEventListener("abort", stop, until);
    document.addEventListener("visibilitychange", stop, until);
    document.addEventListener("astro:before-swap", stop, until);

    const live = this.#unlocked && !this.#muted && !this.#options.saveData ? this.#live : null;
    const url = live && this.#options.clipUrl(clipId);
    const buffer = live && url ? await decode(live.ctx, url, turn.signal).catch(() => null) : null;
    if (!turn.signal.aborted) {
      if (live && buffer) await this.#speak(live, clip, buffer, turn.signal);
      else {
        const from = performance.now();
        await runCaptions(clip, () => (performance.now() - from) / 1000, turn.signal);
      }
    }
    stop(); // lets go of the listeners
    if (this.#speaking !== turn) return; // a newer clip has taken over, and the lowered music with it
    this.#speaking = null;
    this.#live?.mix.setDuck(false, this.#live.ctx.currentTime);
  }

  async #speak({ ctx, mix, voice }: Live, clip: Clip, buffer: AudioBuffer, signal: AbortSignal): Promise<void> {
    const node = ctx.createBufferSource(), gain = ctx.createGain(), from = ctx.currentTime + 0.1;
    const fader = new Fader(gain.gain, 1, ctx.currentTime);
    node.buffer = buffer;
    node.connect(gain).connect(voice);
    mix.setDuck(true, ctx.currentTime);
    node.start(from);
    await runCaptions(clip, () => ctx.currentTime - from, signal);
    fader.to(0, ctx.currentTime, ctx.currentTime, 0.05);
    node.stop(ctx.currentTime + 0.06);
  }

  setMuted(muted: boolean): void {
    if (muted && !this.#muted) this.#speaking?.abort();
    this.#muted = muted;
    this.#settle();
    this.#changed();
  }
  setVolume(volume: number): void {
    if (!Number.isFinite(volume)) return;
    this.#volume = Math.min(1, Math.max(0, volume));
    const live = this.#live;
    if (live) live.volume.to(this.#volume ** 2, live.ctx.currentTime, live.ctx.currentTime, 0.05);
  }
  onState(listener: (state: SoundState) => void): () => void {
    this.#listeners.add(listener);
    return () => { this.#listeners.delete(listener); };
  }

  #build(): Live {
    const ctx = new AudioContext(), now = ctx.currentTime;
    const volume = ctx.createGain(), gate = ctx.createGain(), cues = ctx.createGain(), voice = ctx.createGain();
    volume.connect(gate).connect(ctx.destination);
    cues.connect(volume);
    voice.connect(volume);
    ctx.addEventListener("statechange", () => this.#changed());
    document.addEventListener("visibilitychange", () => this.#settle());
    return {
      ctx, cues, voice,
      mix: new Mix(ctx, volume, this.#options.stems, now),
      volume: new Fader(volume.gain, this.#volume ** 2, now),
      gate: new Fader(gate.gain, 1, now),
    };
  }

  /** Runs after anything that may have changed the state, and tells listeners once. */
  #changed(): void {
    const live = this.#live;
    if (live && !this.#unlocked && live.ctx.state === "running") {
      this.#unlocked = true;
      const now = live.ctx.currentTime;
      live.mix.setIntensity(this.#level, now);
      if (this.#world) live.mix.setWorld(this.#world, now);
      setInterval(() => { if (live.ctx.state === "running") live.mix.tick(live.ctx.currentTime); }, 200);
      this.#settle();
    }
    if (this.state === this.#told) return;
    this.#told = this.state;
    for (const listener of [...this.#listeners]) listener(this.#told);
  }

  /** Fades in or out, and puts the audio hardware to sleep while nothing should be heard. */
  #settle(): void {
    const live = this.#live;
    if (!live || !this.#unlocked) return;
    const { ctx, gate } = live, now = ctx.currentTime;
    const heard = !document.hidden && !this.#muted;
    gate.to(heard ? 1 : 0, now, now, FADE);
    clearTimeout(this.#sleep);
    if (heard) void ctx.resume().catch(() => {});
    else this.#sleep = setTimeout(() => void ctx.suspend().catch(() => {}), FADE * 1000 + 50);
  }
}
