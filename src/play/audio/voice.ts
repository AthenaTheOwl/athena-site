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

/** Shows each line when `position` reaches it. Ends with the clip, or at once when the signal aborts. */
export function runCaptions(clip: Clip, position: () => number, signal: AbortSignal): Promise<void> {
  return new Promise((done) => {
    let shown = -1;
    const look = () => {
      const now = position();
      const due = clip.lines.findLastIndex((line) => line.at <= now);
      if (due > shown) { shown = due; showCaption({ clip: clip.id, text: clip.lines[due].text }); }
      if (now >= clip.seconds) finish();
    };
    const finish = () => {
      clearInterval(timer);
      signal.removeEventListener("abort", finish);
      showCaption(null);
      done();
    };
    const timer = setInterval(look, 80);
    signal.addEventListener("abort", finish);
    look();
  });
}
