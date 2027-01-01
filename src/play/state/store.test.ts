import { describe, expect, test, vi } from "vitest";
import type { PlayEvent } from "../contracts";
import { BROKEN_NAME, createStore, parseSave, SAVE_NAME, trimLog } from "./store";

const now = () => "2026-12-31T00:00:00.000Z";
function memoryBox(start: Record<string, string> = {}) {
  const items = new Map(Object.entries(start));
  return {
    items,
    getItem: (name: string) => items.get(name) ?? null,
    setItem: (name: string, value: string) => void items.set(name, value),
    removeItem: (name: string) => void items.delete(name),
  };
}
const door = (id: string): PlayEvent => ({ t: now(), world: "page", k: "door.opened", door: id });
const call = (n: number): PlayEvent => ({ t: now(), world: "deck", k: "call.made", subject: `s${n}`, call: "yes", outcome: "right", figures: {}, doors: [] });

test("opening writes nothing, a change writes, and a new store reads it back", () => {
  const box = memoryBox();
  const store = createStore(box, now);
  expect(box.items.size).toBe(0);
  store.record("deck", { k: "door.opened", door: "25" });
  store.setPrefs({ sound: "on" });
  const again = createStore(box, now).read();
  expect(again.log).toEqual([{ t: now(), world: "deck", k: "door.opened", door: "25" }]);
  expect(again.prefs).toMatchObject({ sound: "on", captions: true });
});

test("two tabs add to one record", () => {
  const box = memoryBox();
  const a = createStore(box, now), b = createStore(box, now);
  a.record("page", { k: "door.opened", door: "02" });
  b.record("page", { k: "door.opened", door: "03" });
  expect(createStore(box, now).read().log).toHaveLength(2);
});

test.each(["not json", "{}", '{"v":99,"startedAt":"x","log":[]}', '{"v":1,"startedAt":"x","log":[null]}'])("sets aside an unreadable save: %s", (text) => {
  const box = memoryBox({ [SAVE_NAME]: text });
  const store = createStore(box, now);
  expect(box.items.get(BROKEN_NAME)).toBe(text);
  expect(store.read().log).toEqual([]);
});

test("a full or blocked store keeps the record in memory and says so", () => {
  const box = { ...memoryBox(), setItem: () => { throw new Error("full"); } };
  const store = createStore(box, now);
  store.record("page", { k: "door.opened", door: "02" });
  store.record("page", { k: "door.opened", door: "03" });
  expect(store.persistent).toBe(false);
  expect(store.read().log).toHaveLength(2);
  expect(createStore(null, now).persistent).toBe(false);
});

test("erase removes the record and tells listeners", () => {
  const box = memoryBox();
  const store = createStore(box, now);
  store.record("page", { k: "door.opened", door: "02" });
  const heard = vi.fn();
  store.subscribe(heard);
  store.erase();
  expect(box.items.size).toBe(0);
  expect(heard.mock.calls[0][0].log).toEqual([]);
});

test("an exported copy can be read", () => {
  const store = createStore(memoryBox(), now);
  store.record("page", { k: "door.opened", door: "02" });
  expect(parseSave(store.exportText())).toEqual(store.read());
});

describe("trimLog", () => {
  test("drops later repeats and keeps the first", () => {
    const first = { ...door("02"), t: "first" };
    expect(trimLog([first, call(1), door("02"), door("03")], 3)).toEqual([first, call(1), door("03")]);
  });
  test("keeps calls longest", () => {
    expect(trimLog([call(1), door("02"), call(2)], 2)).toEqual([call(1), call(2)]);
  });
});
