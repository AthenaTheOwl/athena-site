// SPDX-License-Identifier: MIT
import { BEAT } from "../../audio/clock";
import type { SoundPort } from "../../contracts";
import { smooth } from "./brass";
import type { Outcome } from "./model";

/** Use the scene's elapsed seconds only when there is no running audio clock. */
export function cityBeat(sound: Pick<SoundPort, "beat">, elapsed: number, reduced: boolean): number {
  return reduced ? 0 : sound.beat ?? elapsed / BEAT;
}

export type Gait = "smooth" | "slips" | "stopped";
export function gaitFor(outcome: Outcome | null): Gait {
  return outcome === null ? "stopped" : outcome === "wrong" ? "slips" : "smooth";
}

/** Shaft travel in beats. A slipping tooth catches for three quarters of the beat, then falls back. */
export function travel(beat: number, gait: Gait): number {
  if (gait === "stopped") return 0;
  if (gait === "smooth") return beat;
  const phase = beat % 1;
  return 0.75 * smooth(phase < 0.75 ? phase / 0.75 : (1 - phase) / 0.25);
}

/** A gear advances an exact number of teeth per beat. */
export const turning = (beats: number, teeth: number, step = 1) => beats * step * 2 * Math.PI / teeth;

/** The escapement releases the long hand on each beat, then holds it in place. */
export const ticking = (beat: number) => Math.floor(beat) + smooth((beat % 1) * 6);
