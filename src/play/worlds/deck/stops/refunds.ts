import { orders, pairScore, right } from "./refunds.model";
import { button, h, logButton, type Stop } from "./stop";

const ORDER: Record<string, string> = { "eligible-order": "Order one. No refund has been paid on it.", "prior-refund-posted": "Order two. The same order, with a refund already paid." };

const stop: Stop = {
  mount(host, ctx) {
    const score = (half: boolean) => {
      ctx.cue(half ? "error" : "choose");
      const heading = h("h3", { tabindex: -1 }, half ? `Scored as a pair, it gets ${pairScore}.` : `Zero is right. The pair scores ${pairScore}.`);
      host.replaceChildren(heading,
        h("p", {}, half
          ? "Half marks reward it for the order it got right. But it said the same thing to both, so nothing shows that it read the refund."
          : "It said the same thing to both orders, so nothing shows that it read the refund. Half marks would have hidden that."),
        h("p", {}, "A judge that approves everything would earn half marks on every pair like this. Scoring the two together is how you catch it."),
        logButton(() => ctx.log({ "Your score for the pair": half ? "half marks" : "zero", "Verdicts right": `${right} of ${orders.length}`, "Scored as a pair": pairScore })));
      heading.focus({ preventScroll: true });
    };
    host.append(
      h("p", {}, "Some answers turn on one fact. Here are two made-up refund requests that match in every way but one. The judge approved both."),
      h("table", { class: "deck-table" },
        h("thead", {}, h("tr", {}, ...["Request", "Right answer", "The judge said"].map((name) => h("th", { scope: "col" }, name)))),
        h("tbody", {}, ...orders.map((order) => h("tr", {}, h("th", { scope: "row" }, ORDER[order.id]!), h("td", {}, order.right),
          h("td", { class: order.judge === order.right ? "good" : "bad" }, `${order.judge}, ${order.judge === order.right ? "right" : "wrong"}`))))),
      h("p", {}, "What score do you give it?"),
      h("div", { class: "deck-pair" }, button("Half marks", () => score(true), "pick"), button("Zero", () => score(false), "pick")));
  },
};
export default stop;
