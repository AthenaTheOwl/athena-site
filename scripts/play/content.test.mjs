import { describe, expect, test } from "vitest";
import { contentProblems } from "./content.mjs";

const source = { label: "Run file", url: "https://github.com/example/repo/blob/main/run.json", date: "2026-12-31" };
const calls = [
  { id: "a", label: "A", outcome: "right", reply: "Yes." },
  { id: "b", label: "B", outcome: "wrong", reply: "No." },
];
const job = { steps: [{ sources: [source] }], calls };

describe("contentProblems", () => {
  test("accepts complete files", () => {
    expect(contentProblems("jobs", "j", job)).toEqual([]);
    expect(contentProblems("machines", "m", { sources: [source], calls })).toEqual([]);
    expect(contentProblems("playables", "p", { sources: [source] })).toEqual([]);
  });
  test("names a missing source", () => {
    expect(contentProblems("jobs", "j", { steps: [{ sources: [] }], calls })).toEqual(["j step 1: has no source"]);
    expect(contentProblems("machines", "m", { calls })).toEqual(["m: has no source"]);
    expect(contentProblems("playables", "p", {})).toEqual(["p: has no source"]);
  });
  test("rejects a weak source", () => {
    const bad = { label: "", url: "http://example.com", date: "today" };
    expect(contentProblems("playables", "p", { sources: [bad] })).toHaveLength(3);
  });
  test("accepts an essay or door page on this site as a source", () => {
    const own = { ...source, url: "/essays/two-places/" };
    expect(contentProblems("playables", "p", { sources: [own] })).toEqual([]);
  });
  test("wants a separate reply for each choice", () => {
    const same = calls.map((call) => ({ ...call, reply: "Noted." }));
    expect(contentProblems("jobs", "j", { ...job, calls: same })).toEqual(["j: two choices share a reply"]);
    const blank = [calls[0], { ...calls[1], reply: " " }];
    expect(contentProblems("jobs", "j", { ...job, calls: blank })).toEqual(["j choice 2: has no reply"]);
    expect(contentProblems("jobs", "j", { ...job, calls: [calls[0]] })).toEqual(["j: needs at least two choices"]);
  });
});
