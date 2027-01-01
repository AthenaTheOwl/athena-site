// SPDX-License-Identifier: MIT
import { expect, test } from "vitest";
import { reading } from "./schema";
import { stacks } from "./index";

test("accepts plain links only, with one approved group per title", () => {
  const row = { title: "Example", url: "https://example.org/work", move: "later" };
  expect(reading.parse([row])).toEqual([row]);
  for (const change of [
    { note: "extra" }, { title: "<b>test</b>" }, { move: "other" },
    { url: "javascript:alert(1)" }, { url: "https://example.org/?ref=private" },
  ]) expect(reading.safeParse([{ ...row, ...change }]).success).toBe(false);
  expect(reading.safeParse([row, { ...row, move: "costs" }]).success).toBe(false);
});

test("each optional trail ends and each fragment has one destination", () => {
  const ids = new Set<string>();
  expect(stacks.flatMap(stack => stack.pages).length).toBeGreaterThanOrEqual(10);
  for (const stack of stacks) {
    expect(stack.pages[0].id).toBe(stack.start);
    for (const trail of [stack.pages, stack.entries]) {
      for (const [i, page] of trail.entries()) {
        expect(ids.has(page.id)).toBe(false);
        ids.add(page.id);
        if (page.next) expect(page.nextId).toBe(trail[i + 1]?.id);
        else expect(i).toBe(trail.length - 1);
      }
    }
  }
});
