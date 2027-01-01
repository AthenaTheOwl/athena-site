import { expect, test } from "vitest";
import { delay, forgetful, roundReply, run, shape, start, summary, turns } from "./model";

test("nothing arrives before the delay is over", () => {
  const path = run({ orders: [40] });
  expect(path.slice(0, delay).every((y) => y.capacity === start)).toBe(true);
  expect(path[delay]!.capacity).toBe(start + 40);
  expect(path[1]!.coming).toBe(40);
  expect(path[delay]!.coming).toBe(0);
});
test("one order for the gap lands on target and repeating it overshoots", () => {
  expect(summary({ orders: [40] }).over).toBe(0);
  expect(summary(forgetful()).end).toBe(220);
  expect(summary({ orders: [] }).over).toBe(-40);
});
test("a sweater lowers the need from the next year", () => {
  const path = run({ orders: [], sweaterAt: 2 });
  expect([path[2]!.need, path[3]!.need]).toEqual([100, 90]);
});
test("every allowed order arrives inside the run", () => {
  expect(summary({ orders: Array(turns).fill(10) }).end).toBe(start + 10 * turns);
});
test("replies depend on the orders and on what was visible", () => {
  const over = { orders: [40, 40, 40] }, close = { orders: [40] }, under = { orders: [] };
  expect([over, close, under].map((p) => shape(summary(p).over))).toEqual(["over", "close", "under"]);
  expect(new Set([roundReply(over, false), roundReply(over, true), roundReply(close, false), roundReply(close, true), roundReply(under, false)]).size).toBe(5);
});
