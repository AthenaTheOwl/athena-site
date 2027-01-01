import meta from "../../../data/play/playables/two-places.json";
import type { PlayableModule } from "../../contracts";
import { h, openForm, s, sureLabel } from "../kit/form";
import { billReply, gap, news, outcomes, planReply, sortedRight, type Column, type Cover } from "./model";

const ground = 232;
const y = (mw: number) => ground - mw * 0.9;

/** Three summers, each as wide as its chance. The reader's number is a line across all of them. */
function chart(planned: number, revealed: boolean, room: number): SVGElement {
  const art = s("svg", { viewBox: `0 0 ${room} 284`, role: "img", "aria-label": revealed
    ? outcomes.map((o) => { const g = gap(planned, o); return `${o.label}, ${o.share} percent: ${g.short ? `${g.short} MW short` : g.idle ? `${g.idle} MW idle` : "an exact match"}`; }).join(". ")
    : `Your planning number, ${planned} MW, drawn across three possible summers` });
  let x = 0;
  for (const o of outcomes) {
    const width = (o.share / 100) * room - 4;
    const g = gap(planned, o);
    if (revealed) {
      if (o.load) art.append(s("rect", { x, y: y(Math.min(o.load, planned)), width, height: ground - y(Math.min(o.load, planned)), fill: "#0b5f58" }));
      if (g.short) art.append(s("rect", { x, y: y(o.load), width, height: y(planned) - y(o.load), fill: "#f3d8d0", stroke: "#a3341f", "stroke-width": 2 }));
      if (g.idle) art.append(s("rect", { x, y: y(planned), width, height: y(o.load) - y(planned), fill: "#f1ebdd", stroke: "#8d8571", "stroke-dasharray": "5 5" }));
      const top = y(Math.max(o.load, planned));
      const size = g.short || g.idle;
      art.append(s("text", { x: x + width / 2, y: top - 28, "text-anchor": "middle" }, size ? `${size}` : ""),
        s("text", { x: x + width / 2, y: top - 10, "text-anchor": "middle" }, g.short ? "short" : g.idle ? "idle" : "exact"));
    }
    art.append(s("rect", { x, y: ground, width, height: 2, fill: "#1c1b18" }));
    art.append(s("text", { x: x + width / 2, y: ground + 24, "text-anchor": "middle" }, { a: "A", b: "B", neither: "Neither" }[o.id]));
    art.append(s("text", { x: x + width / 2, y: ground + 45, "text-anchor": "middle" }, `${o.share}%`));
    x += (o.share / 100) * room;
  }
  art.append(s("line", { x1: 0, x2: room - 4, y1: y(planned), y2: y(planned), stroke: "#1c1b18", "stroke-width": 3 }));
  return art;
}

const columns: { id: Column; label: string }[] = [
  { id: "physical", label: "The megawatts to plan for" },
  { id: "financial", label: "Who owes what" },
  { id: "both", label: "Both" },
];

const playable: PlayableModule = {
  mount: (host, ctx) => openForm(host, ctx, {
    tag: "Capacity committee, one project",
    title: meta.title, sources: meta.sources,
    note: "A buyer needs one 100 MW campus and has applied at two sites. It will build at most one. The chances below are invented for a small example.",
    fields: [["Applications", "Site A, 100 MW. Site B, 100 MW."], ["Megawatts to plan for"], ["Who pays if nothing opens"]],
    begin(form) {
      const grid = form.step("The grid desk",
        h("p", {}, "By the delivery summer there is a 60% chance that A is running, a 20% chance that B is, and a 20% chance that neither is ready. How many megawatts should the grid have waiting?"));
      const figure = h("figure", {});
      grid.append(figure);
      const dial = form.range(grid, {
        label: "Megawatts to plan for", min: 0, max: 200, step: 10, value: 0,
        show: (mw) => `${mw} MW`, change: (mw) => figure.replaceChildren(chart(mw, false, form.width())),
      });
      form.sure(grid, {
        commit: "Write the number",
        done(confidence) {
          const planned = dial.value();
          dial.lock();
          form.fill("Megawatts to plan for", `${planned} MW`);
          figure.replaceChildren(chart(planned, true, form.width()), h("figcaption", {}, "Each column is as wide as its chance. Your number is the black line."));
          const bills = form.step("The same line, three summers",
            h("p", { class: "reply" }, planReply(planned)),
            h("p", {}, "The right amount depends on the rest of the system: the reliability standard, what else is available, and what a shortage costs. This sheet cannot mark your number right or wrong."),
            h("h3", {}, "The billing desk"),
            h("p", {}, "The grid got ready. Now suppose neither site opens. The buyer can be made to post security against that."));
          form.call(bills, {
            legend: "How much of the idle cost should the buyer's security cover?", commit: "Sign the agreement",
            options: [
              { id: "none" as Cover, label: "None. The capacity serves everyone, so everyone pays." },
              { id: "half" as Cover, label: "Half. Split it with other customers." },
              { id: "all" as Cover, label: "All of it. They asked for it." },
            ],
            done(cover) {
              form.fill("Who pays if nothing opens", { none: "Other customers", half: "Half each", all: "The buyer" }[cover]);
              const answers: Record<string, Column> = {};
              const sort = form.step("Two desks, one order",
                h("p", { class: cover === "none" && planned > 0 ? "reply hot" : "reply" }, billReply(planned, cover)),
                h("p", {}, `Your plan is still ${planned} MW. The chance of a campus opening is still 80%. Changing who pays for a bad forecast left the forecast alone.`),
                h("p", {}, "Two notices arrive. Which entry should each one change?"));
              const ask = (index: number, into: HTMLElement) => {
                const item = news[index]!;
                form.call(into, {
                  legend: item.text, options: columns, commit: "File it",
                  done(column) {
                    answers[item.id] = column;
                    const right = column === item.answer;
                    const reply = h("p", { class: right ? "reply" : "reply hot" }, item.replies[column]);
                    if (index + 1 < news.length) {
                      ask(index + 1, form.step("The next notice", reply));
                      return;
                    }
                    const score = sortedRight(answers);
                    const end = form.step("The form, filled in", reply,
                      h("p", {}, `You planned for ${planned} MW and called it ${sureLabel(confidence)}. You filed ${score} of 2 notices in the right column.`),
                      h("p", {}, "The household has two ordinary requests. Keep the lights on if the campus opens. Show me the agreement that puts its empty building on my bill. One number cannot answer both."));
                    form.finish(end, { planned, cover, notices: score, confidence });
                  },
                });
              };
              ask(0, sort);
            },
          });
        },
      });
    },
  }),
};
export default playable;
