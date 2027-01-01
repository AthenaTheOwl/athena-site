import { expect, test } from "vitest";
import { bill, billReply, expectedLoad, gap, news, outcomes, planReply, sortedRight, type Column, type Cover } from "./model";

test("the sheet matches the essay", () => {
  expect(outcomes.reduce((sum, o) => sum + o.share, 0)).toBe(100);
  expect(expectedLoad).toBe(80);
  expect(outcomes.some((o) => o.load === expectedLoad)).toBe(false);
});

test("a plan leaves load short or megawatts idle, never both", () => {
  expect(outcomes.map((o) => gap(80, o))).toEqual([{ short: 20, idle: 0 }, { short: 20, idle: 0 }, { short: 0, idle: 80 }]);
  expect(outcomes.map((o) => gap(200, o).idle)).toEqual([100, 100, 200]);
});

test("each kind of plan gets its own reply", () => {
  expect(new Set([0, 50, 80, 100, 150, 200].map(planReply)).size).toBe(6);
  expect(planReply(60)).toContain("40 MW short");
  expect(planReply(150)).toContain("at least 50 MW");
});

test("the security splits the bill and leaves the plan alone", () => {
  expect(bill(100, "none")).toEqual({ buyer: 0, households: 100 });
  expect(bill(100, "half")).toEqual({ buyer: 50, households: 50 });
  expect(bill(100, "all")).toEqual({ buyer: 100, households: 0 });
  expect(new Set((["none", "half", "all"] as Cover[]).map((c) => billReply(100, c))).size).toBe(3);
  expect(billReply(0, "all")).toContain("nothing idle");
});

test("each piece of news has one right column and three replies", () => {
  for (const item of news) expect(new Set(Object.values(item.replies)).size).toBe(3);
  expect(sortedRight({ transformer: "physical", guarantee: "financial" })).toBe(2);
  expect(sortedRight({ transformer: "both" as Column, guarantee: "financial" })).toBe(1);
});
