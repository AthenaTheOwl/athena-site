import { showCaption } from "./captions";
import list from "./voice/clips.json";

// Spoken clips. Each one is listed in voice/clips.json with its captions, and its sound is
// voice/<id>.m4a: one channel at about 64 kbps, fetched only when asked for.
// Captions run with or without the sound, so a muted visitor misses nothing.

export interface Line { at: number; text: string }
export interface Clip { id: string; seconds: number; lines: Line[]; source: string; licence: string }

export const clips: Clip[] = list;
const files = import.meta.glob<string>("./voice/*.m4a", { query: "?url", import: "default", eager: true });
export const clipUrl = (id: string): string | null => files[`./voice/${id}.m4a`] ?? null;

/** The whole clip as text, to put on the page before it plays. */
export const transcript = (clip: Clip): string => clip.lines.map((line) => line.text).join(" ");

interface Turn {
  clip: Clip;
  controller: AbortController;
  finish(): void;
  reject(error: unknown): void;
}

/** Owns the only narration slot, including decode time and caption-only playback. */
export class Dialogue {
  #active?: Turn;
  #waiting: Turn[] = [];
  #session?: AbortController;

  constructor(private play: (clip: Clip, signal: AbortSignal) => Promise<void>) {}

  /** A cut replaces the entire backlog. An individual abort removes just that request. */
  enqueue(clip: Clip, signal?: AbortSignal, policy: "wait" | "cut" = "cut"): Promise<void> {
    if (signal?.aborted || document.hidden) return Promise.resolve();
    if (policy === "cut") this.clear();
    if (!this.#session) {
      this.#session = new AbortController();
      const options = { signal: this.#session.signal };
      document.addEventListener("visibilitychange", () => { if (document.hidden) this.clear(); }, options);
      document.addEventListener("astro:before-swap", () => this.clear(), options);
      window.addEventListener("pagehide", () => this.clear(), options);
    }
    return new Promise<void>((resolve, reject) => {
      const turn: Turn = {
        clip, controller: new AbortController(), reject,
        finish: () => { signal?.removeEventListener("abort", cancel); resolve(); },
      };
      const cancel = () => {
        if (turn === this.#active) turn.controller.abort();
        else {
          this.#waiting = this.#waiting.filter((t) => t !== turn);
          turn.finish();
        }
      };
      signal?.addEventListener("abort", cancel);
      this.#waiting.push(turn);
      void this.#pump();
    });
  }

  clear(): void {
    for (const turn of this.#waiting.splice(0)) turn.finish();
    this.#active?.controller.abort();
  }

  async #pump(): Promise<void> {
    if (this.#active) return;
    while (this.#waiting.length) {
      const turn = this.#active = this.#waiting.shift()!;
      try { await this.play(turn.clip, turn.controller.signal); }
      catch (error) { turn.reject(error); }
      finally {
        this.#active = undefined;
        turn.finish();
      }
    }
    this.#session?.abort();
    this.#session = undefined;
  }
}

/** Shows each line when `position` reaches it. Ends with the clip, or at once when the signal aborts. */
export function runCaptions(clip: Clip, position: () => number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.resolve();
  return new Promise((done) => {
    let shown = -1;
    const look = () => {
      const now = position();
      if (now >= clip.seconds) { finish(); return; }
      const due = clip.lines.findLastIndex((line) => line.at <= now);
      if (due > shown) { shown = due; showCaption({ clip: clip.id, text: clip.lines[due].text }); }
    };
    const finish = () => {
      clearInterval(timer);
      signal.removeEventListener("abort", finish);
      if (shown >= 0) showCaption(null);
      done();
    };
    const timer = setInterval(look, 30);
    signal.addEventListener("abort", finish);
    look();
  });
}
