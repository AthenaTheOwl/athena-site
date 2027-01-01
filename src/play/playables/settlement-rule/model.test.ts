import { expect, test } from "vitest";
import { entryReply, ruleReply, rules, settle, sweepReply } from "./model";

test("the four results match the essay at a ceiling of 800", () => {
  expect(settle("joint")).toEqual({ quantity: 500, buyer: 25000, supplier: 10000, joint: 35000 });
  expect(settle("turns")).toEqual({ quantity: 550, buyer: 22250, supplier: 10850, joint: 33100 });
  expect(settle("middle")).toEqual({ quantity: 662.5, buyer: 16062.5, supplier: 12762.5, joint: 28825 });
  expect(settle("price")).toEqual({ quantity: 412.5, buyer: 13625, supplier: 7725, joint: 21350 });
});

// Output of the Python rules at procurement-negotiation-lab 8a9e0fe, 80 rounds: ceiling, turns, price, middle.
const python: [number, number, number, number][] = [
  [900, 550, 462.5, 712.5], [1000, 550, 512.5, 762.5], [1100, 550, 562.5, 812.5], [1200, 550, 612.5, 862.5],
  [1300, 550, 662.5, 912.5], [1400, 550, 712.5, 962.5], [1500, 550, 762.5, 1012.5], [1600, 550, 812.5, 1062.5],
];
test.each(python)("a ceiling of %i books what the Python rules book", (ceiling, turns, price, middle) => {
  expect(settle("turns", ceiling).quantity).toBe(turns);
  expect(settle("price", ceiling).quantity).toBe(price);
  expect(settle("middle", ceiling).quantity).toBe(middle);
  expect(settle("joint", ceiling).quantity).toBe(500);
});
test("meeting in the middle turns against the buyer", () => {
  expect([1200, 1400, 1600].map((c) => settle("middle", c).buyer)).toEqual([5062.5, -437.5, -5937.5]);
});
test("each choice has its own reply", () => {
  expect(new Set(rules.map((r) => ruleReply[r.id])).size).toBe(4);
  expect(new Set(rules.map((r) => sweepReply(r.id))).size).toBe(4);
  expect(new Set((["blank", "same", "joint", "ask"] as const).map((e) => entryReply(e, "middle"))).size).toBe(4);
});
