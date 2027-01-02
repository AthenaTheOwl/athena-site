import type { Choice, Forecast, DoorEntry, DoorId, EssayEntry, Figures, Manifest, Save, SoundWorld } from "../contracts";
import { count, plainName } from "../sky/names";
import * as extra from "../extra-50/case";
import { eventsOf, visits, type Visit } from "./record";

export interface DoorField { door: DoorEntry; visit?: Visit }
export interface CallEntry { t: string; world: SoundWorld; choice: string; confidence?: Forecast; outcome: string; reply?: string; figures: Figures; doors: DoorId[] }
/** One question. It stays blank until the visitor makes the call; a second call on it adds a second entry. */
export interface CallField { subject: string; title: string; question: string; href: string | null; entries: CallEntry[] }
export interface Book {
  startedAt: string;
  doors: DoorField[];
  calls: CallField[];
  essays: { slug: string; title: string; t: string }[];
  playables: { id: string; title: string; t: string; figures: Figures }[];
  legs: { from: string; to: string; t: string }[];
  filled: number; total: number;
}

export const SURE: Record<Forecast, string> = { 0: "Even chance", 1: "Not sure", 2: "Fairly sure", 3: "Sure" };

type Source = Pick<Manifest, "doors" | "jobs" | "machines" | "essays" | "playables">;

export function readBook(manifest: Source, save: Readonly<Save>): Book {
  const seen = visits(save.log);
  const doors = manifest.doors.map((door) => ({ door, visit: seen.get(door.id) }));

  const asked: (Omit<CallField, "entries"> & { id: string; calls: Choice[] })[] = [
    ...manifest.jobs.map((job) => ({ ...job, subject: "job:" + job.id, href: `/play/${job.world}/?job=${encodeURIComponent(job.id)}` })),
    ...manifest.machines.map((machine) => ({ ...machine, subject: "machine:" + machine.id, href: "/play/city/?job=" + encodeURIComponent(machine.id) })),
  ];
  // A single case joins the book once signed, without opening the other machines.
  if (extra.signed(save)) asked.push({
    id: "extra-50", title: extra.title, subject: extra.subject, question: extra.question,
    href: "/play/extra-50/", calls: Object.values(extra.deals),
  });
  const fields = new Map<string, CallField>();
  for (const { subject, title, question, href } of asked) fields.set(subject, { subject, title, question, href, entries: [] });
  for (const event of eventsOf(save.log, "call.made")) {
    // A question can leave the site after someone answered it. Keep their answer.
    // In old records a bare id referred to the job first, then the machine.
    const source = asked.find((item) => item.subject === event.subject || item.id === event.subject);
    let field = fields.get(source?.subject ?? event.subject);
    if (!field) {
      field = { subject: event.subject, title: plainName(event.subject.replace(/^(job|machine):/, "")), question: "This question is no longer on the site.", href: null, entries: [] };
      fields.set(event.subject, field);
    }
    const choice = source?.calls.find((each) => each.id === event.call);
    field.entries.push({
      t: event.t, world: event.world, choice: choice?.label ?? plainName(event.call), confidence: event.confidence,
      outcome: event.outcome, reply: choice?.reply, figures: event.figures ?? {}, doors: event.doors ?? [],
    });
  }
  const all = [...fields.values()];
  const calls = [
    ...all.filter((field) => field.entries.length).sort((a, b) => a.entries[0].t.localeCompare(b.entries[0].t)),
    ...all.filter((field) => !field.entries.length),
  ];

  const once = <T extends { t: string }>(events: T[], id: (event: T) => string) => [...new Map(events.map((event) => [id(event), event])).values()];
  const title = (list: (EssayEntry | { id: string; title: string })[], id: string) =>
    list.find((each) => ("slug" in each ? each.slug : each.id) === id)?.title ?? plainName(id);
  return {
    startedAt: save.startedAt,
    doors, calls,
    essays: once(eventsOf(save.log, "essay.opened"), (event) => event.slug).map(({ slug, t }) => ({ slug, t, title: title(manifest.essays, slug) })),
    playables: once(eventsOf(save.log, "playable.done"), (event) => event.id).map(({ id, t, figures }) => ({ id, t, figures: figures ?? {}, title: title(manifest.playables, id) })),
    legs: eventsOf(save.log, "road.taken").map(({ from, to, t }) => ({ from, to, t })),
    filled: doors.filter((field) => field.visit).length + calls.filter((field) => field.entries.length).length,
    total: doors.length + calls.length,
  };
}

/** What is still blank, in one line. */
export function remaining(book: Book): string {
  const doors = book.doors.filter((field) => !field.visit).length, calls = book.calls.filter((field) => !field.entries.length).length;
  if (!doors && !calls) return "No fields remain. The record ends there.";
  const parts = [doors && count(doors, "door"), calls && count(calls, "call")].filter(Boolean).join(" and ");
  return `${parts} ${doors + calls === 1 ? "is" : "are"} still blank.`;
}

/** "flipRate" becomes "flip rate". */
export function figureLine(figures: Figures): string {
  return Object.entries(figures).map(([name, value]) =>
    `${name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[-_]+/g, " ").toLowerCase()} ${typeof value === "number" ? value.toLocaleString("en-US", { maximumFractionDigits: 3 }) : value}`).join(", ");
}
