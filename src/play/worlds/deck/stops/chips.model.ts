import data from "../data/chips.json";

// A port of the chokepoint score in chip-supply-chain-map, src/lib/scoring.ts, with no scenario switched on.
// Taking a company off the map is added here. The test holds scores produced by the original code.

export interface Company { id: string; name: string; type: string; subtype: string; country: string }
export interface Ranked { id: string; name: string; score: number }
export const companies: Company[] = data.nodes.map(([id, name, type, subtype, country]) =>
  ({ id: id!, name: name!, type: type!, subtype: subtype!, country: country! }));
export const links = data.links as [number, number][];
export const checkedThrough: string = data.checkedThrough;

const LEAD_MONTHS: Record<string, number> = {
  foundry: 30, fabless: 12, "eda-ip": 18, equipment: 24, materials: 12, substrates: 14,
  memory: 20, "osat-packaging": 12, hyperscaler: 8, "auto-industrial": 10,
};
// Some companies carry their own lead time in the original.
const LEAD_BY_ID: Record<string, number> = {
  asml: 30, tsmc: 36, "samsung-foundry": 36, "intel-foundry": 36, ibiden: 18, unimicron: 18, shinko: 18,
};

/** How often each company sits on a shortest path between two others, scaled so the top one is 1. */
function centrality(near: Map<string, Set<string>>): Map<string, number> {
  const ids = [...near.keys()];
  const total = new Map(ids.map((id) => [id, 0]));
  for (const source of ids) {
    const order: string[] = [];
    const before = new Map<string, string[]>(ids.map((id) => [id, []]));
    const paths = new Map(ids.map((id) => [id, 0]));
    const depth = new Map([[source, 0]]);
    const queue = [source];
    paths.set(source, 1);
    for (let i = 0; i < queue.length; i += 1) {
      const at = queue[i]!;
      order.push(at);
      for (const next of near.get(at)!) {
        if (!depth.has(next)) { depth.set(next, depth.get(at)! + 1); queue.push(next); }
        if (depth.get(next) === depth.get(at)! + 1) {
          paths.set(next, paths.get(next)! + paths.get(at)!);
          before.get(next)!.push(at);
        }
      }
    }
    const load = new Map(ids.map((id) => [id, 0]));
    for (const at of order.reverse()) {
      for (const prior of before.get(at)!) {
        load.set(prior, load.get(prior)! + (paths.get(prior)! / paths.get(at)!) * (1 + load.get(at)!));
      }
      if (at !== source) total.set(at, total.get(at)! + load.get(at)!);
    }
  }
  const top = Math.max(...total.values(), 1);
  return new Map([...total].map(([id, value]) => [id, value / top]));
}

/** Every company by chokepoint score, highest first. The top score always reads 100. */
export function rank(removed: readonly string[] = []): Ranked[] {
  const gone = new Set(removed);
  const list = companies.filter((c) => !gone.has(c.id));
  const near = new Map(list.map((c) => [c.id, new Set<string>()]));
  for (const [a, b] of links) {
    const from = companies[a]!.id, to = companies[b]!.id;
    if (gone.has(from) || gone.has(to)) continue;
    near.get(from)!.add(to);
    near.get(to)!.add(from);
  }
  const central = centrality(near);
  const raw = list.map((company) => {
    const sameType = list.filter((c) => c.type === company.type);
    const peers = sameType.length < 8 ? sameType : sameType.filter((c) => c.subtype === company.subtype);
    const countries = new Map<string, number>();
    for (const peer of peers) countries.set(peer.country, (countries.get(peer.country) ?? 0) + 1);
    const concentration = 1 + Math.max(...countries.values(), 1) / Math.max(peers.length, 1);
    const exact = sameType.filter((c) => c.id !== company.id && c.subtype === company.subtype).length;
    const alternatives = exact || sameType.length - 1;
    const months = LEAD_BY_ID[company.id] ?? LEAD_MONTHS[company.type]!;
    return { company, value: central.get(company.id)! * concentration * (1 / (1 + Math.log(1 + alternatives))) * (1 + months / 12) };
  });
  const top = Math.max(...raw.map((r) => r.value), 1);
  return raw
    .map(({ company, value }) => ({ id: company.id, name: company.name, score: Math.round((value / top) * 100) }))
    .sort((a, b) => b.score - a.score);
}

/** The companies the visitor can take off the map. */
export const OFFERED = ["asml", "tsmc", "nvidia", "sk-hynix", "samsung-foundry", "globalfoundries", "micron", "kla"] as const;
