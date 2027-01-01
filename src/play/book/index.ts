import type { PanelModule } from "../contracts";
import { h } from "../sky/dom";
import { owlOnSky, readSky } from "../sky/model";
import { count, plainDate, plainName } from "../sky/names";
import { perchOwl } from "../worlds/road/owl";
import { figureLine, readBook, remaining, SURE, type Book, type CallEntry, type CallField, type DoorField } from "./model";
import { PLACE } from "./record";

const blank = () => h("span", { class: "book-blank" }, h("span", { class: "book-hidden" }, "Blank"));
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function doorField({ door, visit }: DoorField): HTMLElement {
  return h("div", { class: "book-field", "data-door": door.id, "data-filled": !!visit },
    h("dt", {}, h("a", { href: door.page }, `${door.id} ${plainName(door.name)}`)),
    h("dd", {}, visit ? h("span", { class: "book-ink" }, `${visit.how === "opened" ? "Opened" : "Stopped"} ${PLACE[visit.world]}, ${plainDate(visit.t)}`) : blank()));
}

function sure(entry: CallEntry): HTMLElement {
  const level = entry.confidence;
  if (level === undefined) return blank();
  if (typeof entry.figures.certaintyPercent === "number") return h("span", { class: "book-sure" }, entry.figures.certaintyPercent+"%");
  return h("span", { class: "book-sure" },
    h("span", { class: "book-boxes", "aria-hidden": "true" }, ...[1, 2, 3].map((n) => h("i", { "data-on": n <= level }))),
    `${SURE[level]}, ${level} of 3`);
}

function callField(field: CallField): HTMLElement {
  const row = (label: string, value: Node | string) => h("div", {}, h("dt", {}, label), h("dd", {}, value));
  const entries = field.entries.length ? field.entries.map((entry, i) => h("dl", { class: "book-entry" },
    row(i ? `Your call, time ${i + 1}` : "Your call", h("span", { class: "book-ink" }, entry.choice)),
    row("How sure", sure(entry)),
    row("What came back", h("span", {}, h("strong", {}, `${capital(entry.outcome)}.`), entry.reply ? ` ${entry.reply}` : "")),
    entry.figures.forecast !== 1 && Object.keys(entry.figures).length ? row("Figures then", figureLine(entry.figures)) : null,
    entry.doors.length ? row("Doors", entry.doors.join(", ")) : null,
    row("Made", `${plainDate(entry.t)}, ${PLACE[entry.world]}`),
  )) : [h("dl", { class: "book-entry" }, row("Your call", blank()), row("How sure", blank()))];
  return h("article", { class: "book-call", "data-subject": field.subject, "data-filled": !!field.entries.length },
    h("h3", {}, field.title), h("p", {}, field.question), ...entries,
    field.href ? h("p", {}, h("a", { href: field.href, "data-astro-reload": field.subject === "machine:extra-50" },
      field.entries.length ? "Go back to this question" : "Go and make this call")) : null);
}

function alsoOnRecord(book: Book): HTMLElement | null {
  const items = [
    ...book.essays.map((each) => ({ t: each.t, node: h("li", {}, "Read ", h("a", { href: `/essays/${each.slug}/` }, each.title), `, ${plainDate(each.t)}`) })),
    ...book.playables.map((each) => ({ t: each.t, node: h("li", {}, `Finished ${each.title}, ${plainDate(each.t)}${Object.keys(each.figures).length ? `: ${figureLine(each.figures)}` : ""}`) })),
    ...book.legs.map((each) => ({ t: each.t, node: h("li", {}, `Walked the road from door ${each.from} to door ${each.to}, ${plainDate(each.t)}`) })),
  ].sort((a, b) => a.t.localeCompare(b.t));
  return items.length ? h("section", {}, h("h2", {}, "Also on record"), h("ul", {}, ...items.map((item) => item.node))) : null;
}

