// SPDX-License-Identifier: MIT
import { parse } from "yaml";
import type { EssayEntry } from "../contracts";

/** Parse only the delimited YAML, never the MDX that follows it. */
export function readEssay(path: string, text: string): Omit<EssayEntry, "doors" | "playable"> {
  const slug = path.split("/").pop()!.replace(/\.mdx$/, "");
  const block = text.match(/^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/)?.[1];
  if (!block) throw new Error("Essay " + slug + " has no front matter");
  const data = parse(block, { maxAliasCount: 0 });
  const field = (name: string): string => {
    const value = data?.[name];
    if (typeof value !== "string" || !value.trim()) throw new Error("Essay " + slug + " has no " + name);
    return value.trim();
  };
  const title = field("title");
  const date = field("date");
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) {
    throw new Error("Essay " + slug + " has an invalid date");
  }
  const minutes = Number(field("readingTime").match(/^([1-9]\d*) min read$/)?.[1]);
  if (!Number.isSafeInteger(minutes)) throw new Error("Essay " + slug + " has no reading time in minutes");
  return { slug, title, date, minutes };
}
