import { expect, test } from "vitest";
import { accounts, lineReply, orderReply, play, result, shiftLimit, shiftReply, shops } from "./model";

const [a, b] = shops;

test("the two shops match the essay's table", () => {
  expect([result(a, 1), result(a, 2)]).toEqual([-10, 40]);
  expect([result(b, 1), result(b, 2)]).toEqual([-10, -15]);
});

test("yes and no are each right in one shop, and asking is right in both", () => {
  expect([play("accept", a).result, play("accept", b).result]).toEqual([40, -15]);
  expect([play("refuse", a).result, play("refuse", b).result]).toEqual([-10, -10]);
  expect([play("ask", a).result, play("ask", b).result]).toEqual([40, -10]);
  for (const shop of shops) {
    const best = Math.max(play("accept", shop).result, play("refuse", shop).result);
    expect(play("ask", shop).result).toBe(best);
  }
});

test("a shift costing $50 cancels the second order", () => {
  expect(shiftLimit).toBe(50);
  expect(result(a, 2, 50)).toBe(result(a, 1));
  expect(shiftReply(50)).toContain("Exactly");
  expect(shiftReply(30)).toContain("plus $10");
  expect(shiftReply(40)).toContain("zero");
  expect(shiftReply(80)).toContain("minus $40");
});

test("the charge, the offset and the net figure agree", () => {
  expect(accounts.charge - accounts.offset).toBeCloseTo(accounts.netCharge, 5);
});

test("each answer has its own reply", () => {
  expect(new Set(Object.values(orderReply)).size).toBe(3);
  expect(new Set(Object.values(lineReply)).size).toBe(3);
});
