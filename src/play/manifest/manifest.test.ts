import { describe, expect, test } from "vitest";
import { createStore } from "../state/store";
import { isVisitor } from "../state/validation";
import type { Job } from "../contracts";
import { assemble, type ManifestInput } from "./assemble";
import { manifest } from "./build";
import { readEssay } from "./essay";

const small: ManifestInput = {
  doors: [
    { n: "02", name: "a", status: "active", url: "https://example.com/a", hook: "a" },
    { n: "03", name: "b", status: "active", url: "https://example.com/b", hook: "b" },
  ],
  portfolio: [{ name: "a" }, { name: "b" }],
  liveUrls: { a: { live: "https://a.example.com" } },
  connections: { edges: [{ from: "b", to: "a" }, { from: "a", to: "b" }, { from: "a", to: "elsewhere" }] },
  cityDoors: ["03"], essays: [{ slug: "one", title: "One", date: "2026-01-01", minutes: 3 }],
  essayDoors: { one: ["02"] }, folds: [], jobs: [], machines: [], scenes: [], playables: [], excerpts: [],
};
const source = { label: "Evidence", url: "https://example.com/data", date: "2026-04-30" };
const job: Job = {
  id: "j", world: "deck", title: "t", question: "q", caseDoor: "02",
  steps: [{ door: "02", title: "s", text: "s", reading: { score: 1 }, sources: [source] }],
  calls: [{ id: "yes", label: "Yes", outcome: "right", reply: "r1" }, { id: "no", label: "No", outcome: "wrong", reply: "r2" }],
};

describe("site data", () => {
  test("has every door, every essay and the distinct door links", () => {
    expect(manifest.doors.map((d) => d.id)).toEqual(Array.from({ length: 25 }, (_, i) => String(i + 2).padStart(2, "0")));
    expect(manifest.links).toHaveLength(25);
    expect(manifest.doors.filter((d) => !d.linked.length)).toHaveLength(11);
    expect(manifest.doors.filter((d) => d.world === "city")).toHaveLength(7);
    expect(manifest.doors.filter((d) => d.live).map((d) => d.id)).toEqual(["07", "11", "12", "13", "17", "18"]);
    expect(manifest.essays.length).toBeGreaterThanOrEqual(54);
  });
});

describe("assemble", () => {
  test("merges both directions of a link and drops links to other projects", () => {
    const built = assemble(small);
    expect(built.links).toEqual([["02", "03"]]);
    expect(built.doors[0]).toMatchObject({ linked: ["03"], live: "https://a.example.com", lines: {}, world: "deck" });
    expect(built.essays[0].doors).toEqual(["02"]);
  });
  test.each<[string, Partial<ManifestInput>, string]>([
    ["unknown door", { essayDoors: { one: ["99"] } }, 'unknown door "99"'],
    ["unknown essay", { essayDoors: { two: ["02"] } }, 'unknown essay "two"'],
    ["unknown fold essay", { folds: [{ essay: "two", keep: [1] }] }, 'fold: unknown essay "two"'],
    ["duplicate id", { jobs: [job, job] }, 'duplicate id "j"'],
    ["step without a door", { jobs: [{ ...job, steps: [{ ...job.steps[0], door: "" }] }] }, "has no target door"],
    ["same reply to every call", { jobs: [{ ...job, calls: job.calls.map((c) => ({ ...c, reply: "same" })) }] }, "each with its own reply"],
  ])("rejects: %s", (_name, change, message) => {
    expect(() => assemble({ ...small, ...change })).toThrow(message);
  });
  test("accepts a valid job", () => {
    expect(assemble({ ...small, jobs: [job] }).jobs).toHaveLength(1);
  });
});

test("an essay without a date fails", () => {
  expect(() => readEssay("x/one.mdx", '---\ntitle: "One"\nreadingTime: "3 min read"\n---\n')).toThrow("Essay one has no date");
});

const playable = { id: "ghost", title: "Title", summary: "Test", doors: ["02"], essay: "one", sources: [source] };
const modules = { "../playables/ghost/index.ts": { mount() {} } };
const interactive = { ...job, steps: [{ ...job.steps[0], reading: undefined, playable: playable.id }] };

