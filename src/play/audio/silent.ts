import type { SoundPort, SoundState } from "../contracts";

/** Meets the sound contract and plays nothing. Creates no audio context. */
export class SilentSound implements SoundPort {
  readonly beat = null;
  #unlocked = false;
  #muted = false;
  #listeners = new Set<(state: SoundState) => void>();

  get state(): SoundState {
    if (!this.#unlocked) return "locked";
    return this.#muted ? "muted" : "running";
  }
  async unlock(): Promise<void> { this.#change(() => { this.#unlocked = true; }); }
  setMuted(muted: boolean): void { this.#change(() => { this.#muted = muted; }); }
  setWorld(): void {}
  setIntensity(): void {}
  activity(): void {}
  setBusVolume(): void {}
  setBusMuted(): void {}
  cue(): void {}
  async say(): Promise<void> {}
  setVolume(): void {}
  onState(listener: (state: SoundState) => void): () => void {
    this.#listeners.add(listener);
    return () => { this.#listeners.delete(listener); };
  }
  #change(apply: () => void): void {
    const before = this.state;
    apply();
    if (this.state !== before) for (const listener of this.#listeners) listener(this.state);
  }
}
