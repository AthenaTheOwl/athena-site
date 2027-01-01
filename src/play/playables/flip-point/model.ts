// The siting benchmark from robust-siting-lab, benchmarks/toy_public.json. The scores are illustrative.
export type Dial = "capex" | "grid" | "water" | "silicon";
export type SiteId = "ercot-west" | "pjm-west" | "az-campus";
export interface Site { id: SiteId; name: string; capex: number; grid: number; water: number; silicon: number }
export const sites: Site[] = [
  { id: "ercot-west", name: "West Texas", capex: 8.1, grid: 0.31, water: 0.22, silicon: 0.18 },
  { id: "pjm-west", name: "Western PJM", capex: 8.6, grid: 0.18, water: 0.14, silicon: 0.24 },
  { id: "az-campus", name: "Arizona", capex: 7.9, grid: 0.35, water: 0.41, silicon: 0.16 },
];
export type Weights = Record<Dial, number>;
export const shipped: Weights = { capex: 1, grid: 2.4, water: 1.8, silicon: 1.3 };
export const dials: { id: Dial; label: string; max: number; step: number }[] = [
  { id: "capex", label: "Building cost", max: 3, step: 0.02 },
  { id: "grid", label: "Grid delay", max: 6, step: 0.02 },
  { id: "water", label: "Water shortfall", max: 6, step: 0.02 },
  { id: "silicon", label: "Chip delay", max: 15, step: 0.1 },
];
export const cost = (site: Site, w: Weights) =>
  site.capex * w.capex + site.grid * w.grid + site.water * w.water + site.silicon * w.silicon;
export const ranking = (w: Weights) => sites.map((site) => ({ site, cost: cost(site, w) })).sort((a, b) => a.cost - b.cost);
export const winner = (w: Weights) => ranking(w)[0]!.site.id;

/** The nearest value of one dial, up and down, at which the winner changes. */
export function switches(dial: Dial): { up: { at: number; to: SiteId } | null; down: { at: number; to: SiteId } | null } {
  const first = sites.find((site) => site.id === winner(shipped))!;
  let up: { at: number; to: SiteId } | null = null, down: { at: number; to: SiteId } | null = null;
  for (const other of sites) {
    if (other === first || other[dial] === first[dial]) continue;
    const at = shipped[dial] + (cost(other, shipped) - cost(first, shipped)) / (first[dial] - other[dial]);
    if (at > shipped[dial] && (!up || at < up.at)) up = { at, to: other.id };
    if (at < shipped[dial] && at >= 0 && (!down || at > down.at)) down = { at, to: other.id };
  }
  return { up, down };
}
export const change = (dial: Dial, value: number) => (value / shipped[dial] - 1) * 100;
export const nameOf = (id: SiteId) => sites.find((site) => site.id === id)!.name;

export function pickReply(pick: SiteId): string {
  return {
    "ercot-west": "The model agrees with you. West Texas has the lowest weighted cost at 9.474, and Western PJM is 1.3% behind.",
    "pjm-west": "The model puts Western PJM second, at 9.596 against 9.474 for West Texas. You are 1.3% away from being right.",
    "az-campus": "The model puts Arizona last, at 9.686 against 9.474 for West Texas. It is the cheapest to build and carries the most risk on grid and water.",
  }[pick];
}
export function flipReply(dial: Dial, value: number): string {
  const moved = change(dial, value);
  const by = Math.abs(moved) >= 200 ? `${(value / shipped[dial]).toFixed(1)} times its old weight` : `${Math.abs(moved).toFixed(0)}% ${moved > 0 ? "heavier" : "lighter"}`;
  const label = dials.find((d) => d.id === dial)!.label.toLowerCase();
  const now = nameOf(winner({ ...shipped, [dial]: value }));
  return `You made ${label} ${by}, and the verdict changed from West Texas to ${now}.`;
}
export type Stand = "defend" | "no" | "measure";
export function standReply(dial: Dial, value: number, stand: Stand): string {
  const far = Math.abs(change(dial, value));
  const size = far < 50 ? "small enough that two sensible people could differ by it" : "a long way to move a belief";
  switch (stand) {
    case "defend": return `Then your recommendation is ${nameOf(winner({ ...shipped, [dial]: value }))}, and you can say exactly why. The change is ${size}, so expect to be asked for the evidence.`;
    case "no": return `Then West Texas holds against this argument, and you can say how far someone would have to push to change it. The change is ${size}.`;
    case "measure": return "That is what the number is for. It tells you which input to go and measure before the meeting, and how precise the answer has to be.";
  }
}
