import { describe, expect, test, vi } from "vitest";
import { progressOf } from "../worlds/deck/progress";
import { manifest } from "../manifest/build";
import type { PlayEvent, PlayEventBody } from "../contracts";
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
    const first = { ...door("02"), t: "2026-12-30T00:00:00.000Z" };
    expect(trimLog([first, call(1), door("02"), door("03")], 3)).toEqual([first, call(1), door("03")]);
  });
  test("a run of calls cannot erase the only visit", () => {
    expect(trimLog([call(1), door("02"), call(2)], 2)).toEqual([door("02"), call(2)]);
  });
});

test("an invalid write does not reach listeners or storage", () => {
  const box = memoryBox(), store = createStore(box, now), heard = vi.fn();
  store.subscribe(heard);
  const base = { k: "call.made", call: "yes", subject: "job:j", outcome: "right", figures: {}, doors: [] };
  for (const invalid of [base, { ...base, confidence: 0 }, { ...base, confidence: 2, subject: "j" },
    { ...base, confidence: 2, subject: "machine:" }, { k: "job.step", job: "j", step: 0, door: "02" }]) {
    expect(() => store.record("deck", invalid as PlayEventBody)).toThrow("Invalid play event");
  }
  expect(box.items.size).toBe(0);
  expect(heard).not.toHaveBeenCalled();
});

test("the store owns the event and both read and subscription snapshots are immutable", () => {
  const store = createStore(null, now);
  const heard = vi.fn();
  store.subscribe(heard);
  const figures = { x: 1 };
  store.record("deck", { k: "playable.done", id: "a", figures });
  const before = store.read();
  figures.x = 2;
  expect(() => heard.mock.calls[0][0].log[0].figures.x = 3).toThrow();
  expect(() => before.prefs.buses.effects.volume = 0).toThrow();
  expect(() => before.log.push(door("02"))).toThrow();
  store.record("deck", { k: "door.opened", door: "02" });
  expect(before.log).toMatchObject([{ figures: { x: 1 } }]);
  store.refresh();
  expect(store.read().log).toHaveLength(2);
});

test("v1 migration keeps reduced motion, validates visitors and preserves independent bus preferences", () => {
  const box = memoryBox({ [SAVE_NAME]: JSON.stringify({ v: 1, startedAt: now(), log: [],
    prefs: { motion: "reduced", visitor: "ghost", volume: 9, captions: false } }) });
  const store = createStore(box, now);
  const { buses } = store.read().prefs;
  expect(store.read().prefs).toMatchObject({ mode: "reduced", visitor: "curious", volume: 0.7, captions: false });
  expect(buses.effects).toEqual({ volume: 1, muted: false });
  store.setPrefs({ mode: "quick", buses: { ...buses, effects: { volume: 0, muted: true } } });
  expect(createStore(box, now).read().prefs).toMatchObject({ mode: "quick", motion: "auto",
    buses: { effects: { volume: 0, muted: true }, music: { volume: 1, muted: false }, voice: { volume: 1, muted: false } } });
});

test("the browser's motion preference supplies the default until a mode is set", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  try {
    const box = memoryBox();
    const store = createStore(box, now);
    expect(store.read().prefs.mode).toBe("reduced");
    store.setPrefs({ mode: "full" });
    expect(createStore(box, now).read().prefs.mode).toBe("full");
  } finally { vi.unstubAllGlobals(); }
});

test("the 501st event starts a second attempt and keeps first visits after reload", () => {
  const job = manifest.jobs.find((item) => item.id === "buildout")!;
  const firstStep = { t: now(), world: "deck", k: "job.step", job: job.id, step: 1, door: job.steps[0].door };
  const firstCall = { ...call(0), subject: "job:" + job.id, call: job.calls[0].id, confidence: 3 };
  const log = [{ t: now(), world: "deck", k: "job.taken", job: job.id }, firstStep, firstCall,
    door("02"), ...Array.from({ length: 496 }, () => door("02"))];
  const box = memoryBox({ [SAVE_NAME]: JSON.stringify({ v: 1, startedAt: now(), log }) });
  const store = createStore(box, now);
  expect(progressOf(store.read().log, job).call?.id).toBe(firstCall.call);
  store.record("deck", { k: "job.taken", job: job.id });
  const again = createStore(box, now);
  expect(again.read().log).toHaveLength(500);
  expect(again.read().log).toContainEqual(firstStep);
  expect(progressOf(again.read().log, job)).toEqual({ taken: true, readings: job.steps.map(() => null), call: null });
  again.record("deck", { k: "job.step", job: job.id, step: 1, door: firstStep.door, reading: { x: 4 } });
  expect(progressOf(createStore(box, now).read().log, job).readings[0]).toEqual({ x: 4 });
});

test("another tab's erase cannot be undone by a stale tab writing settings", () => {
  const box = memoryBox();
  const a = createStore(box, now);
  a.record("page", { k: "door.opened", door: "02" });
  createStore(box, now).erase();
  a.setPrefs({ sound: "on" });
  expect(createStore(box, now).read().log).toEqual([]);
});

test("malformed fields in an otherwise readable save are preserved separately", () => {
  for (const bad of [{ ...call(1), confidence: 8 }, { ...door("02"), t: "yesterday" }, { ...call(2), figures: { bad: [] } }]) {
    const text = JSON.stringify({ v: 1, startedAt: now(), log: [bad] });
    const box = memoryBox({ [SAVE_NAME]: text });
    expect(createStore(box, now).read().log).toHaveLength(0);
    expect(box.getItem(BROKEN_NAME)).toBe(text);
  }
});
