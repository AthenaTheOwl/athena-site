import { createSound } from "../audio";
import type { Manifest, Motion, SoundPort, StatePort } from "../contracts";
import { openState } from "../state";

export interface Session { state: StatePort; sound: SoundPort; manifest(): Promise<Manifest>; motion(): Motion }
declare global { interface Window { __play?: Session } }

/** One session lasts until the browser loads a page in full. */
export function openSession(): Session {
  if (window.__play) return window.__play;
  const state = openState();
  const sound = createSound();
  const { prefs } = state.read();
  sound.setVolume(prefs.volume);
  for (const bus of ["music", "effects", "voice"] as const) {
    sound.setBusVolume(bus, prefs.buses[bus].volume);
    sound.setBusMuted(bus, prefs.buses[bus].muted);
  }
  let manifest: Promise<Manifest> | undefined;
  return (window.__play = {
    state,
    sound,
    manifest: () => (manifest ??= fetch("/play/manifest.json").then((response) => {
      if (!response.ok) throw new Error(`The manifest returned ${response.status}`);
      return response.json() as Promise<Manifest>;
    }).catch((error) => { manifest = undefined; throw error; })),
    motion: () => state.read().prefs.mode === "reduced" ? "reduced" : "full",
  });
}
