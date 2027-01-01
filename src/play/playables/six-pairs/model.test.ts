import { expect, test } from "vitest";
import { again, firstCount, gaugeReply, meant, pairs, reversals, rounds, trustReply, type Side } from "./model";

test("six pairs, three of them shown again with the sides swapped", () => {
  expect(pairs).toHaveLength(6);
  expect(rounds).toHaveLength(9);
  expect(rounds.slice(6).map((r) => r.pair.id)).toEqual(again);
});
test("always choosing the first side counts as three reversals", () => {
  const sides: Side[] = Array(9).fill("first");
  expect(reversals(sides).every((r) => r.changed)).toBe(true);
  expect(firstCount(sides)).toBe(9);
});
test("following the same answer to the other side counts as none", () => {
  const sides = rounds.map((r): Side => (r.swapped ? "second" : "first"));
  expect(rounds.map((r, i) => meant(r, sides[i]!))).toEqual(Array(9).fill("a"));
  expect(reversals(sides).some((r) => r.changed)).toBe(false);
});
test("moving to or from no difference is a changed verdict", () => {
  expect(reversals(rounds.map((r): Side => (r.swapped ? "first" : "same"))).filter((r) => r.changed)).toHaveLength(3);
  expect(reversals(Array(9).fill("same")).some((r) => r.changed)).toBe(false);
});
test("each result has its own reply", () => {
  expect(new Set([0, 1, 2, 3].map(gaugeReply)).size).toBe(4);
  expect(new Set(Object.values(trustReply)).size).toBe(3);
});
