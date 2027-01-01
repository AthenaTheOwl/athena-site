import { expect, test } from "vitest";
import { csp, many, policies, policyReply, shift, stillPossible, stopReply, worst } from "./model";

test("the clean-run limits match the essay", () => {
  expect(stillPossible(20) * 100).toBeCloseTo(13.9, 1);
  expect(stillPossible(58)).toBeGreaterThan(0.05);
  expect(stillPossible(59)).toBeLessThan(0.05);
});
test("the worst cases match the essay", () => {
  expect(worst(20, 0.1).shipped * 100).toBeCloseTo(5.23, 2);
  expect(worst(20, 0.1).rate * 100).toBeCloseTo(9.7, 0);
  expect(worst(20, 0.2).shipped * 100).toBeCloseTo(3.44, 2);
  expect(worst(59, 0.1).shipped * 100).toBeCloseTo(1.83, 2);
  expect(csp(0.01).inspected * 100).toBeCloseTo(12, 0);
  expect(csp(0.01).shipped * 100).toBeCloseTo(0.88, 2);
});
test("many shifts agree with the formula and order the three policies", () => {
  const none = many("none"), tenth = many("tenth"), all = many("all");
  expect(all.shipped).toBe(0);
  expect(none.shipped).toBeGreaterThan(90);
  expect(Math.abs(tenth.shipped - csp(0.1).shipped * 1000)).toBeLessThan(6);
  expect(tenth.shipped).toBeLessThan(none.shipped);
});
test("replies depend on the choice", () => {
  expect(new Set(policies.map((p) => policyReply(p.id, shift(p.id, 7)))).size).toBe(3);
  expect(new Set([5, 20, 60].map(stopReply)).size).toBe(3);
});
