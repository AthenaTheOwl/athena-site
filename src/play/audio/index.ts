import type { SoundPort } from "../contracts";
import { SoundEngine } from "./engine";
import { SilentSound } from "./silent";

export { type Caption, onCaption } from "./captions";
export { type Clip, clips, transcript } from "./voice";

/** The one place that chooses a sound engine. Runs on first use, never at import. */
export function createSound(): SoundPort {
  return typeof AudioContext === "undefined" ? new SilentSound() : new SoundEngine();
}
