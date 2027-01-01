import { expect, test } from "vitest";
import { costReply, firstTry, groups, handReply, hireReply, jobs, lookedFine, rates } from "./model";

test("the three groups add up and give back the published rates", () => {
  expect(groups).toEqual({ always: 128, sometimes: 334, never: 45 });
  expect(groups.always + groups.sometimes + groups.never).toBe(jobs);
  expect(groups.always / jobs).toBeCloseTo(rates.every, 2);
  expect((groups.always + groups.sometimes) / jobs).toBeCloseTo(rates.once, 2);
});
test("jobs that always pass are among those that passed first", () => {
  expect(firstTry).toBe(331);
  expect(lookedFine).toBe(203);
});
test("independent tries would give a very different answer", () => {
  expect(rates.first ** 20).toBeLessThan(0.001);
  expect(rates.every).toBeGreaterThan(0.25);
});
test("each choice has its own reply", () => {
  for (const replies of [hireReply, handReply, costReply]) expect(new Set(Object.values(replies)).size).toBe(Object.keys(replies).length);
});
