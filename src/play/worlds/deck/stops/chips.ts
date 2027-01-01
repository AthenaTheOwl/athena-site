import { checkedThrough, companies, links, OFFERED, rank } from "./chips.model";
import { dateWords, h, logButton, type Stop } from "./stop";

const nameOf = (id: string): string => companies.find((c) => c.id === id)!.name;

const stop: Stop = {
  mount(host, ctx) {
    const tried: string[] = [];
    const heading = h("h3", { tabindex: -1 }, "Who leads now");
    const bars = h("ol", { class: "deck-rank" });
    const said = h("p", { class: "deck-said" }, "All suppliers are on the map.");
    const draw = (removed: string | null) => {
      const list = rank(removed ? [removed] : []).slice(0, 6);
      bars.replaceChildren(...list.map(({ name, score }, i) => h("li", i ? {} : { class: "first" },
        h("span", { class: "name" }, name),
        h("span", { class: "track", "aria-hidden": "true" }, h("span", { class: "fill", style: `inline-size:${Math.max(1, score)}%` })),
        h("span", { class: "value" }, String(score)))));
      return list;
    };
    draw(null);
    const log = logButton(ctx.next, () => ctx.log({
      "Taken off the map": tried.map(nameOf).join(", "), "Changed who leads": tried.includes("tsmc") ? "TSMC" : "none tried",
    }));
    log.hidden = true;
    const options = OFFERED.map((id) => h("button", { type: "button", class: "deck-button toggle", "aria-pressed": "false", onclick: () => {
      const off = picks.get(id)!.getAttribute("aria-pressed") === "true";
      for (const pick of picks.values()) pick.setAttribute("aria-pressed", "false");
      if (off) { draw(null); said.textContent = "Everyone is back on the map."; ctx.cue("close"); return; }
      picks.get(id)!.setAttribute("aria-pressed", "true");
      if (!tried.includes(id)) tried.push(id);
      const [top, second] = draw(id);
      ctx.cue(id === "tsmc" ? "turn" : "choose");
      said.textContent = id === "tsmc"
        ? `Without TSMC the lead is a near tie: ${top!.name} ${top!.score}, ${second!.name} ${second!.score}. This is the only removal of the 89 that changes who leads.`
        : `Without ${nameOf(id)}, TSMC still leads and the next name is ${second!.name} at ${second!.score}.`;
      ctx.announce(said.textContent);
      log.hidden = false;
    } }, nameOf(id)));
    const picks = new Map(OFFERED.map((id, i) => [id as string, options[i]!]));
    host.append(
      h("p", {}, "Pick a supplier to take it off the map. The hardest company to replace ranks first. Can you change who leads?"),
      h("div", { class: "deck-options", role: "group", "aria-label": "Take one company off the map" }, ...options),
      said, heading, bars,
      h("p", { class: "deck-limit" }, `Scores compare ${companies.length} companies across ${links.length} supply ties. The leader scores 100. These scores tell us nothing about order volume. Main sources were checked through ${dateWords(checkedThrough)}.`),
      log,
    );
  },
};
export default stop;
