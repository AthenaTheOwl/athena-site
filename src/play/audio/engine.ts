import type { CueName, Intensity, SoundPort, SoundState, SoundWorld } from "../contracts";
import { playCue } from "./cues";
import { Fader } from "./fader";
import { Mix } from "./mix";
import { type Bus, clamp, initialBuses, Output } from "./output";
import { builtInStems, decode, type StemSource } from "./stems";
import { type Clip, clips as builtInClips, clipUrl, Dialogue, runCaptions } from "./voice";

const FADE = 0.15;
// Leave room for the last attack of each multi-note cue.
const REPEAT: Record<CueName, number> = {
  step: 0.15, open: 0.2, close: 0.2, choose: 0.15, call: 0.45,
  lit: 0.45, turn: 0.2, lever: 0.4, page: 0.25, owl: 0.85, error: 0.35,
};

export interface SoundOptions {
  stems?: StemSource;
  clips?: Clip[];
  clipUrl?: (id: string) => string | null;
  saveData?: boolean;
}
interface Live { ctx: AudioContext; mix: Mix; output: Output }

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
  #buses = initialBuses();
  #dialogue = new Dialogue((clip, signal) => this.#play(clip, signal));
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

  get beat(): number | null {
    if (!this.#live || this.state !== "running") return null;
    const { ctx, mix } = this.#live;
    // Prefer the sample reaching the speakers to the render head ahead of it.
    return mix.beatAt(ctx.getOutputTimestamp?.().contextTime ?? ctx.currentTime);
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
    if (world !== this.#world) this.#dialogue.clear();
    this.#world = world;
    if (this.#unlocked) this.#live!.mix.setWorld(world, this.#live!.ctx.currentTime);
  }
  activity(): void {
    if (this.#unlocked) this.#live!.mix.activity(this.#live!.ctx.currentTime);
  }
  setIntensity(level: Intensity): void {
    this.#level = level;
    if (this.#unlocked) this.#live!.mix.setIntensity(level, this.#live!.ctx.currentTime);
  }

  cue(name: CueName): void {
    if (this.state !== "running" || document.hidden || this.#silent("effects")) return;
    const { ctx, mix, output } = this.#live!, now = ctx.currentTime;
    if (now - (this.#lastCue.get(name) ?? -1) < REPEAT[name]) return;
    this.#lastCue.set(name, now);
    playCue({ ctx, out: output.effects, noise: mix.noise }, name, mix.music, now + 0.005);
  }

  /**
   * Plays a clip with its captions. Both stop for good when the signal aborts, the page changes, the visitor
   * mutes, or the tab is hidden. Settles either way. Asked for while muted or locked, it shows captions alone.
   */
  async say(clipId: string, signal?: AbortSignal, policy: "wait" | "cut" = "cut"): Promise<void> {
    const clip = this.#options.clips.find((c) => c.id === clipId);
    if (clip) await this.#dialogue.enqueue(clip, signal, policy);
  }

  async #play(clip: Clip, signal: AbortSignal): Promise<void> {
    const live = this.state === "running" && !this.#silent("voice") && !this.#options.saveData ? this.#live : null;
    const url = live && this.#options.clipUrl(clip.id);
    const buffer = live && url ? await decode(live.ctx, url, signal).catch(() => null) : null;
    if (signal.aborted) return;
    if (live && buffer) {
      const { ctx, mix, output } = live;
      // Wait for the previous 30 ms fade and the new music duck before the next attack.
      const node = ctx.createBufferSource(), gain = ctx.createGain(), from = ctx.currentTime + 0.1;
      const duration = Math.min(buffer.duration, clip.seconds);
      const fader = new Fader(gain.gain, 1, ctx.currentTime);
      node.buffer = buffer;
      node.connect(gain).connect(output.voice);
      mix.setDuck(true, ctx.currentTime);
      try {
        node.start(from, 0, duration);
        await runCaptions({ ...clip, seconds: duration }, () => ctx.currentTime - from, signal);
      } finally {
        if (signal.aborted) {
          fader.to(0, ctx.currentTime, ctx.currentTime, 0.03);
          node.stop(ctx.currentTime + 0.03);
        }
        mix.setDuck(false, ctx.currentTime);
      }
    } else {
      const from = performance.now();
      await runCaptions(clip, () => (performance.now() - from) / 1000, signal);
    }
  }

  #silent(bus: Bus): boolean {
    return this.#volume === 0 || this.#buses[bus].muted || this.#buses[bus].volume === 0;
  }
  setBusVolume(bus: Bus, value: number): void {
    if (!Number.isFinite(value)) return;
    this.#adjust(bus, clamp(value), this.#buses[bus].muted);
  }
  setBusMuted(bus: Bus, muted: boolean): void {
    this.#adjust(bus, this.#buses[bus].volume, muted);
  }
  #adjust(bus: Bus, volume: number, muted: boolean): void {
    const prev = this.#buses[bus];
    if (prev.volume === volume && prev.muted === muted) return;
    this.#buses[bus] = { volume, muted };
    if (bus === "voice" && ((muted && !prev.muted) || (!volume && prev.volume))) this.#dialogue.clear();
    const live = this.#live;
    if (live) live.output.adjust(bus, this.#buses[bus], live.ctx.currentTime);
  }

  setMuted(muted: boolean): void {
    if (muted && !this.#muted) this.#dialogue.clear();
    this.#muted = muted;
    this.#settle();
    this.#changed();
  }
  setVolume(volume: number): void {
    if (!Number.isFinite(volume)) return;
    if (volume <= 0 && this.#volume > 0) this.#dialogue.clear();
    this.#volume = clamp(volume);
    const live = this.#live;
    if (live) live.output.volume.to(this.#volume ** 2, live.ctx.currentTime, live.ctx.currentTime, 0.05);
  }
  onState(listener: (state: SoundState) => void): () => void {
    this.#listeners.add(listener);
    return () => { this.#listeners.delete(listener); };
  }

  #build(): Live {
    const ctx = new AudioContext(), now = ctx.currentTime;
    // A mute or a hidden tab can intervene while the device is starting.
    // Only #settle may open the gate, after the context actually starts.
    const output = new Output(ctx, this.#buses, this.#volume, false);
    ctx.addEventListener("statechange", () => this.#changed());
    document.addEventListener("visibilitychange", () => this.#settle());
    return { ctx, output, mix: new Mix(ctx, output.music, this.#options.stems, now) };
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
    const { ctx, output } = live, now = ctx.currentTime;
    const heard = !document.hidden && !this.#muted;
    output.gate.to(heard ? 1 : 0, now, now, FADE);
    clearTimeout(this.#sleep);
    if (heard) void ctx.resume().catch(() => {});
    else this.#sleep = setTimeout(() => void ctx.suspend().catch(() => {}), FADE * 1000 + 50);
  }
}
