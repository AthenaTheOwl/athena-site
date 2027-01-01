import type { CueName, WorldId } from "../contracts";
import { lever } from "./clockwork";
import { BELL, type Body, BOX, GLASS, type Kit, puff, strike, THUMB, tone } from "./synth";

const BODY: Record<WorldId, Body> = { deck: GLASS, city: BOX, road: THUMB };
/** Short sounds made of notes from the same scale: [note, seconds after the start]. */
const NOTES: Partial<Record<CueName, readonly (readonly [number, number])[]>> = {
  open: [[74, 0], [81, 0.08]],
  close: [[81, 0], [74, 0.08]],
  choose: [[77, 0]],
  lit: [[74, 0], [77, 0.09], [81, 0.18], [86, 0.27]],
};

export function playCue(kit: Kit, name: CueName, world: WorldId, at: number): void {
  for (const [note, after] of NOTES[name] ?? []) strike(kit, { note, at: at + after, level: 0.09, body: BODY[world] });
  switch (name) {
    case "step": puff(kit, { at, attack: 0.003, fade: 0.05, level: 0.09, tune: world === "city" ? 900 : 420, q: 1.5 }); break;
    case "lever": lever(kit, at); break;
    case "turn": for (const i of [0, 1, 2]) puff(kit, { at: at + i * 0.045, attack: 0.001, fade: 0.02, level: 0.2, tune: 2600, q: 7 }); break;
    case "page": puff(kit, { at, attack: 0.09, fade: 0.16, level: 0.1, tune: 1500, slide: 4200, q: 0.8 }); break;
    case "call": for (const note of [62, 69, 74]) strike(kit, { note, at, level: 0.07, body: BELL }); break;
    case "owl":
      tone(kit, { note: 69, slide: 67, at, seconds: 0.14, level: 0.1, attack: 0.04, release: 0.08 });
      tone(kit, { note: 69, slide: 65, at: at + 0.3, seconds: 0.36, level: 0.1, attack: 0.05, release: 0.16 });
      break;
    case "error": for (const i of [0, 1]) tone(kit, { note: 53 - i * 3, at: at + i * 0.13, seconds: 0.09, level: 0.12, type: "triangle", release: 0.1 }); break;
  }
}
