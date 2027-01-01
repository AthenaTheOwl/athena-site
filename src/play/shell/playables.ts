import type { PlayableContext, PlayableModule, Running } from "../contracts";
import { hasSave, openState } from "../state";

const modules: Record<string, () => Promise<unknown>> = {
  ...import.meta.glob("../playables/*/index.ts"),
  "../playables/sample/index.ts": () => import("../engine/sample/playable"),
};
const LIMIT_MS = 4000;

/** Mounts one playable. Returns null, and leaves the fallback showing, when it fails or is slow. */
export async function mountPlayable(slot: HTMLElement, place: PlayableContext["place"], signal: AbortSignal): Promise<Running | null> {
  const id = slot.dataset.playable ?? "";
  const load = modules[`../playables/${id}/index.ts`];
  if (!load) { console.error(`No playable named "${id}"`); return null; }
  const host = document.createElement("div");
  host.className = "playable-host";
  let timer = 0;
  try {
    const loaded = await Promise.race([
      load(),
      new Promise<never>((_, fail) => { timer = window.setTimeout(() => fail(new Error(`Playable "${id}" took too long`)), LIMIT_MS); }),
    ]);
    if (signal.aborted) return null;
    slot.append(host);
    const reduced = window.__play ? window.__play.motion() === "reduced" : matchMedia("(prefers-reduced-motion: reduce)").matches;
    const running = (loaded as { default: PlayableModule }).default.mount(host, {
      place,
      motion: reduced ? "reduced" : "full",
      signal,
      sound: { cue: (name) => window.__play?.sound.cue(name) },
      // A reader who never started a record gets none.
      emit: (event) => { if (window.__play || hasSave()) openState().record("page", { ...event, id }); },
    });
    slot.querySelector("[data-playable-fallback]")?.toggleAttribute("hidden", true);
    return running;
  } catch (error) {
    host.remove();
    if (!signal.aborted) console.error(error);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// One page of playables at a time. This file runs once however many pages use it.
let leaving: AbortController | null = null;
let running: Running[] = [];
const started = new WeakSet<Element>();

function startAll(): void {
  leaving ??= new AbortController();
  const { signal } = leaving;
  const place = location.pathname.startsWith("/doors/") ? "door" : "essay";
  for (const slot of document.querySelectorAll<HTMLElement>("[data-playable]")) {
    if (started.has(slot)) continue;
    started.add(slot);
    void mountPlayable(slot, place, signal).then((made) => {
      if (!made) return;
      if (signal.aborted) made.destroy(); else running.push(made);
    });
  }
}

export function startPlayables(): void {
  startAll();
  document.addEventListener("astro:page-load", startAll);
  document.addEventListener("astro:before-swap", () => {
    leaving?.abort();
    leaving = null;
    for (const item of running) item.destroy();
    running = [];
  });
  document.addEventListener("visibilitychange", () => {
    for (const item of running) document.hidden ? item.pause() : item.resume();
  });
}
startPlayables();
