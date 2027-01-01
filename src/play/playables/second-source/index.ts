import meta from "../../../data/play/playables/second-source.json";
import type { PlayableModule } from "../../contracts";
import { h, openForm, sureLabel } from "../kit/form";
import { darkReply, exposed, fixReply, links, nameOf, parts, reach, vendors, type Dark, type Fix, type NodeId, type Vendor } from "./model";

const tiers = ["You sign with", "They buy from", "Who buys from"];
function board(bought: Vendor[], dark: NodeId | null): HTMLElement {
  const hit = dark ? reach(dark) : new Set<NodeId>();
  const under = new Set<NodeId>();
  const walk = (id: NodeId) => { for (const [a, b] of links) if (b === id && !under.has(a)) { under.add(a); walk(a); } };
  bought.forEach(walk);
  return h("div", { class: "board" }, ...tiers.map((title, tier) => h("div", {}, h("p", { class: "note" }, title), h("ul", {}, ...parts.filter((p) => p.tier === tier && (tier ? under.has(p.id) : bought.includes(p.id as Vendor)))
    .map((p) => h("li", { class: p.id === dark ? "dark" : hit.has(p.id) ? "hit" : "" }, h("strong", {}, p.name), h("span", {}, p.id === dark ? "stopped" : hit.has(p.id) ? `${p.does}, downstream` : p.does)))))));
}

const playable: PlayableModule = {
  mount: (host, ctx) => openForm(host, ctx, {
    tag: "Supply agreements",
    title: meta.title, sources: meta.sources,
    note: "You are buying accelerators for a data center, and the plan must survive one supplier going dark. The board shows twelve companies and platforms from a map of 87.",
    fields: [["Vendors signed"], ["Suppliers they share"], ["Your one fix"]],
    begin(form) {
      const buy = form.step("Sign until you feel safe", h("p", {}, "Each of these sells accelerators."));
      const options: { id: string; label: string; set: Vendor[] }[] = [
        { id: "one", label: "NVIDIA only", set: ["gb200"] },
        { id: "two", label: "NVIDIA and AMD", set: ["gb200", "instinct"] },
        { id: "other", label: "NVIDIA and Tenstorrent, which uses a different foundry", set: ["gb200", "tenstorrent"] },
        { id: "three", label: "All three", set: [...vendors] },
      ];
      form.call(buy, {
        legend: "Whose contracts do you sign?", sure: true, commit: "Sign", options,
        done(id, confidence) {
          const bought = options.find((o) => o.id === id)!.set;
          form.fill("Vendors signed", String(bought.length));
          const view = h("div", {}, board(bought, null));
          const walk = form.step("One tier down", h("p", {}, "These are the suppliers the map records under the contracts you signed."), view,
            h("p", {}, "One of the companies at the bottom stops shipping tomorrow."));
          form.call(walk, {
            legend: "Which one do you want to test?", commit: "Turn it off",
            options: [{ id: "ajinomoto" as Dark, label: "Ajinomoto, which makes substrate film" }, { id: "asml" as Dark, label: "ASML, which makes lithography tools" }],
            done(dark) {
              view.replaceChildren(board(bought, dark));
              const hit = exposed(bought, dark).length;
              form.fill("Suppliers they share", `${nameOf(dark)} is under ${hit} of ${bought.length}`);
              const after = form.step(`${nameOf(dark)} goes dark`, h("p", { class: hit ? "reply hot" : "reply" }, darkReply(bought, dark)), board(bought, dark),
                h("p", {}, "Downstream means exposed. Whether work stops depends on stock, on machines already installed and on which plant is hit, and the map does not hold that."));
              form.call(after, {
                legend: "You can change one thing. What is it?", commit: "Spend it",
                options: [{ id: "vendor" as Fix, label: "Sign one more accelerator vendor" }, { id: "tier" as Fix, label: `Pay to qualify a second source of ${dark === "ajinomoto" ? "film" : "tools"}` }, { id: "stock" as Fix, label: "Hold more stock" }, { id: "file" as Fix, label: "Nothing. Stop calling the second contract a backup" }],
                done(fix) {
                  form.fill("Your one fix", { vendor: "Another vendor", tier: "Another source below", stock: "Stock", file: "Filed correctly" }[fix]);
                  const end = form.step("Count again", h("p", { class: fix === "vendor" ? "reply hot" : "reply" }, fixReply(fix, bought, dark)),
                    h("p", {}, `You signed ${bought.length} ${bought.length === 1 ? "contract" : "contracts"} and called it ${sureLabel(confidence)}. On the full map, AMD's platform has 26 suppliers upstream and NVIDIA's has 27. They share 26.`));
                  form.finish(end, { vendors: bought.length, dark, exposed: hit, fix, confidence: confidence ?? 0 });
                },
              });
            },
          });
        },
      });
    },
  }),
};
export default playable;
