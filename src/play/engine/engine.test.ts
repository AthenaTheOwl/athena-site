import { expect, test } from "vitest";
import { cameraFor, ease, fit, travelSeconds } from "./camera";
import { QualityMeter } from "./quality";

const second = (meter: QualityMeter, ms: number) => Array.from({ length: 60 }, () => meter.push(ms)).pop();

test("quality steps down in order, then reports failure once", () => {
  const meter = new QualityMeter(2);
  const seen = [meter.quality];
  for (let i = 0; i < 4; i += 1) { expect(second(meter, 45)).toBe("lower"); seen.push(meter.quality); }
  expect(seen.map((q) => `${q.scale} ${q.effects} ${q.fps}`)).toEqual(["2 true 60", "1.5 true 60", "1 true 60", "1 false 60", "1 false 30"]);
  expect(second(meter, 45)).toBe("failed");
  expect(second(meter, 45)).toBeNull();
});

test("normal frames, a 50 Hz screen and time away do not lower quality", () => {
  const meter = new QualityMeter(1);
  expect(second(meter, 16.7)).toBeNull();
  expect(second(meter, 20)).toBeNull();
  expect(second(meter, 5000)).toBeNull();
  expect(meter.quality.scale).toBe(1);
});

test.each([[1600, 900, 1600], [390, 460, 763], [300, 900, 640], [4000, 900, 2000]])("fits %i by %i", (w, h, width) => {
  const view = fit(w, h);
  expect(Math.round(view.width)).toBe(width);
  expect(view.width * view.scale).toBeLessThanOrEqual(w + 0.01);
  expect(900 * view.scale).toBeLessThanOrEqual(h + 0.01);
});

test("camera stays inside the scene and centres a scene narrower than the view", () => {
  expect([0, 1500, 3000].map((x) => cameraFor(x, 1000, 3000))).toEqual([0, 1000, 2000]);
  expect(cameraFor(100, 1000, 600)).toBe(-200);
});

test("easing covers the same ground at any frame rate", () => {
  let slow = 0, fast = 0;
  for (let i = 0; i < 30; i += 1) slow = ease(slow, 100, 1 / 30);
  for (let i = 0; i < 60; i += 1) fast = ease(fast, 100, 1 / 60);
  expect(slow).toBeCloseTo(fast, 6);
});

test("a 1,120-unit deck crossing takes 2.8 seconds even at two frames per second", () => {
  let distance = 0;
  const start = 200;
  for (let now = 500; now <= 3000; now += 500) {
    distance += 400 * travelSeconds(now, now - 500, start);
  }
  expect(distance).toBeCloseTo(1120);
  expect(travelSeconds(100, 50, start)).toBe(0);
  // Returning from a hidden tab starts a new frame interval.
  expect(travelSeconds(10_016, 10_000, start)).toBeCloseTo(0.016);
});