export function calibration(book: Book) {
  const first = book.calls.map(f => f.entries[0]?.figures).filter(f => f?.forecast === 1 && (f.correct === 1 || f.correct === 0));
  const lines = [50,60,80,95].flatMap(n => {
    const group = first.filter(f => f.certaintyPercent === n);
    return group.length ? [`At ${n}% confidence, ${group.filter(f => f.correct === 1).length} of ${group.length} held up.`] : [];
  });
  if (first.length < 2) lines.push("You need several first calls to see a pattern. Replays and practice stay out.");
  return lines;
}

const panel: PanelModule = {
  mount(host, ctx) {
    const owl = perchOwl(ctx.motion, ctx.sound);
    const foot = h("div", { class: "book-foot" });

    const offer = (focus = false) => {
      const save = h("button", { type: "button", onclick: () => {
        const url = URL.createObjectURL(new Blob([ctx.state.exportText()], { type: "application/json" }));
        h("a", { href: url, download: "athena-book.json" }).click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } }, "Save a copy");
      const erase = h("button", { type: "button", class: "book-erase", onclick: confirm }, "Erase the book");
      foot.replaceChildren(save, erase);
      if (focus) erase.focus();
    };
    const confirm = () => {
      const keep = h("button", { type: "button", onclick: () => offer(true) }, "Keep it");
      foot.replaceChildren(
        h("p", { role: "alert" }, `This removes ${count(ctx.state.read().log.length, "entry", "entries")} and your settings from this browser. It cannot be undone.`),
        keep,
        h("button", { type: "button", class: "book-erase", onclick: () => { ctx.state.erase(); ctx.sound.cue("close"); offer(true); } }, "Erase everything"));
      keep.focus();
    };

    const paper = h("div", { class: "book" });
    const paint = () => {
      const save = ctx.state.read();
      const book = readBook(ctx.manifest, save);
      const hint = owlOnSky(readSky(ctx.manifest, save.log));
      const answered = book.calls.filter((field) => field.entries.length).length;
      paper.replaceChildren(
        h("header", { class: "book-head" },
          h("p", { class: "book-count" }, h("strong", {}, `${book.filled} of ${book.total}`), " fields filled"),
          h("dl", {},
            h("div", {}, h("dt", {}, "Record of"), h("dd", {}, "One visitor")),
            h("div", {}, h("dt", {}, "Started"), h("dd", {}, save.log.length ? plainDate(book.startedAt) : blank())),
            h("div", {}, h("dt", {}, "Kept in"), h("dd", {}, ctx.state.persistent ? "This browser only" : "This page only")))),
        ...(ctx.state.persistent ? [] : [h("p", { class: "book-warning", role: "status" }, "Your browser is blocking storage. This record will be lost when you close or reload the page. Save a copy if you want to keep it.")]),
        h("section", {}, h("h2", {}, "How often did your calls hold up?"),
          ...calibration(book).map(line => h("p", { class: "book-calibration" }, line))),
        h("section", {}, h("h2", {}, "Calls"),
          h("p", {}, book.calls.length ? `${answered} of ${book.calls.length} made. Each call keeps the choice and how sure you were.` : "No questions are open yet. Calls you make will be written here."),
          ...book.calls.map(callField)),
        h("section", {}, h("h2", {}, "Doors"),
          h("p", {}, `${book.doors.filter((field) => field.visit).length} of ${book.doors.length} visited. A field fills when you open the door or stop there during a job.`),
          h("dl", { class: "book-doors" }, ...book.doors.map(doorField))),
        ...[alsoOnRecord(book)].filter((each): each is HTMLElement => !!each),
        h("section", { class: "book-rest" }, h("h2", {}, "Remaining fields"),
          h("div", { class: "book-owl" }, owl.element, h("div", {},
            h("p", {}, h("strong", {}, remaining(book))),
            h("p", {}, "Verify the count. The count is the report."),
            h("p", {}, `${hint.text} `, h("a", { href: "/play/sky/" }, "Look at the sky"))))),
        foot);
    };
    offer();
    paint();
    host.replaceChildren(paper);
    const unsubscribe = ctx.state.subscribe(paint);
    return {
      pause: owl.pause,
      resume: owl.resume,
      destroy() { unsubscribe(); owl.destroy(); host.replaceChildren(); },
    };
  },
};
export default panel;
