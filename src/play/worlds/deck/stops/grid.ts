import { highest, judgePlan, latest, months, share, type Month } from "./grid.model";
import { button, dateWords, h, logButton, number, svg, type Stop } from "./stop";

const TOP = 10_000;

/** Twelve months: what was approved as a stepped line, what was drawn as bars, the visitor's plan as a dashed line. */
function chart(planned: number, room: number): HTMLElement {
  const width = Math.max(300, Math.min(600, room)), height = 250, left = 52, right = 8, top = 14, bottom = 30;
  const band = (width - left - right) / months.length;
  const y = (mw: number) => top + (height - top - bottom) * (1 - mw / TOP);
  const root = svg("svg", { viewBox: `0 0 ${width} ${height}`, role: "img", "aria-label":
    `Chart. Approved load runs from ${number(months[0]!.approved)} to ${number(latest.approved)} megawatts. Drawn load runs from ${number(months[0]!.drawn)} to ${number(latest.drawn)}.` });
  for (const mw of [0, 2500, 5000, 7500, 10000]) {
    const label = svg("text", { x: left - 8, y: y(mw) + 4, "text-anchor": "end", class: "axis" });
    label.textContent = number(mw);
    root.append(svg("line", { x1: left, x2: width - right, y1: y(mw), y2: y(mw), class: "grid-line" }), label);
  }
  const readout = h("p", { class: "deck-readout", "aria-hidden": "true" });
  const tell = (m: Month) => { readout.textContent = `${dateWords(m.month)}: ${number(m.approved)} MW approved, ${number(m.drawn)} MW drawn (${Math.round(share(m) * 100)}%)`; };
  let line = "";
  months.forEach((m, i) => {
    const x = left + i * band;
    line += `${i ? "L" : "M"}${x} ${y(m.approved)}H${x + band}`;
    const bar = svg("rect", { x: x + 4, y: y(m.drawn), width: band - 8, height: y(0) - y(m.drawn), rx: 3, class: "drawn" });
    const hit = svg("rect", { x, y: top, width: band, height: y(0) - top, class: "hit" });
    hit.addEventListener("pointerenter", () => tell(m));
    hit.addEventListener("click", () => tell(m));
    root.append(bar, hit);
    if (i % (width < 420 ? 4 : 3) === 0 && i < months.length - 2 || i === months.length - 1) {
      const label = svg("text", { x: x + band / 2, y: height - 10, "text-anchor": "middle", class: "axis" });
      label.textContent = `${dateWords(m.month, false).slice(0, 3)} ${m.month.slice(2, 4)}`;
      root.append(label);
    }
  });
  root.append(
    svg("path", { d: line, class: "approved" }),
    svg("line", { x1: left, x2: width - right, y1: y(planned), y2: y(planned), class: "plan" }),
  );
  tell(latest);
  return h("figure", { class: "deck-chart" },
    h("ul", { class: "deck-legend" },
      h("li", { class: "approved" }, "Approved"), h("li", { class: "drawn" }, "Drawn, sum of each load's monthly peak"), h("li", { class: "plan" }, "Your plan")),
    root as unknown as HTMLElement, readout,
    h("details", {}, h("summary", {}, "The same figures as a table"),
      h("table", {}, h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Month"), h("th", { scope: "col" }, "Approved MW"), h("th", { scope: "col" }, "Drawn MW"))),
        h("tbody", {}, ...months.map((m) => h("tr", {}, h("th", { scope: "row" }, dateWords(m.month)), h("td", {}, number(m.approved)), h("td", {}, number(m.drawn))))))),
  );
}

const stop: Stop = {
  mount(host, ctx) {
    const input = h("input", { type: "range", id: "deck-plan", min: 1000, max: TOP, step: 100, value: 7000 });
    const shown = h("output", { for: "deck-plan", class: "deck-figure" });
    const show = () => { shown.textContent = `${number(Number(input.value))} MW`; input.setAttribute("aria-valuetext", shown.textContent); };
    input.addEventListener("input", show);
    show();
    const ask = h("div", {},
      h("p", {}, `New customers could draw up to ${number(latest.approved)} MW in ${dateWords(latest.month)}. Move the slider to plan how much power to set aside, then commit to see the meters.`),
      h("label", { for: "deck-plan" }, "How much power do you get ready for them?"),
      shown, input,
      button("Commit this plan", () => {
        const planned = Number(input.value), plan = judgePlan(planned);
        ctx.cue("turn");
        const seen = ctx.light(share(latest));
        const result = plan.short
          ? `You came up ${number(plan.short)} MW short.`
          : plan.spare ? `You had at least ${number(plan.spare)} MW standing idle.` : "You matched it.";
        const heading = h("h3", { tabindex: -1 }, `They drew ${number(latest.drawn)} MW. ${result}`);
        ask.replaceWith(h("div", {},
          heading,
          h("p", {}, `That is ${Math.round(share(latest) * 100)}% of what was approved.${seen ? " Look at the skyline. That fraction of the windows stayed lit." : ""} The highest month of the twelve was ${dateWords(highest.month)}, at ${number(highest.drawn)} MW.`),
          chart(planned, host.clientWidth),
          h("p", { class: "deck-limit" }, "Each load reaches its peak at its own hour, so the draw at any one moment was at most this sum. The figures cover all approved large loads, not only data centers."),
          logButton(ctx.next, () => ctx.log({ "Your plan (MW)": planned, "Approved (MW)": latest.approved, "Drawn (MW)": latest.drawn })),
        ));
        heading.focus({ preventScroll: true });
      }, "main"),
    );
    host.append(ask);
  },
};
export default stop;
