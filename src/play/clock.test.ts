// SPDX-License-Identifier: MIT
import { afterEach, expect, test, vi } from "vitest";
import { BAR, BEAT, LOOP, createClock, sceneClock } from "./clock";

afterEach(() => vi.unstubAllGlobals());

test("silent playhead follows the score, then continues from the last audible sample", () => {
  let now = 1, sample = 0;
  const clock = createClock(() => now);
  now += BEAT;
  expect(clock.seconds()).toBe(BEAT);
  clock.follow(() => sample);
  expect(clock.seconds()).toBe(0);
  sample = BAR;
  expect(clock.seconds()).toBe(BAR);
  clock.follow(null);
  now += LOOP;
  expect(clock.seconds()).toBe(BAR + LOOP);
  clock.pause();
  now += 90;
  clock.pause();
  expect(clock.seconds()).toBe(BAR + LOOP);
  clock.seek(2 * BAR);
  clock.resume();
  now += BEAT;
  clock.resume();
  expect(clock.seconds()).toBe(2 * BAR + BEAT);
});

test("a workbench shares the stage epoch even when the music cuts out", () => {
  const sound = { beat: 7.25 as number | null };
  const stage = sceneClock(sound);
  expect(sceneClock(sound)).toBe(stage);
  expect(stage.seconds()).toBe(7.25 * BEAT);
  sound.beat = null;
  expect(stage.seconds()).toBeGreaterThanOrEqual(7.25 * BEAT);
});

test("each mark carries the actual playhead even in silence", () => {
  const events = new EventTarget();
  vi.stubGlobal("window", events);
  const marks: unknown[] = [];
  events.addEventListener("shift:mark", (event) => marks.push((event as CustomEvent).detail));
  const clock = createClock(() => 0);
  for (const name of ["call", "reveal", "receipt"] as const) {
    clock.seek(marks.length * BAR);
    clock.mark(name);
  }
  expect(marks).toEqual([
    { name: "call", beat: 0, seconds: 0 },
    { name: "reveal", beat: 4, seconds: 2.5 },
    { name: "receipt", beat: 8, seconds: 5 },
  ]);
});
