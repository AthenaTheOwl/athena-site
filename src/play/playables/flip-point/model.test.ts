import { expect, test } from "vitest";
import { change, dials, flipReply, pickReply, ranking, shipped, sites, standReply, switches, winner } from "./model";

test("the ranking matches the essay", () => {
  expect(ranking(shipped).map((r) => [r.site.id, Number(r.cost.toFixed(3))])).toEqual([["ercot-west", 9.474], ["pjm-west", 9.596], ["az-campus", 9.686]]);
});
test("the switching values match the essay", () => {
  expect(switches("grid").up!.at).toBeCloseTo(3.34, 2);
  expect(change("grid", switches("grid").up!.at)).toBeCloseTo(39, 0);
  expect(switches("capex").down).toMatchObject({ to: "pjm-west" });
  expect(switches("capex").down!.at).toBeCloseTo(0.756, 3);
  expect(switches("capex").up!.at).toBeCloseTo(2.06, 2);
  expect(switches("capex").up!.to).toBe("az-campus");
  expect(switches("water").up!.to).toBe("pjm-west");
  expect(change("water", switches("water").up!.at)).toBeCloseTo(85, 0);
  expect(change("water", switches("water").down!.at)).toBeCloseTo(-62, 0);
  expect(switches("silicon").up!.at).toBeCloseTo(11.9, 1);
});
test("every dial can reach its flip within its range", () => {
  for (const dial of dials) expect(switches(dial.id).up!.at).toBeLessThan(dial.max);
  expect(winner({ ...shipped, grid: 3.36 })).toBe("pjm-west");
});
test("replies depend on the choice", () => {
  expect(new Set(sites.map((site) => pickReply(site.id))).size).toBe(3);
  expect(flipReply("grid", 3.36)).toContain("40% heavier");
  expect(flipReply("silicon", 12)).toContain("9.2 times");
  expect(new Set((["defend", "no", "measure"] as const).map((x) => standReply("grid", 3.36, x))).size).toBe(3);
});
