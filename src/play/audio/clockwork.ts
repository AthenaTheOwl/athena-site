import { type Body, type Kit, puff, strike, thud } from "./synth";

// Short, inharmonic resonances. Leave air between teeth, even on the fastest wind.
const PAWL: Body = [[1, 0.75, 0.072], [2.38, 0.54, 0.042], [3.16, 0.26, 0.026]];
const FRAME: Body = [[1, 1, 0.38], [2.63, 0.66, 0.19], [5.15, 0.32, 0.11], [7.44, 0.14, 0.058]];

export function tick(kit: Kit, at: number, high: boolean, level: number, pan: number): void {
  puff(kit, { at, attack: 0.001, fade: 0.017, tune: high ? 2450 : 1380, q: 3.5, level: level * 3.4, pan });
  strike(kit, { at: at + (high ? 0.009 : 0.016), note: high ? 86 : 78, body: PAWL, level, pan });
}

export function clank(kit: Kit, at: number, level: number, pan: number): void {
  strike(kit, { at, note: 50, body: FRAME, level, pan });
  puff(kit, { at, attack: 0.002, fade: 0.05, tune: 720, slide: 310, q: 2, level: level * 2, pan });
}

/** The teeth accelerate under the hand, then the handle hits its stop. */
export function lever(kit: Kit, at: number): void {
  for (const [i, offset] of [0, 0.074, 0.128, 0.166].entries()) {
    tick(kit, at + offset, i % 2 === 0, 0.08 - i * 0.008, -0.24 + 0.12 * i);
  }
  clank(kit, at + 0.198, 0.15, 0.12);
  thud(kit, { at: at + 0.2, note: 40, level: 0.14, fade: 0.19 });
}
