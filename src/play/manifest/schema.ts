// SPDX-License-Identifier: MIT
import { z } from "zod";
import { isVisitor } from "../state/validation";

const text = z.string().trim().min(1);
const id = z.string().regex(/^[\w-]+$/);
const door = z.string().regex(/^(0[2-9]|1\d|2[0-6])$/, "has no target door or invalid number");
const link = z.union([z.url({ protocol: /^https?$/ }), z.string().regex(/^\/essays\/[\w-]+\/$/)]);
// Some publications have only a month or year. Preserve their actual precision.
const date = z.string().refine((value) => {
  const d = value.replace(/^read /, "");
  return /^\d{4}(-(0[1-9]|1[0-2]))?$/.test(d) || z.iso.date().safeParse(d).success;
}, "invalid source date");

const sources = z.array(z.object({
  label: text, url: link, date, commit: z.string().regex(/^[\da-f]{7,40}$/i).optional(),
}).superRefine(({ url, commit }, ctx) => {
  if (!URL.canParse(url)) return;
  const { hostname, pathname } = new URL(url);
  if (!/^(?:www\.)?github\.com$|^raw\.githubusercontent\.com$/.test(hostname)) return;
  if (!commit) ctx.addIssue({ code: "custom", message: "repository source needs a commit" });
  if (/\/(?:blob|tree)\/(?:main|master)\//.test(pathname)) {
    ctx.addIssue({ code: "custom", message: "link directly to the recorded source commit" });
  }
  const pinned = pathname.match(/^\/[^/]+\/[^/]+\/(?:(?:blob|tree|commit)\/)?([\da-f]{7,40})(?:\/|$)/i)?.[1];
  if (commit && pinned && !pinned.startsWith(commit) && !commit.startsWith(pinned)) {
    ctx.addIssue({ code: "custom", message: "source commit disagrees with URL" });
  }
})).min(1, "missing sources");
const calls = z.array(z.object({ id, label: text, outcome: text, reply: text, section: id.optional() }));
const question = { id, title: text, question: text, calls };
const reading = z.record(text, z.union([text, z.number()])).refine((values) => Object.keys(values).length > 0, "empty reading");
const step = z.object({ door, title: text, text, sources, reading: reading.optional(), playable: id.optional() })
  .refine((s) => s.reading || s.playable, "step needs a reading or a playable");

export const foldSchema = z.looseObject({ essay: id, keep: z.array(z.number().int().positive()).min(1) });
export const contentSchema = z.object({
  doors: z.array(z.object({
    n: door, name: text, status: text, url: link, hook: text,
    for: z.record(z.string().refine(isVisitor, "unknown visitor"), text).optional(),
  })),
  folds: z.array(foldSchema),
  jobs: z.array(z.object({ ...question, world: z.enum(["deck", "city", "road"]), caseDoor: door, steps: z.array(step).min(1) })),
  machines: z.array(z.object({ ...question, door, text, sources })),
  scenes: z.array(z.object({ id, door: door.optional(), title: text, text })),
  playables: z.array(z.object({ id, title: text, summary: text, doors: z.array(door), essay: id.optional(), sources })
    .refine((p) => p.essay || p.doors.length, "playable needs a target")),
  excerpts: z.array(z.object({ id, title: text, text, credit: text, url: link.optional() })),
});
