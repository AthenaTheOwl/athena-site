import meta from "../../../data/play/playables/late-furnace.json";
import type { PlayableModule } from "../../contracts";
import { h, openForm, s, type Form } from "../kit/form";
import { delay, forgetful, orders, roundReply, run, start, summary, sweater, turns, years, type Plan } from "./model";

function chart(plan: Plan, upTo: number, room: number, seen: boolean): SVGElement {
  const path = run(plan), top = Math.max(220, ...path.map((p) => p.capacity + 10)), height = 200, step = room / (years + 1);
  const y = (n: number) => height - (n / top) * (height - 20);
  const now = path[upTo]!;
  const art = s("svg", { viewBox: `0 0 ${room} ${height + 26}`, role: "img", "aria-label": `Year ${upTo + 1}. Capacity ${now.capacity}, need ${now.need}${seen ? `, ${now.coming} on its way` : ""}.` });
  for (let t = 0; t <= years; t++) {
    const p = path[t]!;
    if (t <= upTo) art.append(s("rect", { x: t * step, y: y(p.capacity), width: step - 3, height: height - y(p.capacity), fill: p.capacity < p.need ? "#8d8571" : p.capacity > p.need + 10 ? "#a3341f" : "#0b5f58" }));
    else if (seen && p.capacity > now.capacity && t < upTo + delay + 1) art.append(s("rect", { x: t * step + 1, y: y(p.capacity), width: step - 5, height: height - y(p.capacity), fill: "none", stroke: "#8d8571", "stroke-dasharray": "4 4" }));
  }
  const line = path.slice(0, upTo + 1).map((p, t) => `${t * step},${y(p.need)} ${(t + 1) * step},${y(p.need)}`).join(" ");
  art.append(s("polyline", { points: line, fill: "none", stroke: "#1c1b18", "stroke-width": 3 }), s("text", { x: 0, y: y(now.need) - 8 }, `Need ${now.need}`),
    s("text", { x: 0, y: height + 20 }, "Year 1"), s("text", { x: room, y: height + 20, "text-anchor": "end" }, `Year ${years + 1}`));
  return art;
}

function play(form: Form, seen: boolean, intro: string, done: (plan: Plan, at: HTMLElement) => void): void {
  const plan: Plan = { orders: [] };
  const figure = h("figure", {}), status = h("p", { role: "status" }), buttons = h("div", { class: "orders" });
  const section = form.step(seen ? "Second try, with the order book open" : "First try", h("p", {}, intro), figure, status, h("p", { id: seen ? "o2" : "o1" }, h("strong", {}, "How much do you order this year?")), buttons);
  const draw = () => {
    const t = plan.orders.length, finished = t >= turns, at = finished ? years : t, now = run(plan)[at]!;
    figure.replaceChildren(chart(plan, at, form.width(), seen));
    const gap = now.need - now.capacity;
    status.textContent = `Year ${at + 1}. You have ${now.capacity} and need ${now.need}. ${gap > 0 ? `Short by ${gap}.` : gap < 0 ? `Over by ${-gap}.` : "Exactly enough."}${seen ? ` Already ordered and on its way: ${now.coming}.` : ""}`;
    if (finished) { buttons.remove(); section.querySelector("p[id]")!.remove(); done(plan, section); }
  };
  for (const n of orders) form.button(buttons, n ? `Order ${n}` : "Nothing", () => { plan.orders.push(n); form.cue("step"); draw(); });
  if (seen) {
    const wear = form.button(buttons, `Buy a sweater (need ${sweater} less)`, () => { plan.sweaterAt = plan.orders.length; wear.remove(); draw(); });
    wear.className = "again";
  }
  draw();
}

const playable: PlayableModule = {
  mount: (host, ctx) => openForm(host, ctx, {
    tag: "Loop record",
    title: meta.title, sources: meta.sources,
    note: `A small invented model. Anything you order takes ${delay} years to arrive. It shows a risk and forecasts nothing.`,
    fields: [["You have", String(start)], ["You need", "100"], ["Ended the first time at"], ["Ended the second time at"]],
    begin(form) {
      play(form, false, `The room is cold. Order heat each year until it is right. You have ${turns} orders, then the last ones arrive.`, (first) => {
        const a = summary(first);
        form.fill("Ended the first time at", String(a.end));
        const between = form.step("The last order lands", h("p", { class: Math.abs(a.over) > 10 ? "reply hot" : "reply" }, roundReply(first, false)),
          h("p", {}, `Somebody who answers each year's gap and forgets what they already ordered ends at ${summary(forgetful()).end}.`));
        const again = form.button(between, "Try again and see what is on its way", () => {
          again.remove();
          play(form, true, "Same room, same delay. This time the sheet shows what you have already ordered, and there is one thing you can have at once.", (second) => {
            const b = summary(second);
            form.fill("Ended the second time at", `${b.end}, need ${b.need}`);
            const end = form.step("Two tries", h("p", { class: Math.abs(b.over) > 10 ? "reply hot" : "reply" }, roundReply(second, true)),
              h("p", {}, second.sweaterAt === undefined ? "You never bought the sweater. Using less is the one answer on this sheet that works the same year." : `You bought the sweater in year ${second.sweaterAt + 1}. It was the only thing on the sheet that worked within a year.`),
              h("p", {}, "The delay made the overshoot possible. What you did while waiting decided it. Real shortages have real prices, cancellations and rivals, which this leaves out."));
            form.finish(end, { first: a.end, second: b.end, coldYearsFirst: a.shortYears, coldYearsSecond: b.shortYears, sweater: second.sweaterAt === undefined ? "no" : "yes" });
          });
        });
      });
    },
  }),
};
export default playable;
