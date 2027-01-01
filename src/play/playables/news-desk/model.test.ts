import { expect, test } from "vitest";
import { deskReply, fresh, items, score, wireReply, type Desk } from "./model";

const all = (call: "run" | "hold"): Desk => Object.fromEntries(items.map((i) => [i.id, call]));
const perfect: Desk = Object.fromEntries(items.map((i) => [i.id, fresh(i) ? "run" : "hold"]));
const every = new Set(items.map((i) => i.id));

test("three of eight belong to the week and every item has a source", () => {
  expect(items.filter(fresh).map((i) => i.id)).toEqual(["haiku", "quiet", "hooks"]);
  for (const item of items) expect(item.url).toMatch(/^https:/);
});
test("the score follows the calls", () => {
  expect(score(all("run"), new Set())).toMatchObject({ right: 3, staleRun: 5, unchecked: 8 });
  expect(score(all("hold"), every)).toMatchObject({ right: 5, staleRun: 0, freshHeld: 3 });
  expect(score(perfect, every).right).toBe(8);
});
test("checking dates changes the reply as well as the score", () => {
  const replies = [deskReply(all("run"), new Set()), deskReply(all("run"), every), deskReply(all("hold"), every), deskReply(perfect, every), deskReply(perfect, new Set())];
  expect(new Set(replies).size).toBe(5);
  expect(new Set(Object.values(wireReply)).size).toBe(3);
});
