import type { PanelModule, Running, WorldModule } from "../contracts";
import type { Session } from "./session";

type Loader = () => Promise<unknown>;
const worlds: Record<string, Loader> = {
  deck: () => import("../worlds/deck"),
  ...((import.meta.env.DEV || import.meta.env.MODE === "test" || import.meta.env.MODE === "preview") ? {
    city: () => import("../worlds/city"),
    road: () => import("../worlds/road"),
  } : {}),
  ...((import.meta.env.DEV || import.meta.env.MODE === "test") ? { sample: () => import("../engine/sample") } : {}),
};
const panels: Record<string, Loader> = import.meta.glob(["../sky/index.ts", "../book/index.ts"]);

/** Starts every world and panel on the page. Returns a function that stops them all. */
export function mountPage(session: Session): () => void {
  const leaving = new AbortController();
  const running: Running[] = [];

  const start = async (host: HTMLElement, loader: Loader | undefined) => {
    if (!loader) throw new Error("Nothing to load for this place");
    const [loaded, manifest] = await Promise.all([loader(), session.manifest()]);
    if (leaving.signal.aborted) return;
    const module = (loaded as { default: WorldModule | PanelModule }).default;
    const made = module.mount(host, {
      manifest, state: session.state, sound: session.sound, motion: session.motion(), mode: session.state.read().prefs.mode, signal: leaving.signal,
      job: new URLSearchParams(location.search).get("job") ?? undefined,
    });
    running.push(made);
    if (host.dataset.playWorld && session.state.read().prefs.mode === "full" && session.sound.state === "running") {
      void session.sound.say(host.dataset.playWorld + "-arrival", leaving.signal, "cut");
    }
    host.dataset.ready = "true";
  };
  const begin = (host: HTMLElement, loader: Loader | undefined) => {
    start(host, loader).catch((error) => {
      if (leaving.signal.aborted) return;
      console.error(error);
      host.textContent = "This did not load. Everything below still works.";
    });
  };
  for (const host of document.querySelectorAll<HTMLElement>("[data-play-world]")) begin(host, worlds[host.dataset.playWorld!]);
  for (const host of document.querySelectorAll<HTMLElement>("[data-play-panel]")) begin(host, panels[`../${host.dataset.playPanel}/index.ts`]);

  document.addEventListener("visibilitychange", () => {
    for (const item of running) document.hidden ? item.pause() : item.resume();
  }, { signal: leaving.signal });

  return () => {
    leaving.abort();
    for (const host of document.querySelectorAll("[data-play-world], [data-play-panel]")) host.removeAttribute("data-ready");
    for (const item of running.splice(0)) item.destroy();
  };
}
