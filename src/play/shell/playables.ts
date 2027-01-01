import type { Figures, PlayableContext, PlayableModule, Running } from "../contracts";
import { hasSave, openState } from "../state";

const modules: Record<string, () => Promise<unknown>> = {
  ...import.meta.glob("../playables/*/index.ts"),
  ...((import.meta.env.DEV || import.meta.env.MODE === "test") ? { "../playables/sample/index.ts": () => import("../engine/sample/playable") } : {}),
};

/** Mounts one playable. Returns null, and leaves the fallback showing, while it loads or if it fails. */
export async function mountPlayable(slot: HTMLElement, place: PlayableContext["place"], signal: AbortSignal, complete?: (figures: Figures) => void): Promise<Running | null> {
  const id = slot.dataset.playable ?? "";
  const load = modules[`../playables/${id}/index.ts`];
  if (!load) { console.error(`No playable named "${id}"`); return null; }
  const host = document.createElement("div");
  host.className = "playable-host";
  try {
    const loaded = await load();
    if (signal.aborted) return null;
    slot.append(host);
    const reduced = window.__play ? window.__play.motion() === "reduced" : matchMedia("(prefers-reduced-motion: reduce)").matches;
    let finished = false;
    const running = (loaded as { default: PlayableModule }).default.mount(host, {
      place,
      motion: reduced ? "reduced" : "full",
      signal,
      sound: { cue: (name) => window.__play?.sound.cue(name) },
      // A reader who never started a record gets none.
      emit: (event) => {
        if (signal.aborted || (complete && finished)) return;
        finished = true;
        if (window.__play || hasSave()) openState().record("page", { ...event, id });
        complete?.(event.figures);
      },
    });
    slot.querySelector("[data-playable-fallback]")?.toggleAttribute("hidden", true);
    return running;
  } catch (error) {
    host.remove();
    if (!signal.aborted) console.error("Could not mount " + id + ": " + String(error));
    return null;
  }
}

/** A job owns the form until its stop changes. A cancelled question never advances the job. */
export async function playStep(host: HTMLElement, id: string, signal: AbortSignal): Promise<Figures | null> {
  if (signal.aborted) return null;
  const slot = document.createElement("div");
  slot.dataset.playable = id;
  started.add(slot);
  host.replaceChildren(slot);
  let finish!: (result: Figures | null) => void;
  const answer = new Promise<Figures | null>((resolve) => { finish = resolve; });
  const cancel = () => finish(null);
  signal.addEventListener("abort", cancel, { once: true });
  const running = await mountPlayable(slot, "world", signal, finish);
  try {
    if (!running && !signal.aborted) throw new Error("Could not load the stop " + id);
    return signal.aborted ? null : await answer;
  } finally {
    signal.removeEventListener("abort", cancel);
    running?.destroy();
    slot.remove();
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
  const stop = () => {
    leaving?.abort();
    leaving = null;
    for (const item of running) item.destroy();
    running = [];
  };
  document.addEventListener("astro:before-swap", stop);
  // A direct navigation can interrupt an essay import without an Astro swap.
  // Keep mounted forms alive while their document is in the back/forward cache.
  addEventListener("pagehide", (event) => { if (!event.persisted) stop(); });
  document.addEventListener("visibilitychange", () => {
    for (const item of running) document.hidden ? item.pause() : item.resume();
  });
}
startPlayables();
