// SPDX-License-Identifier: MIT
import { expect, test } from "vitest";
import { BEAT } from "../../audio/clock";
import { cityBeat, gaitFor, ticking, travel, turning } from "./motion";

test("the music position wins over any scene time, including at the first beat and after a loop", () => {
  expect(cityBeat({ beat: 0 }, 17, false)).toBe(0);
  expect(cityBeat({ beat: 35.25 }, 0, false)).toBe(35.25);
  expect(cityBeat({ beat: 35.25 }, 99, false)).toBe(35.25);
});

test("quiet play uses scene time and reduced motion always holds the mechanism still", () => {
  expect(cityBeat({ beat: null }, BEAT * 2.5, false)).toBeCloseTo(2.5);
  expect(cityBeat({ beat: null }, 10, true)).toBe(0);
  expect(cityBeat({ beat: 9 }, 10, true)).toBe(0);
});

test("the escapement advances on each downstroke and holds until the next", () => {
  expect(ticking(7)).toBe(7);
  expect(ticking(7 + 1 / 12)).toBeCloseTo(7.5);
  expect(ticking(7.2)).toBe(8);
  expect(ticking(7.999)).toBe(8);
  expect(ticking(8)).toBe(8);
  expect(turning(4, 16, 4)).toBeCloseTo(2 * Math.PI);
});

test("only a successful or partial call allows a district to keep advancing", () => {
  for (const outcome of ["right", "partly"] as const) {
    const gait = gaitFor(outcome);
    expect(travel(2.5, gait)).toBe(2.5);
    expect(turning(travel(8, gait), 16, 2)).toBeCloseTo(2 * Math.PI);
  }
  const wrong = gaitFor("wrong");
  expect(travel(5.75, wrong)).toBeGreaterThan(travel(5.5, wrong));
  expect(travel(5.95, wrong)).toBeLessThan(travel(5.75, wrong));
  expect(travel(6, wrong)).toBe(0);
  expect(travel(5.75, gaitFor(null))).toBe(0);
});