test("a step can use a matching playable with a mount export instead of static figures", () => {
  const data = { ...small, jobs: [interactive], playables: [playable], modules };
  expect(assemble(data).doors[0].playable).toBe("ghost");
  expect(() => assemble({ ...data, modules: {} })).toThrow("ghost: missing module");
  expect(() => assemble({ ...data, modules: { "../playables/ghost/index.ts": { mount: "no" } } })).toThrow("mount()");
  expect(() => assemble({ ...data, playables: [{ ...playable, doors: ["03"] }] })).toThrow("does not target door 02");
  expect(() => assemble({ ...data, playables: [] })).toThrow("unknown playable");
});

test("door and essay features have at most one owner", () => {
  const data = { ...small, modules, playables: [playable, { ...playable, id: "other" }] };
  expect(() => assemble(data)).toThrow("duplicate playable for door 02");
  expect(() => assemble(data)).toThrow("duplicate playable for essay one");
});

test.each([
  { sources: [] }, { reading: undefined }, { reading: {} }, { reading: { score: Infinity } },
  { text: " " }, { sources: [{ ...source, url: "javascript:alert(1)" }] },
  { sources: [{ ...source, label: " " }] }, { sources: [{ ...source, date: "2026-02-31" }] },
  { sources: [{ ...source, url: "https://github.com/a/b/blob/main/x" }] },
  { sources: [{ ...source, url: "https://github.com/a/b/blob/aaaaaaa/x", commit: "bbbbbbb" }] },
])("rejects unusable evidence %o", (change) => {
  const steps = [{ ...job.steps[0], ...change }];
  expect(() => assemble({ ...small, jobs: [{ ...job, steps }] })).toThrow();
});

test("all required call fields are nonblank and a machine needs its own evidence", () => {
  for (const field of ["id", "label", "outcome", "reply", "section"]) {
    const calls = [{ ...job.calls[0], [field]: " " }, job.calls[1]];
    expect(() => assemble({ ...small, jobs: [{ ...job, calls }] })).toThrow();
  }
  const machine = { ...job, text: "A model", door: "03", sources: [source] };
  expect(assemble({ ...small, jobs: [job], machines: [machine] }).machines).toHaveLength(1);
  expect(() => assemble({ ...small, machines: [{ ...machine, sources: [] }] })).toThrow("missing sources");
});

test("each audience in the actual doors is recognized and can be saved", () => {
  const store = createStore(null);
  const keys = new Set(manifest.doors.flatMap((d) => Object.keys(d.lines)));
  expect(keys.size).toBe(11);
  for (const visitor of keys) {
    if (!isVisitor(visitor)) throw new Error("Missing visitor " + visitor);
    store.setPrefs({ visitor });
    expect(store.read().prefs.visitor).toBe(visitor);
  }
  expect(() => assemble({ ...small, doors: [{ ...small.doors[0], for: { ghost: "x" } }] })).toThrow("unknown visitor");
});

test.each([[0], [-1], [1.5], [1, 1], [2, 1], [3]].map((keep) => ({ keep })))("checks fold positions %o", ({ keep }) => {
  expect(() => assemble({ ...small, paragraphs: { one: 2 }, folds: [{ essay: "one", keep }] })).toThrow();
});

test("only complete front matter fields are read", () => {
  const text = '---\ntitle: "Test: one"\ndate: "2026-01-01"\nreadingTime: "3 min read"\n---\n';
  expect(readEssay("one.mdx", text)).toEqual({ slug: "one", title: "Test: one", date: "2026-01-01", minutes: 3 });
  expect(() => readEssay("one.mdx", text.replace('"Test: one"', ""))).toThrow("has no title");
  expect(() => readEssay("one.mdx", text.replace("3 min read", "3junk"))).toThrow("minutes");
  expect(() => readEssay("one.mdx", text.replace("2026-01-01", "2026-02-30"))).toThrow("invalid date");
});
