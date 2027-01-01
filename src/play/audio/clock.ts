// One musical clock for every level: D minor, 72 beats a minute, four beats to a bar.
// Eight bars are exactly 1,280,000 samples at 48 kHz and 1,176,000 at 44.1 kHz.
export const BEAT = 60 / 72;
export const BAR = 4 * BEAT;
export const BARS = 8;
export const LOOP = BARS * BAR;

/** Number of the first bar line at or after a time. Bar 0 is the origin. */
export function nextBar(now: number, origin: number): number {
  return Math.max(0, Math.ceil((now - origin) / BAR - 1e-6));
}
export const barTime = (bar: number, origin: number): number => origin + bar * BAR;
