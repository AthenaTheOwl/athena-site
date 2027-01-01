import { readFileSync, readdirSync } from "node:fs";
import { expect, test } from "vitest";
import { opening, sourceParagraphs } from "./blocks";

const lists = readdirSync("src/data/play/folds").filter((name) => name.endsWith(".json"));

// An edit that adds or removes a paragraph shifts every number after it. This catches that.
test.each(lists)("%s still points at the paragraphs it was written for", (name) => {
  const { essay, keep, openings } = JSON.parse(readFileSync(`src/data/play/folds/${name}`, "utf8")) as { essay: string; keep: number[]; openings: string[] };
  const paragraphs = sourceParagraphs(readFileSync(`src/pages/essays/${essay}.mdx`, "utf8"));
  expect(keep.map((n) => opening(paragraphs[n - 1] ?? ""))).toEqual(openings);
});
