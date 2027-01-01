import meta from "../../../data/play/playables/eighth-module.json";
import type { PlayableModule } from "../../contracts";
import { h, openForm, s, sureLabel } from "../kit/form";
import { accounts, lineReply, orderReply, play, shiftReply, shops, type Answer, type Line, type Shop } from "./model";

const dollars = (n: number) => `${n < 0 ? "−" : "+"}$${Math.abs(n)}`;

/** Money in beside money out, drawn to one scale. */
function ledger(shop: Shop, sold: 1 | 2, end: number): HTMLElement {
  const scale = 0.9, floor = 208;
  const art = s("svg", { viewBox: "0 0 280 240", role: "img",
    "aria-label": `${shop.name}, ${sold} sold. Money in $${sold * 100}. Money out: $${shop.fixed} either way and ${sold} times $${shop.each}. Result ${dollars(end)}.` });
  const block = (x: number, from: number, amount: number, color: string, label: string, ink = "#fffdf7") => {
    const height = amount * scale;
    art.append(s("rect", { x, y: floor - from * scale - height, width: 104, height: Math.max(0, height - 2), fill: color }));
    if (height > 20) art.append(s("text", { x: x + 52, y: floor - from * scale - height / 2 + 5, "text-anchor": "middle", style: `fill:${ink};font-size:18px` }, label));
  };
  for (let i = 0; i < sold; i++) block(10, i * 100, 100, "#0b5f58", "$100");
  block(150, 0, shop.fixed, "#1c1b18", `$${shop.fixed} fixed`);
  for (let i = 0; i < sold; i++) block(150, shop.fixed + i * shop.each, shop.each, "#d9a441", `$${shop.each}`, "#1c1b18");
  art.append(s("rect", { x: 0, y: floor, width: 264, height: 2, fill: "#1c1b18" }),
    s("text", { x: 62, y: 230, "text-anchor": "middle", style: "font-size:18px" }, "In"), s("text", { x: 202, y: 230, "text-anchor": "middle", style: "font-size:18px" }, "Out"));
  return h("figure", {}, h("figcaption", {}, h("strong", {}, `${shop.name}: ${dollars(end)}`), ` after selling ${sold === 1 ? "one" : "two"}. The next item costs $${shop.each} more.`), art);
}

const playable: PlayableModule = {
  mount: (host, ctx) => openForm(host, ctx, {
    tag: "Order sheet",
    title: meta.title, sources: meta.sources,
    note: "You run a small shop. The figures here are imaginary until the last page, which uses a real company's accounts.",
    fields: [["Sold", "One item, for $100"], ["Spent", "$110"], ["Result", "−$10"], ["Second order, same price"]],
    begin(form) {
      const first = form.step("The same customer wants another",
        h("p", {}, "You lost $10 on the first one. The customer offers $100 for a second. There is room to build it in the same period, without an extra shift."));
      form.call(first, {
        legend: "What do you say?", sure: true, commit: "Answer the customer",
        options: [
          { id: "accept" as Answer, label: "Yes, build it" },
          { id: "refuse" as Answer, label: "No, I lose money on these" },
          { id: "ask" as Answer, label: "Wait. What does the next one cost me?" },
        ],
        done(answer, confidence) {
          form.fill("Second order, same price", { accept: "Yes", refuse: "No", ask: "Asked for the cost first" }[answer]);
          const reveal = form.step("There are two shops with that first sheet",
            h("p", {}, "Both sold one item for $100 and spent $110. Your answer went to both."),
            h("div", { class: "pair" }, ...shops.map((shop) => { const end = play(answer, shop); return ledger(shop, end.sold, end.result); })),
            h("p", { class: "reply" }, orderReply[answer]),
            h("p", {}, "The first item's loss was the same in both. It could not tell you which shop you were in."),
            h("h3", {}, "One catch in Shop A"),
            h("p", {}, "Suppose the second item needs an extra shift after all. How much could the shift cost before the order stops being worth taking?"));
          const shift = form.range(reveal, { label: "The shift costs", min: 0, max: 100, step: 5, value: 0, show: (n) => `$${n}`, change() {} });
          const price = form.button(reveal, "Set the limit", () => {
            price.remove();
            shift.lock();
            const guess = shift.value();
            const real = form.step("Now a real one",
              h("p", { class: guess === 50 ? "reply" : "reply hot" }, shiftReply(guess)),
              h("p", {}, `By the end of October 2026, FuelCell Energy had delivered seven fuel-cell modules toward a 30 MW order. Its accounts carry two losses of a similar size.`),
              h("table", {}, h("caption", {}, "Fiscal 2026, in millions"),
                h("tbody", {},
                  h("tr", {}, h("td", {}, "Gross loss, whole company, last quarter"), h("td", {}, `$${accounts.quarterGrossLoss}`)),
                  h("tr", {}, h("td", {}, "Charge on inventory and commitments for the order, full year"), h("td", {}, `$${accounts.charge}`)),
                  h("tr", {}, h("td", {}, "Less the offset when the seven shipped"), h("td", {}, `−$${accounts.offset}`)),
                  h("tr", {}, h("td", {}, "Net charge, full year"), h("td", {}, `$${accounts.netCharge}`)))));
            form.call(real, {
              legend: "Which line, divided by seven, tells you what the eighth module will do to the books?", commit: "Sign the sheet",
              options: [
                { id: "quarter" as Line, label: "The quarter's gross loss" },
                { id: "charge" as Line, label: "The year's net charge" },
                { id: "neither" as Line, label: "Neither of them" },
              ],
              done(line) {
                const end = form.step("The line still blank",
                  h("p", { class: line === "neither" ? "reply" : "reply hot" }, lineReply[line]),
                  h("p", {}, "To price the eighth you would ask three things. What will the next shipment fetch under the contract? What extra material, labor and scrap will it cost? How much of the reported result came from a charge already booked?"),
                  h("p", {}, `On the first sheet you ${{ accept: "said yes", refuse: "said no", ask: "asked first" }[answer]}, and called it ${sureLabel(confidence)}.`),
                  h("p", { class: "source" }, "This is about reading a cost, and says nothing about whether to own the shares."));
                form.finish(end, { order: answer, shift: guess, line, confidence: confidence ?? 0 });
              },
            });
          });
        },
      });
    },
  }),
};
export default playable;
