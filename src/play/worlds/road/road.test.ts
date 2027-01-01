import { describe, expect, test } from "vitest";
import { manifest } from "../../manifest/build";
import { hasMark } from "./marks";
import { REGIONS, regionOf } from "./regions";
import { buildRoutes, nearestDark, reach } from "./routes";

const routes = buildRoutes(manifest);
const ids = manifest.doors.map((door) => door.id);

test("every door has a drawing, a place name and land to stand on", () => {
  for (const id of ids) {
    expect(hasMark(id), id).toBe(true);
    expect(manifest.scenes.filter((scene) => scene.door === id && scene.id === `road-${id}`), id).toHaveLength(1);
    expect(REGIONS).toContain(regionOf(id));
  }
});

describe("roads", () => {
  test("recorded roads are exactly the 25 recorded pairs", () => {
    const recorded = ids.flatMap((a) => routes.get(a)!.filter((route) => route.recorded && a < route.to).map((route) => `${a}-${route.to}`));
    expect(recorded.sort()).toEqual(manifest.links.map((pair) => pair.join("-")).sort());
  });
  test("every door can be walked to, and has a choice of two to nine ways on", () => {
    expect(reach(routes, "11").size).toBe(25);
    for (const id of ids) {
      expect(routes.get(id)!.length, id).toBeGreaterThanOrEqual(2);
      expect(routes.get(id)!.length, id).toBeLessThanOrEqual(9);
    }
  });
  test("roads run both ways", () => {
    for (const id of ids) for (const { to, recorded } of routes.get(id)!) expect(routes.get(to)).toContainEqual({ to: id, recorded });
  });
});

test("following the owl opens every door", () => {
  let here = "11", walked = 0;
  const lit = new Set([here]);
  for (let next = nearestDark(routes, here, lit); next; next = nearestDark(routes, here, lit)) {
    expect(routes.get(here)!.some((route) => route.to === next!.first)).toBe(true);
    here = next.first; lit.add(here); walked += 1;
    expect(walked).toBeLessThan(100);
  }
  expect(lit.size).toBe(25);
});
