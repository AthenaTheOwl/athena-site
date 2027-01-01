import meta from "../../../data/play/playables/news-desk.json";
import type { PlayableModule } from "../../contracts";
import { h, openForm, sureLabel } from "../kit/form";
import { deskReply, fresh, items, score, wireReply, type Desk, type Wire } from "./model";

const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const playable: PlayableModule = {
  mount: (host, ctx) => openForm(host, ctx, {
    tag: "News desk, 3 to 9 October 2026",
    title: meta.title, sources: meta.sources,
    note: "Your issue covers one week of AI news. Eight items came in, all real, with the headlines reworded.",
    fields: [["Items on the desk", "8"], ["Running"], ["Dates checked", "0"]],
    begin(form) {
      const checked = new Set<string>();
      const desk = form.step("Run it or hold it", h("p", {}, "You are printing what happened this week."));
      const rows = new Map<string, HTMLElement>();
      form.sort(desk, {
        commit: "Send the issue", sides: [{ id: "run", label: "Run" }, { id: "hold", label: "Hold" }],
        items: items.map((item) => {
          const out = h("span", { role: "status" });
          const ask = h("button", { type: "button", class: "again small", "aria-label": `Check date: ${item.headline}` }, "Check date");
          ask.addEventListener("click", () => { checked.add(item.id); out.textContent = `First published ${day(item.date)}`; ask.remove(); form.fill("Dates checked", String(checked.size)); form.cue("turn"); }, { signal: form.signal });
          const extra = h("div", {}, ask, out);
          rows.set(item.id, extra);
          return { id: item.id, label: item.headline, extra };
        }),
        done(answers) {
          const calls = answers as Desk;
          const s = score(calls, checked);
          desk.querySelectorAll("button.small").forEach((b) => b.remove());
          form.fill("Running", String(Object.values(calls).filter((c) => c === "run").length));
          const result = form.step("The dates", h("p", { class: s.staleRun ? "reply hot" : "reply" }, deskReply(calls, checked)),
            h("table", {}, h("thead", {}, h("tr", {}, ...["Item", "First published", "You"].map((t) => h("th", { scope: "col" }, t)))),
              h("tbody", {}, ...items.map((item) => h("tr", { class: fresh(item) === (calls[item.id] === "run") ? "" : "off" },
                h("td", {}, h("a", { href: item.url }, item.headline), h("br"), h("span", { class: "quiet" }, item.note)), h("td", {}, day(item.date)), h("td", {}, calls[item.id] === "run" ? "Ran" : "Held"))))),
            h("p", {}, "A claim can be old and still true. The trouble starts when it turns up undated under a new date. In the week this desk is taken from, 85 links came in, 54 were older than the week, and 7 were kept."),
            h("h3", {}, "One more, on deadline"),
            h("p", {}, "It is a Monday in September 2008, about eleven in the morning. A page on a newspaper's site says United Airlines has filed for bankruptcy. The page carries no date. A rival may already have it."));
          form.call(result, {
            legend: "What do you do?", sure: true, commit: "Decide",
            options: [{ id: "run" as Wire, label: "Run it. This moves markets" }, { id: "hold" as Wire, label: "Hold it. It feels wrong" }, { id: "date" as Wire, label: "Find out when it was written" }],
            done(wire, confidence) {
              const end = form.step("An hour later", h("p", { class: wire === "run" ? "reply hot" : "reply" }, wireReply[wire]),
                h("p", {}, `You called that one ${sureLabel(confidence)}. By one account the index that picked the page up stamped it with the day it was found. Nobody had to lie. Ask when before you ask whether.`));
              form.finish(end, { right: s.right, oldRun: s.staleRun, datesChecked: s.checked, wire, confidence: confidence ?? 0 });
            },
          });
        },
      });
    },
  }),
};
export default playable;
