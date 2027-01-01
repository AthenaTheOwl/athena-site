import meta from "../../../data/play/playables/flip-point.json";
import type { PlayableModule } from "../../contracts";
import { h, openForm, sureLabel } from "../kit/form";
import { dials, flipReply, nameOf, pickReply, ranking, shipped, sites, standReply, winner, type Dial, type SiteId, type Stand } from "./model";

const playable: PlayableModule = {
  mount: (host, ctx) => openForm(host, ctx, {
    tag: "Verdict sheet, toy benchmark",
    title: meta.title, sources: meta.sources,
    note: "Three places to build a data center. The scores are a toy set made for testing a model, and they describe no real site.",
    fields: [["Your site"], ["The model's site"], ["What would reverse it"]],
    begin(form) {
      const pick = form.step("Three candidates",
        h("table", {}, h("thead", {}, h("tr", {}, ...["Site", "Cost, $bn", "Grid", "Water", "Chips"].map((t) => h("th", { scope: "col" }, t)))),
          h("tbody", {}, ...sites.map((site) => h("tr", {}, h("th", { scope: "row" }, site.name), ...[site.capex, site.grid, site.water, site.silicon].map((n) => h("td", {}, String(n))))))),
        h("p", { class: "note" }, "The last three columns are risk scores. Lower is better everywhere."));
      form.call(pick, {
        legend: "Where would you build?", sure: true, commit: "Sign the recommendation",
        options: sites.map((site) => ({ id: site.id, label: site.name })),
        done(site: SiteId, confidence) {
          form.fill("Your site", nameOf(site));
          form.fill("The model's site", "West Texas");
          const board = h("div", { class: "bars" });
          const verdict = h("p", { role: "status" });
          const turn = form.step("The model's verdict", h("p", { class: "reply" }, pickReply(site)),
            h("p", {}, "The model multiplies each column by a weight somebody chose by hand, then adds them up. Move one weight until the winner changes. Starting a second dial puts the first one back."),
            board, verdict);
          const inputs: Partial<Record<Dial, { reset(): void }>> = {};
          let active: Dial | null = null, value = 0;
          const draw = () => {
            const weights = active ? { ...shipped, [active]: value } : shipped;
            const ranked = ranking(weights), low = ranked[0]!.cost, high = ranked[2]!.cost;
            board.replaceChildren(...sites.map((s) => {
              const c = ranked.find((r) => r.site === s)!.cost, best = s === ranked[0]!.site;
              return h("div", { class: best ? "bar best" : "bar" }, h("span", {}, s.name),
                h("span", { class: "track" }, h("i", { style: `width:${high === low ? 0 : Math.max(1, ((c - low) / (high - low)) * 100)}%` })),
                h("b", {}, best ? "lowest" : `+${((c / low - 1) * 100).toFixed(1)}%`));
            }));
            const flipped = winner(weights) !== "ercot-west";
            verdict.textContent = flipped ? `${nameOf(winner(weights))} now wins.` : "West Texas still wins.";
            stop.disabled = !flipped;
          };
          const stop = h("button", { type: "button", class: "commit", disabled: true }, "Stop here");
          for (const dial of dials) {
            const range = form.range(turn, { label: dial.label, min: 0, max: dial.max, step: dial.step, value: shipped[dial.id],
              show: (n) => n.toFixed(2), change: (n) => {
                if (!inputs[dial.id]) return;
                for (const other of dials) if (other.id !== dial.id) inputs[other.id]?.reset();
                active = dial.id; value = n; draw();
              } });
            inputs[dial.id] = { reset: () => range.set(shipped[dial.id]) };
          }
          turn.append(stop);
          draw();
          stop.addEventListener("click", () => {
            const dial = active!, at = value;
            stop.remove();
            turn.querySelectorAll("input").forEach((input) => { input.disabled = true; });
            form.cue("turn");
            form.fill("What would reverse it", `${dials.find((d) => d.id === dial)!.label} at ${at.toFixed(2)}, ${at > shipped[dial] ? "up" : "down"} from ${shipped[dial]}`);
            const ask = form.step("The missing line", h("p", { class: "reply" }, flipReply(dial, at)),
              h("p", {}, "That distance was nowhere on the sheet you signed. Now a colleague says the weight should be exactly where you left it."));
            form.call(ask, {
              legend: "What do you say?", commit: "Answer",
              options: [{ id: "defend" as Stand, label: "I would defend the new weight" }, { id: "no" as Stand, label: "No, that is too far to move it" }, { id: "measure" as Stand, label: "Neither yet. Go and measure that one" }],
              done(stand) {
                const end = form.step("The sheet, with its last line", h("p", { class: "reply" }, standReply(dial, at, stand)),
                  h("p", {}, `You first signed for ${nameOf(site)} and called it ${sureLabel(confidence)}. "The model says West Texas" ends a conversation. "West Texas, unless you believe this" starts the right one.`),
                  h("p", {}, "With every other weight left alone, grid delay flips the verdict at 3.34, building cost below 0.76, water at 1.85 times its weight, and chip delay only past nine times."));
                form.finish(end, { site, dial, weight: Number(at.toFixed(2)), stand, confidence: confidence ?? 0 });
              },
            });
          }, { signal: form.signal });
        },
      });
    },
  }),
};
export default playable;
