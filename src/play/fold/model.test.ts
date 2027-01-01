import { expect, test } from "vitest";
import { groups, minutes, returnOrder, visible, type Paragraph } from "./model";

const p = (n: number, section: number, words = 115, text = "Some text.") => ({ n, section, words, text }) satisfies Paragraph;
const essay = [p(1, 0), p(2, 0), p(3, 1), p(4, 1), p(5, 1), p(6, 2), p(7, 2), p(8, 2)];

test("the shortest version is exactly the hand-picked list", () => {
  expect([...visible(essay, [1, 6], 1)].sort()).toEqual([1, 6]);
});

test("the longest version hides nothing", () => {
  expect(minutes(8 * 115)).toBe(4);
  expect(visible(essay, [1, 6], 4).size).toBe(8);
});

test("a longer setting never drops a paragraph", () => {
  let before = new Set<number>();
  for (const target of [1, 2, 3, 4]) {
    const now = visible(essay, [1, 6], target);
    for (const n of before) expect(now.has(n)).toBe(true);
    before = now;
  }
});

test("the emptiest section is filled first", () => {
  expect(returnOrder(essay, [1, 6])[0]).toEqual([3]);
});

test("an objection keeps its reply and a title keeps its list", () => {
  const talk = [p(1, 0, 5, "Objection: too slow."), p(2, 0, 5, "Reply: yes."), p(3, 0, 5, "WORST CASE, CSP-1"), p(4, 0, 9, "20 clean, then one in 10")];
  expect(groups(talk).map((g) => g.map((x) => x.n))).toEqual([[1, 2], [3, 4]]);
});

test("the shortest setting shows the hand-picked list and nothing else", () => {
  const long = [p(1, 0, 300, "a"), p(2, 0, 60, "b"), p(3, 1, 300, "c"), p(4, 1, 50, "d"), p(5, 1, 500, "e")];
  expect([...visible(long, [1, 3], 3)].sort()).toEqual([1, 3]);
  expect(visible(long, [1, 3], 4).has(4)).toBe(true);
});
