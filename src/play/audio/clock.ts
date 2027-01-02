// SPDX-License-Identifier: MIT
import { BAR } from "../clock";
export { BAR, BEAT, BARS, LOOP } from "../clock";

/** Number of the first bar line at or after a time. Bar 0 is the origin. */
export function nextBar(now: number, origin: number): number {
  return Math.max(0, Math.ceil((now - origin) / BAR - 1e-6));
}
export const barTime = (bar: number, origin: number): number => origin + bar * BAR;
