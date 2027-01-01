import { describe, expect, test } from "vitest";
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
const job: Job = {
  id: "j", world: "deck", title: "t", question: "q", caseDoor: "02",
  steps: [{ door: "02", title: "s", text: "s", sources: [] }],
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
