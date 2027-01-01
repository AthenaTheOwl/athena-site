// Twelve nodes and their links, copied from chip-supply-chain-map at 73feb33 (87 nodes, 205 edges).
export type NodeId = "gb200" | "instinct" | "tenstorrent" | "tsmc" | "samsung" | "ibiden" | "unimicron" | "shinko" | "hynix" | "micron" | "ajinomoto" | "asml";
export interface Part { id: NodeId; name: string; does: string; tier: 0 | 1 | 2 }
export const parts: Part[] = [
  { id: "gb200", name: "NVIDIA GB200", does: "accelerator", tier: 0 },
  { id: "instinct", name: "AMD Instinct", does: "accelerator", tier: 0 },
  { id: "tenstorrent", name: "Tenstorrent", does: "accelerator", tier: 0 },
  { id: "tsmc", name: "TSMC", does: "foundry", tier: 1 },
  { id: "samsung", name: "Samsung Foundry", does: "foundry", tier: 1 },
  { id: "ibiden", name: "Ibiden", does: "substrate", tier: 1 },
  { id: "unimicron", name: "Unimicron", does: "substrate", tier: 1 },
  { id: "shinko", name: "Shinko", does: "substrate", tier: 1 },
  { id: "hynix", name: "SK hynix", does: "memory", tier: 1 },
  { id: "micron", name: "Micron", does: "memory", tier: 1 },
  { id: "ajinomoto", name: "Ajinomoto", does: "substrate film", tier: 2 },
  { id: "asml", name: "ASML", does: "lithography tools", tier: 2 },
];
/** Supplier first, customer second. */
export const links: [NodeId, NodeId][] = [
  ["tsmc", "gb200"], ["tsmc", "instinct"], ["samsung", "tenstorrent"],
  ["ibiden", "gb200"], ["ibiden", "instinct"], ["ibiden", "tsmc"], ["unimicron", "gb200"], ["unimicron", "instinct"], ["shinko", "gb200"],
  ["hynix", "gb200"], ["hynix", "instinct"], ["micron", "gb200"], ["micron", "instinct"],
  ["ajinomoto", "ibiden"], ["ajinomoto", "unimicron"], ["ajinomoto", "shinko"],
  ["asml", "tsmc"], ["asml", "samsung"], ["asml", "hynix"], ["asml", "micron"],
];
/** Everything downstream of one node, as the map records it. */
export function reach(from: NodeId): Set<NodeId> {
  const out = new Set<NodeId>();
  const walk = (id: NodeId) => { for (const [a, b] of links) if (a === id && !out.has(b)) { out.add(b); walk(b); } };
  walk(from);
  return out;
}
export type Vendor = "gb200" | "instinct" | "tenstorrent";
export const vendors: Vendor[] = ["gb200", "instinct", "tenstorrent"];
export const nameOf = (id: NodeId) => parts.find((p) => p.id === id)!.name;
const list = (ids: NodeId[]) => ids.map(nameOf).join(ids.length === 2 ? " and " : ", ").replace(/, ([^,]*)$/, " and $1");

export type Dark = "ajinomoto" | "asml";
export function exposed(bought: Vendor[], dark: Dark) { const hit = reach(dark); return bought.filter((v) => hit.has(v)); }
export function darkReply(bought: Vendor[], dark: Dark): string {
  const hit = exposed(bought, dark), clear = bought.filter((v) => !hit.includes(v));
  const what = dark === "ajinomoto" ? "the film inside every substrate on this board" : "the machines both foundries and both memory makers depend on";
  if (!clear.length) return `${nameOf(dark)} makes ${what}. ${bought.length === 1 ? `Your one vendor, ${list(hit)}, is` : `All ${bought.length} of your vendors, ${list(hit)}, are`} downstream of it. ${bought.length > 1 ? "You signed more contracts and kept the same risk." : ""}`.trim();
  if (!hit.length) return `${nameOf(dark)} makes ${what}. Nothing you bought is recorded downstream of it. ${list(clear)} has few suppliers written on this map, and a missing line is no proof that it is independent.`;
  return `${nameOf(dark)} makes ${what}. ${list(hit)} ${hit.length === 1 ? "is" : "are"} downstream. ${list(clear)} is not recorded there, though the map holds few of its suppliers, and a missing line is no proof.`;
}
export type Fix = "vendor" | "tier" | "stock" | "file";
export function fixReply(fix: Fix, bought: Vendor[], dark: Dark): string {
  const thing = dark === "ajinomoto" ? "film" : "lithography tools";
  switch (fix) {
    case "vendor": {
      const next = vendors.find((v) => !bought.includes(v));
      if (!next) return "You already had every vendor on the board. Another logo at the top leaves the tier underneath as it was.";
      return reach(dark).has(next) ? `You added ${nameOf(next)}. It sits downstream of ${nameOf(dark)} too, so the same outage reaches it. You gained a bargaining chip and no second supply.`
        : `You added ${nameOf(next)}. The map records no route from ${nameOf(dark)} to it, which is worth checking and is no proof. Only its foundry and that foundry's suppliers are on the map.`;
    }
    case "tier": return `This is the tier that failed. A second source of ${thing} helps every vendor above it at once. It is also slow and hard to qualify, so it has to start before the outage.`;
    case "stock": return dark === "ajinomoto" ? "Stock buys time in weeks or months, and film can be stored. It covers a fire at one plant. It does not cover a supplier that stays gone." : "Installed machines keep running for a while without new ones, so spare parts and service matter more here than stock. It buys time and leaves the single source where it was.";
    case "file": return "Honest. Keep the extra vendors for price, choice and the option to walk away, which they do give you. Take them out of the plan for an outage.";
  }
}
