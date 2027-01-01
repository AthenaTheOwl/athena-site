import { beforeEach, expect, test } from "vitest";
import type { Job, PlayEventBody, SoundWorld } from "../contracts";
import { manifest as real } from "../manifest/build";
import { readSky } from "../sky/model";
import { createStore } from "../state/store";
import { figureLine, readBook, remaining } from "./model";

const job: Job = {
  id: "judge", world: "deck", title: "The judge", question: "Is this judge fit to grade?", caseDoor: "25",
  steps: [{ door: "25", title: "a", text: "b", sources: [] }],
  calls: [{ id: "yes", label: "Use it", outcome: "right", reply: "It agrees with people." }, { id: "no", label: "Drop it", outcome: "wrong", reply: "You dropped a good judge." }],
};
const manifest = { ...real, jobs: [job], machines: [] };
const items = new Map<string, string>();
const box = { getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => void items.set(k, v), removeItem: (k: string) => void items.delete(k) };
let second = 0;
const open = () => createStore(box, () => `2026-12-31T00:00:${String(second++).padStart(2, "0")}.000Z`);
const write = (world: SoundWorld, ...events: PlayEventBody[]) => { const store = open(); for (const event of events) store.record(world, event); };
beforeEach(() => { items.clear(); second = 0; });

test("a new book is a form with every field blank", () => {
  const book = readBook(manifest, open().read());
  expect([book.filled, book.total]).toEqual([0, 26]);
  expect(remaining(book)).toBe("25 doors and 1 call are still blank.");
});

test("stops and calls written by a world fill their fields after a reload", () => {
  write("deck",
    { k: "job.taken", job: "judge" },
    { k: "job.step", job: "judge", step: 1, door: "25" },
    { k: "call.made", subject: "job:judge", call: "no", confidence: 3, outcome: "wrong", figures: { flipRate: 0.1234 }, doors: ["25"] },
    { k: "door.opened", door: "11" });
  const save = open().read(); // a second store reads what the first one saved
  const book = readBook(manifest, save);
  expect(book.doors.filter((field) => field.visit).map((field) => [field.door.id, field.visit?.how])).toEqual([["11", "opened"], ["25", "stop"]]);
  expect(book.calls[0].entries).toMatchObject([{ choice: "Drop it", confidence: 3, outcome: "wrong", reply: "You dropped a good judge." }]);
  expect([book.filled, book.total]).toEqual([3, 26]);
  expect(readSky(manifest, save.log).lit).toBe(2);
});

test("a changed mind keeps both calls, oldest first, in one field", () => {
  write("deck",
    { k: "call.made", subject: "job:judge", call: "no", confidence: 1, outcome: "wrong", figures: {}, doors: [] },
    { k: "call.made", subject: "job:judge", call: "yes", confidence: 2, outcome: "right", figures: {}, doors: [] });
  const book = readBook(manifest, open().read());
  expect(book.calls[0].entries.map((entry) => [entry.choice, entry.confidence])).toEqual([["Drop it", 1], ["Use it", 2]]);
  expect(book.filled).toBe(1);
});

test("an answer to a removed question is kept", () => {
  write("city", { k: "call.made", subject: "machine:old-machine", confidence: 1, call: "too-high", outcome: "close", figures: {}, doors: [] });
  const book = readBook(manifest, open().read());
  expect(book.calls[0]).toMatchObject({ title: "Old machine", href: null, entries: [{ choice: "Too high" }] });
  expect(book.total).toBe(27);
});

test("essays, playables and road legs are on record but are not fields", () => {
  write("page", { k: "essay.opened", slug: real.essays[0].slug }, { k: "essay.opened", slug: real.essays[0].slug }, { k: "playable.done", id: "eighth-module", figures: {} }, { k: "road.taken", from: "11", to: "12" });
  const book = readBook(manifest, open().read());
  expect(book.essays).toMatchObject([{ title: real.essays[0].title }]);
  expect([book.playables.length, book.legs.length, book.filled]).toEqual([1, 1, 0]);
});

test("a full book says so", () => {
  write("page", ...real.doors.map((door): PlayEventBody => ({ k: "door.opened", door: door.id })));
  expect(remaining(readBook({ ...manifest, jobs: [] }, open().read()))).toBe("No fields remain. The record ends there.");
});

test("figures read as words", () => expect(figureLine({ flipRate: 0.12345, approved_mw: 9456 })).toBe("flip rate 0.123, approved mw 9,456"));

test("a shared id, legacy bare answers and confidence left blank survive a reload", () => {
  const machine = { ...job, door: "25", text: "A machine", title: "The machine", sources: [],
    calls: job.calls.map((c) => ({ ...c, reply: "Machine reply" })) };
  const store = open();
  const legacy = { k: "call.made", subject: "judge", t: store.read().startedAt, world: "deck",
    call: "yes", outcome: "right", figures: {}, doors: ["25"] };
  box.setItem("athena.play", JSON.stringify({ ...store.read(), log: [legacy] }));
  write("city", { k: "call.made", subject: "machine:judge", call: "no", outcome: "wrong", confidence: 2, figures: {}, doors: ["25"] });
  const book = readBook({ ...manifest, machines: [machine] }, open().read());
  expect(book.calls).toMatchObject([
    { subject: "job:judge", entries: [{ reply: "It agrees with people.", confidence: undefined }] },
    { subject: "machine:judge", entries: [{ reply: "Machine reply", confidence: 2 }] },
  ]);
  expect(book.filled).toBe(2);
  expect(readBook({ ...manifest, jobs: [], machines: [machine] }, open().read()).calls[0].entries).toHaveLength(2);
});
