import { describe, expect, test } from "vitest";
import doors from "../../data/doors.json";
import type { PlayEvent } from "../contracts";
import { manifest } from "../manifest/build";
import { nextStar, owlOnSky, place, readSky, type Shape } from "./model";
import { plainName, plainText } from "./names";

const at = (n: number) => `2026-12-31T00:00:${String(n).padStart(2, "0")}.000Z`;
const opened = (door: string, n = 0): PlayEvent => ({ t: at(n), world: "page", k: "door.opened", door });
const stop = (door: string, n = 0): PlayEvent => ({ t: at(n), world: "deck", k: "job.step", job: "judge", step: 1, door });

test("an empty record lights nothing and still shows every door and link", () => {
  const sky = readSky(manifest, []);
  expect(sky.stars).toHaveLength(doors.length);
  expect(sky.lines).toHaveLength(25);
  expect(new Set(sky.lines.map((line) => `${line.a}-${line.b}`)).size).toBe(25);
  expect([sky.lit, sky.bright]).toEqual([0, 0]);
});

test("eleven doors are unlinked and no line touches them", () => {
  const sky = readSky(manifest, []);
  expect(sky.unlinked).toEqual(["02", "03", "04", "05", "06", "07", "08", "09", "23", "25", "26"]);
  for (const id of sky.unlinked) expect(sky.lines.some((line) => line.a === id || line.b === id)).toBe(false);
});

test("a line brightens only when both ends are lit", () => {
  expect(readSky(manifest, [opened("11")]).bright).toBe(0);
  const sky = readSky(manifest, [opened("11"), stop("12", 1), opened("11", 2)]);
  expect([sky.lit, sky.bright]).toEqual([2, 1]);
  expect(sky.lines.find((line) => line.bright)).toMatchObject({ a: "11", b: "12" });
});

test("calls and unknown doors light nothing", () => {
  const call: PlayEvent = { t: at(0), world: "deck", k: "call.made", subject: "judge", call: "a", outcome: "right", figures: {}, doors: ["25"] };
  expect(readSky(manifest, [call, opened("99")]).lit).toBe(0);
});

test("a walked leg is drawn once, whichever way it was walked", () => {
  const leg = (from: string, to: string): PlayEvent => ({ t: at(0), world: "road", k: "road.taken", from, to });
  expect(readSky(manifest, [leg("11", "12"), leg("12", "11"), leg("start", "11")]).road).toHaveLength(1);
});

describe.each<[Shape, number]>([["wide", 720], ["tall", 280]])("%s layout", (shape, screen) => {
  const sky = readSky(manifest, [], shape);
  test("every door has its own place inside the field", () => {
    for (const star of sky.stars) {
      expect(star.x).toBeGreaterThan(40); expect(star.x).toBeLessThan(sky.width - 40);
      expect(star.y).toBeGreaterThan(30); expect(star.y).toBeLessThan(sky.height - 40);
    }
  });
  test(`touch targets stay apart at ${screen} pixels`, () => {
    const scale = screen / sky.width;
    sky.stars.forEach((a, i) => sky.stars.slice(i + 1).forEach((b) => {
      expect(Math.max(Math.abs(a.x - b.x) * scale / 44, Math.abs(a.y - b.y) * scale / 52), `${a.door.id} and ${b.door.id}`).toBeGreaterThanOrEqual(0.75);
    }));
  });
  test("arrow keys can reach every star", () => {
    const reached = new Set(["02"]), queue = ["02"];
    while (queue.length) {
      const from = queue.pop()!;
      for (const way of ["left", "right", "up", "down"] as const) {
        const to = nextStar(sky.stars, from, way);
        if (!reached.has(to)) { reached.add(to); queue.push(to); }
      }
    }
    expect(reached.size).toBe(sky.stars.length);
  });
});

test("a door added later still gets a place", () => {
  const [x, y] = place("27", "wide");
  expect(x > 0 && x < 1600 && y > 0 && y < 660).toBe(true);
});

test("the owl points at a dark star for a reason taken from the record", () => {
  expect(owlOnSky(readSky(manifest, []))).toMatchObject({ door: "11" });
  const some = owlOnSky(readSky(manifest, [opened("14"), opened("15", 1)]));
  expect(some).toMatchObject({ door: "16" });
  expect(some.text).toContain("2 lines");
  expect(owlOnSky(readSky(manifest, doors.map((door, i) => opened(door.n, i)))).door).toBeUndefined();
});

test("door text reads as plain sentences", () => {
  for (const door of manifest.doors) {
    expect(plainText(door.hook)).not.toMatch(/[\u2013\u2014]/);
    expect(plainName(door.name)).not.toContain("-and-");
  }
  expect(plainText("one thing. two \u2014 three")).toBe("One thing. Two, three.");
});
