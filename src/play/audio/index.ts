import type { SoundPort } from "../contracts";
import { SilentSound } from "./silent";

/** The one place that chooses a sound engine. Runs on first use, never at import. */
export function createSound(): SoundPort {
  return new SilentSound();
}
