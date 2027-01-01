import meta from "../../../data/play/playables/settlement-rule.json";
import type { PlayableModule } from "../../contracts";
import { h, openForm, sureLabel } from "../kit/form";
import { entryReply, money, ruleReply, rules, settle, sweepReply, type Entry, type Rule } from "./model";

function split(rule: Rule, ceiling: number): HTMLElement {
  const r = settle(rule, ceiling);
  const row = (name: string, value: number) => h("div", { class: value < 0 ? "bar bad" : "bar best" }, h("span", {}, name),
    h("span", { class: "track" }, h("i", { style: `width:${Math.min(100, Math.abs(value) / 250)}%` })), h("b", {}, money(value)));
  return h("div", { class: "bars" }, row("You", r.buyer), row("Supplier", r.supplier), h("p", { class: "note" }, `${r.quantity} units. Together: ${money(r.joint)}.`));
}

const playable: PlayableModule = {
  mount: (host, ctx) => openForm(host, ctx, {
    tag: "Deal record, one order",
    title: meta.title, sources: meta.sources,
    note: "You buy parts. You need 500. The supplier can make up to 800. The dollar figures are synthetic.",
    fields: [["Price", "$50 a unit"], ["Your forecast", "500 units"], ["Supplier's ceiling", "800 units"], ["How two offers become one number"]],
    begin(form) {
      const choose = form.step("You will not agree at first",
        h("p", {}, "Each unit you need is worth $100 to you. Running short hurts and so does extra stock. The supplier makes $20 on everything it ships, so it opens high. Before you start, the two of you need a way to settle."));
      form.call(choose, {
        legend: "Which would you agree to?", sure: true, commit: "Agree to the procedure",
        options: rules.map(({ id, label }) => ({ id, label })),
        done(rule, confidence) {
          const { formal } = rules.find((r) => r.id === rule)!;
          form.fill("How two offers become one number", formal.replace(/^a /, "A "));
          const live = h("div", {}, split(rule, 800));
          const paid = form.step("The deal you got", h("p", { class: rule === "joint" ? "reply" : "reply hot" }, ruleReply[rule]),
            h("p", {}, `The lab calls this rule ${formal}.`), live,
            h("h3", {}, "Now the supplier builds a bigger factory"),
            h("p", {}, "You still need 500. Your costs are the same. Raise the most the supplier could make and watch your side."));
          const range = form.range(paid, { label: "Supplier's ceiling", min: 800, max: 1600, step: 100, value: 800, show: (n) => `${n.toLocaleString("en-US")} units`, change: (n) => live.replaceChildren(split(rule, n)) });
          const next = form.button(paid, "See what that did", () => {
            next.remove(); range.set(1600); live.replaceChildren(split(rule, 1600)); range.lock();
            const last = form.step("At 1,600 units", h("p", { class: rule === "middle" || rule === "price" ? "reply hot" : "reply" }, sweepReply(rule)),
              h("p", {}, "These are the amounts the lab books. A real buyer could walk away from a bad one, and the record would show no deal."),
              h("p", {}, "Another order is coming. The standards for agents that buy and sell set out how to talk, authorize a payment and check out. This line is not in them."));
            form.call(last, {
              legend: "What goes on the line before the first offer?", commit: "Write it in",
              options: [
                { id: "same" as Entry, label: "The rule I just used" },
                ...(rule === "joint" ? [] : [{ id: "joint" as Entry, label: "The one that finds the best total for both" }]),
                { id: "ask" as Entry, label: "Whichever rule we both agree to, by name" },
                { id: "blank" as Entry, label: "Leave it blank. Capable people will work it out" },
              ],
              done(entry) {
                const end = form.step("The record, completed", h("p", { class: entry === "blank" ? "reply hot" : "reply" }, entryReply(entry, rule)),
                  h("p", {}, `You agreed to the first procedure and called it ${sureLabel(confidence)}. All four, with nothing else changed:`),
                  h("table", { class: "four" }, h("thead", {}, h("tr", {}, ...["Rule", "You", "Supplier", "Together"].map((t) => h("th", { scope: "col" }, t)))),
                    h("tbody", {}, ...rules.map((r) => { const x = settle(r.id); return h("tr", {}, h("th", { scope: "row" }, r.formal), h("td", {}, money(x.buyer)), h("td", {}, money(x.supplier)), h("td", {}, money(x.joint))); }))));
                form.finish(end, { rule, buyer: settle(rule).buyer, buyerAt1600: settle(rule, 1600).buyer, entry, confidence: confidence ?? 0 });
              },
            });
          });
        },
      });
    },
  }),
};
export default playable;
