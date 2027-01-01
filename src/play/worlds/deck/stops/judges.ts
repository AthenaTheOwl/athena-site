import { agreement, BAR, marks, saved, tally, textbook, type Mark } from "./judges.model";
import { button, h, logButton, type Stop } from "./stop";

const SIGN: Record<Mark, string> = { fine: "", wrong: "×", switched: "↔", both: "×" };

const stop: Stop = {
  mount(host, ctx) {
    const first = agreement(textbook.people, textbook.judge), real = agreement(saved.people, saved.judge);
    let ruling = "";

    const pairs = (swapped: boolean) => h("div", {},
      h("div", { class: "deck-pairs", role: "img", "aria-label": swapped
        ? `100 pairs. The judge differed from people on ${tally("wrong", "both")} and changed its choice on ${tally("switched", "both")}. ${tally("both")} are on both lists.`
        : `100 pairs. The judge differed from people on ${tally("wrong", "both")}.` },
        ...marks.map((mark) => {
          const shown = swapped ? mark : mark === "both" ? "wrong" : mark === "switched" ? "fine" : mark;
          return h("span", { class: shown }, SIGN[shown]);
        })),
      h("ul", { class: "deck-legend pairs" },
        h("li", { class: "wrong" }, swapped ? `Differed from people, ${tally("wrong")}` : `Differed from people, ${tally("wrong", "both")}`),
        swapped && h("li", { class: "switched" }, `Changed with the order, ${tally("switched")}`),
        swapped && h("li", { class: "both" }, `Both, ${tally("both")}`)));

    const second = () => {
      const heading = h("h3", { tabindex: -1 }, `Now a real one. It matched people on ${real.matched} of ${real.total}.`);
      const grid = h("div", {}, pairs(false));
      const swap = button("Swap the two answers", () => {
        ctx.cue("turn");
        const after = h("h3", { tabindex: -1 }, `It changed its choice on ${tally("switched", "both")} pairs.`);
        swap.replaceWith(h("div", {}, after,
          h("p", {}, `Only the order had changed. ${tally("both")} of those were mistakes, so swapping finds them without asking a person. The other ${tally("wrong")} mistakes came out the same both ways round, and swapping cannot find those.`),
          logButton(() => ctx.log({
            "Your ruling on the first judge": ruling, "Matched people": `${real.matched} of ${real.total}`,
            "Agreement past chance": real.kappa.toFixed(3), "Changed with the order": tally("switched", "both"),
          }))));
        grid.replaceChildren(pairs(true));
        after.focus({ preventScroll: true });
      }, "main");
      host.replaceChildren(heading,
        h("p", {}, `This is GPT-4, in a saved run on ${real.total} pairs of answers from the LLMBar test set. People had picked the better answer in each pair. Measured the same way as the first judge it scores ${real.kappa.toFixed(2)}, past the bar of ${BAR}.`),
        grid, h("p", {}, "Now show it the same pairs with the two answers in the other order."), swap);
      heading.focus({ preventScroll: true });
    };

    const rule = (grade: boolean) => {
      ruling = grade ? "let it grade" : "kept it out";
      ctx.cue(grade ? "error" : "choose");
      const heading = h("h3", { tabindex: -1 }, grade ? "The test would have kept it out." : "The test keeps it out too.");
      host.replaceChildren(heading,
        h("p", {}, `Guessing with the same mix of yes and no would match on ${Math.round(first.byChance)} of ${first.total}. This judge got ${first.matched - Math.round(first.byChance)} more than that, out of ${first.total - Math.round(first.byChance)} it could have gained. That is a score of ${first.kappa.toFixed(2)}, and the bar is ${BAR}.`),
        h("p", { class: "deck-limit" }, "This first judge is a worked example with made-up labels."),
        button("Try a real judge", second, "main"));
      heading.focus({ preventScroll: true });
    };
    host.append(
      h("p", {}, `A judge is a model that marks other models' answers. This one gave ${first.total} answers a yes or a no. People marked the same ${first.total}.`),
      h("p", { class: "deck-figure" }, `${first.matched} of ${first.total} match`),
      h("p", {}, "Would you let it grade?"),
      h("div", { class: "deck-pair" }, button("Let it grade", () => rule(true), "pick"), button("Keep it out", () => rule(false), "pick")));
  },
};
export default stop;
