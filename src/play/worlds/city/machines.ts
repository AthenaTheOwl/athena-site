// What each machine says and how it looks while it runs. The sums are in model.ts.
import deliveryData from "./data/delivery.json";
import feeData from "./data/fee.json";
import fitData from "./data/fit.json";
import warehouseData from "./data/warehouses.json";
import { box, clamp, dot, gear, INK, lerp, line, smooth, TEXT, words, type G } from "./brass";
import { travel, turning } from "./motion";
import {
  delivery, fee, FEE_FLIP, fit, judgeDelivery, judgeFee, judgeFit, judgeWarehouses, SHARE_STEP, shareDecides, SITE_COUNT, warehouses,
  type DeliveryCall, type DeliveryRun, type FeeCall, type FeeRun, type FitCall, type FitRun, type Outcome, type WarehouseCall, type WarehouseRun,
} from "./model";
import type { Figures } from "../../contracts";

export type Values = Record<string, number>;
export type Control =
  | { kind: "dial"; id: string; label: string; min: number; max: number; step: number; start: number; show(v: number): string }
  | { kind: "pick"; id: string; label: string; options: string[]; start: number }
  | { kind: "sites"; id: string; label: string; count: number; start: number };
export interface Verdict { outcome: Outcome; reply: string }
/** Size in page pixels, seconds running, how far the run has got, and whether the call has been made. */
export interface Frame { w: number; h: number; beat: number; run: number; told: number }
export interface Machine {
  id: string; controls: Control[];
  reading(v: Values): string;
  judge(v: Values, call: string): Verdict;
  figures(v: Values): Figures;
  draw(g: G, v: Values, f: Frame): void;
}
function machine<R>(m: Omit<Machine, "reading" | "judge" | "figures" | "draw"> & {
  run(v: Values): R; reading(r: R): string; judge(r: R, call: string): Verdict; figures(r: R): Figures; draw(g: G, r: R, f: Frame): void;
}): Machine {
  return { id: m.id, controls: m.controls, reading: (v) => m.reading(m.run(v)), judge: (v, c) => m.judge(m.run(v), c), figures: (v) => m.figures(m.run(v)), draw: (g, v, f) => m.draw(g, m.run(v), f) };
}

export const usd = (v: number) => `${v < 0 ? "-" : ""}$${Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const sitesIn = (open: number) => Array.from({ length: SITE_COUNT }, (_, i) => i).filter((i) => open & (1 << i));
const siteNames = (open: number) => { const n = sitesIn(open).map((i) => i + 1); return n.length === 1 ? `site ${n[0]}` : `sites ${n.slice(0, -1).join(", ")} and ${n.at(-1)}`; };

// Door 17
const shortfall = machine<FeeRun>({
  id: "shortfall-fee",
  controls: [
    { kind: "dial", id: "fee", label: "Fee for each missing unit", min: 0, max: 100, step: 1, start: 35, show: usd },
    { kind: "dial", id: "minimum", label: "Units promised", min: 310, max: 400, step: 10, start: 350, show: (v) => `${v} units` },
  ],
  run: (v) => fee(v.fee, v.minimum),
  reading: (r) => `The buyer ordered ${r.chosen.quantity} and paid ${r.chosen.payment ? `${usd(r.chosen.payment)} in fees` : "no fee"}. After costs the buyer keeps ${usd(r.chosen.buyer)} and the supplier keeps ${usd(r.chosen.supplier)}.`,
  judge(r, call) {
    const outcome = judgeFee(r, call as FeeCall), extra = r.minimum - feeData.demand;
    if (r.tie) return { outcome, reply: `You found the turning point. At ${usd(FEE_FLIP)} the buyer does equally well with ${r.small.quantity} or ${r.full.quantity}. One dollar less and the pair keeps ${usd(r.small.joint)}. One dollar more and it keeps ${usd(r.full.joint)}.` };
    const flippedFacts = `The buyer took ${extra} units nobody needs, because buying and storing one costs ${usd(FEE_FLIP)} and missing one costs ${usd(r.fee)}. Together they keep ${usd(r.chosen.joint)}, which is ${usd(r.lost)} less than they could.`;
    const better = `Any fee from ${usd(r.betterFrom)} to ${usd(r.betterTo)} leaves each of them better off than this.`;
    const calmFacts = `Together they keep ${usd(r.chosen.joint)}, the most this deal can give. The ${usd(r.chosen.payment)} fee left one pocket and entered the other.`;
    const reply: Record<FeeCall, string> = r.flipped
      ? { "both-lose": `Yes. ${flippedFacts} ${better}`, "moves-money": `No money moved here. ${flippedFacts} ${better}`, protects: `The supplier never received this fee. At ${usd(r.betterTo)} the supplier would keep ${usd(fee(r.betterTo, r.minimum).chosen.supplier)}. Here it keeps ${usd(r.chosen.supplier)}. ${better}` }
      : { "moves-money": `Yes. ${calmFacts} That holds until the fee passes ${usd(FEE_FLIP)}. Try the other side of it.`, "both-lose": `Not at this fee. ${calmFacts} A lower fee would only hand the buyer some of it back.`, protects: `So far it does. Each extra dollar brings the supplier ${usd(extra)}. That stops past ${usd(FEE_FLIP)}, where the supplier falls to ${usd(r.full.supplier)}. Turn the dial and see.` };
    return { outcome, reply: reply[call as FeeCall] };
  },
  figures: (r) => ({ fee: r.fee, promised: r.minimum, ordered: r.chosen.quantity, buyer: r.chosen.buyer, supplier: r.chosen.supplier, together: r.chosen.joint }),
  draw(g, r, f) {
    const extra = (r.minimum - feeData.demand) / 10, small = f.w < 560, size = Math.min(22, (f.w - 32) / 22 - 4), shown = Math.floor(f.run * 40);
    const left = (f.w - 20 * (size + 4)) / 2;
    words(g, small ? "Each crate is 10 units" : "Each crate is 10 units. Red ones are units nobody needs, rings are units not bought.", f.w / 2, 26, 16, "#cfe3d6");
    for (let i = 0; i < 30 + extra; i++) {
      const x = left + (i % 20) * (size + 4), y = 42 + Math.floor(i / 20) * (size + 4), spare = i >= 30;
      if (f.run && i >= shown) continue;
      if (!spare) box(g, x, y, size, size, 3, INK.brass);
      else if (f.run && r.flipped) box(g, x, y, size, size, 3, "#e2505f");
      else { box(g, x + 1, y + 1, size - 2, size - 2, 3); g.strokeStyle = INK.rose; g.lineWidth = 2; g.stroke(); }
    }
    const R = Math.min(78, f.w * 0.17, f.h * 0.2), y = f.h * 0.6;
    const a = turning(travel(f.beat, !f.run ? "stopped" : r.flipped ? "slips" : "smooth"), 20, 2);
    const gap = r.flipped && f.run ? 12 * smooth(f.run) : 0, dx = R * 1.04 + gap / 2;
    gear(g, f.w / 2 - dx, y, R, 20, a, INK.copper, "#4a1f18", 6);
    gear(g, f.w / 2 + dx, y, R, 20, -a + Math.PI / 20, "#3e8c7e", "#0c3a40", 6);
    if (f.run && !r.flipped && !r.tie) for (let i = 0; i < 4; i++) dot(g, lerp(f.w / 2 - dx, f.w / 2 + dx, (f.beat / 4 + i / 4) % 1), y - R - 14, 6, INK.brass);
    const keeps = f.run >= 1, yText = y + R + 34;
    words(g, keeps ? `Buyer ${usd(r.chosen.buyer)}` : "Buyer", f.w / 2 - Math.max(dx, 84), yText, 18); words(g, keeps ? `Supplier ${usd(r.chosen.supplier)}` : "Supplier", f.w / 2 + Math.max(dx, 84), yText, 18);
    if (f.told) words(g, `Together ${usd(r.chosen.joint)}${r.lost ? `, ${usd(r.lost)} lost` : ""}`, f.w / 2, yText + 28, 20, r.lost ? "#ffb3a6" : INK.mint);
  },
});

// Door 04
type Node = (typeof deliveryData.nodes)[number];
const nodes = new Map<string, Node>(deliveryData.nodes.map((n) => [n.id, n]));
const flowsOf = (share: number) => deliveryData.rows[share / SHARE_STEP].flows as [string, string, number][];
/** Places some plan uses. The case lists two more suppliers that no plan calls on. */
const used = new Set(deliveryData.rows.flatMap((row) => row.flows.flatMap(([a, b]) => [a, b])));
const baseFlows = deliveryData.baseFlows as [string, string, number][];
const span = (pick: (n: Node) => number) => { const all = deliveryData.nodes.map(pick); return [Math.min(...all), Math.max(...all)]; };
const [west, east] = span((n) => n.lon), [south, north] = span((n) => n.lat);
const granary = machine<DeliveryRun>({
  id: "delivery-plan",
  controls: [
    { kind: "dial", id: "share", label: "Fuel's share of freight cost", min: 0, max: 100, step: SHARE_STEP, start: 50, show: (v) => `${v}%` },
    { kind: "dial", id: "days", label: "How long these prices last", min: 1, max: 30, step: 1, start: 7, show: (v) => plural(v, "day") },
  ],
  run: (v) => delivery(v.share, v.days),
  reading: (r) => `Everyone is fed either way. Keeping the plan costs ${usd(r.keep)} a day. A new plan costs ${usd(r.replan)} a day, plus ${usd(r.switchCost)} once to change over. The prices last ${plural(r.days, "day")}.`,
  judge(r, call) {
    const sums = r.saving <= 0
      ? "At this fuel share the old plan is still the cheapest one there is, so a new plan saves nothing."
      : `A new plan saves ${usd(r.saving)} a day and needs ${plural(r.breakEven!, "day")} to earn back ${usd(r.switchCost)}. Over ${plural(r.days, "day")} you would end ${usd(Math.abs(r.net))} ${r.pays ? "ahead" : "behind"}.`;
    const turn = r.paysFrom === null ? `Over ${plural(r.days, "day")} no fuel share makes a change pay.` : `Over ${plural(r.days, "day")}, a change starts to pay at a ${r.paysFrom}% fuel share.`;
    const near = shareDecides(r), close = near ? " You are close enough to that point that a better fuel figure could reverse the answer." : "";
    const outcome = judgeDelivery(r, call as DeliveryCall);
    const reply: Record<DeliveryCall, string> = {
      keep: r.pays ? `That costs you money. ${sums}${close}` : `Yes, keep it. ${sums} ${turn}${close}`,
      change: r.pays ? `Yes, change it. ${sums} The new plan moves one thing: more of Ar Raqqa's food comes from Gaziantep and less from Aleppo.${close}` : `It would not pay. ${sums} ${turn}${close}`,
      measure: near ? `Good call. ${turn} You set ${r.share}%, and ten points would reverse the answer. ${sums}` : `It would not change anything here. ${turn} You set ${r.share}%, and ten points either way gives the same answer. ${sums}`,
    };
    return { outcome, reply: reply[call as DeliveryCall] };
  },
  figures: (r) => ({ fuelShare: r.share, days: r.days, keepPerDay: r.keep, newPlanPerDay: r.replan, net: r.net }),
  draw(g, r, f) {
    const top = 42, bottom = f.h - 86, pad = f.w < 560 ? 56 : 100;
    const wide = Math.min(f.w - pad * 2, (bottom - top) * 1.45), x0 = (f.w - wide) / 2;
    const at = (id: string) => { const n = nodes.get(id)!; return [x0 + ((n.lon - west) / (east - west)) * wide, bottom - ((n.lat - south) / (north - south)) * (bottom - top)]; };
    box(g, 12, 10, f.w - 24, f.h - 68, 18, "#c9b98a"); box(g, 18, 16, f.w - 36, f.h - 80, 14, "#a9bf86");
    const fresh = f.run > 0 ? flowsOf(r.share) : baseFlows;
    for (const [a, b, tons] of fresh) {
      const before = baseFlows.find((o) => o[0] === a && o[1] === b)?.[2] ?? 0, moved = Math.abs(tons - before) > 0.05;
      const p = at(a), q = at(b);
      line(g, [p, q], "#6b5a3a", 3 + tons * 1.7); line(g, [p, q], moved ? INK.ox : INK.milk, 1 + tons * 1.7);
      if (f.run) { const t = (f.beat / 4 + tons) % 1; box(g, lerp(p[0], q[0], t) - 7, lerp(p[1], q[1], t) - 6, 14, 10, 3, "#7a2f3b"); }
    }
    for (const n of deliveryData.nodes) {
      if (!used.has(n.id)) continue;
      const [x, y] = at(n.id);
      if (n.people) { box(g, x - 8, y - 8, 16, 16, 3, INK.ox); } else dot(g, x, y, 8, INK.enamel);
      const name = n.id.replaceAll("_", " ");
      if (f.w > 560 || ["Aleppo", "Gaziantep", "Ar Raqqa", "Damascus", "Beirut", "Amman"].includes(n.id)) { const left = ["Aleppo", "Gaziantep", "Hama", "Homs", "Idleb"].includes(n.id); g.font = `16px ${TEXT}`; const wide = g.measureText(name).width, tx = left ? x - 13 - wide : x + 13, drop = n.id === "Beirut" ? 14 : n.id === "Aleppo" && f.w < 560 ? -13 : 0; box(g, tx - 2, y - 9 + drop, wide + 4, 19, 4, "#a9bf86cc"); words(g, name, tx, y + 5 + drop, 16, "#2c1830", "left"); }
    }
    // One lamp for each day. They light once the new plan has paid for the change.
    const size = Math.min(20, (f.w - 40) / 30 - 3), left = (f.w - r.days * (size + 3)) / 2, lit = f.run * r.days;
    for (let i = 0; i < r.days; i++) box(g, left + i * (size + 3), f.h - 52, size, size, 4, i >= lit ? "#14504f" : r.breakEven !== null && i >= r.breakEven ? INK.mint : INK.ox);
    words(g, f.w < 560 ? "Green days: the change has paid" : "One lamp a day. Green means the change has paid for itself. The map is not to scale.", f.w / 2, f.h - 12, 16, "#cfe3d6");
  },
});

// Door 06
const depots = machine<WarehouseRun>({
  id: "warehouses",
  controls: [
    { kind: "sites", id: "open", label: "Open these sites", count: SITE_COUNT, start: 0b01001000 },
    { kind: "dial", id: "share", label: "How much of the rise arrives", min: 0, max: 100, step: 1, start: 20, show: (v) => `${v}% of it` },
  ],
  run: (v) => warehouses(v.open, v.share),
  reading: (r) => `${r.count === 1 ? "One site holds" : `${r.count} sites hold`} ${r.room.toFixed(2)} units. Customers need 30.30 today${r.shortToday ? `, so ${r.shortToday.toFixed(2)} already go unserved` : `, and serving them costs ${r.cost.toFixed(2)}`}. Loaded imports rose 22.35%, and ${r.share}% of that is on its way to you.`,
  judge(r, call) {
    const outcome = judgeWarehouses(r, call as WarehouseCall);
    const need = `Demand reaches ${r.demand.toFixed(2)} and you have room for ${r.room.toFixed(2)}.`;
    const best = r.open === r.cheapest.open ? "No cheaper set of sites holds this much." : `The cheapest plan that holds is ${siteNames(r.cheapest.open)}, at ${r.cheapest.cost.toFixed(2)}.`;
    const spare = `Yours costs ${r.cost.toFixed(2)}.`;
    const reply: Record<WarehouseCall, string> = r.unserved > 0
      ? { short: `Yes. ${need} ${r.unserved.toFixed(2)} units go unserved. ${best}`, holds: `It runs out. ${need} ${r.unserved.toFixed(2)} units go unserved. ${best}`, "too-much": `There is no spare room here. ${need} ${r.unserved.toFixed(2)} units go unserved. ${best}` }
      : r.overbuilt
        ? { "too-much": `Yes. ${need} Fewer sites would do. ${best} ${spare}`, holds: `It holds, but it is larger than it needs to be. ${need} ${best} ${spare}`, short: `Nobody goes without. ${need} Fewer sites would do. ${best} ${spare}` }
        : { holds: `Yes. ${need} No plan with fewer sites would hold. ${best}${r.open === r.cheapest.open ? "" : ` ${spare}`}`, short: `Everyone is served. ${need} ${best}`, "too-much": `Take one site away and someone goes without. ${need} ${best}` };
    return { outcome, reply: reply[call as WarehouseCall] };
  },
  figures: (r) => ({ sites: sitesIn(r.open).map((i) => i + 1).join(" "), arrives: r.share, room: +r.room.toFixed(2), demand: +r.demand.toFixed(2), unserved: +r.unserved.toFixed(2), cost: r.cost }),
  draw(g, r, f) {
    const small = f.w < 560, gauge = small ? 0 : 150, side = small ? Math.min(f.h - 84, f.w - 24) : Math.min(f.h - 30, f.w - gauge - 40), x0 = small ? (f.w - side) / 2 : Math.max(12, (f.w - gauge - side) / 2 - 10), y0 = small ? 10 : (f.h - side) / 2, roof = small ? 0.75 : 1;
    const at = ([x, y]: number[]) => [x0 + 18 + x * (side - 36), y0 + 18 + (1 - y) * (side - 36)];
    box(g, x0, y0, side, side, 16, "#c9b98a"); box(g, x0 + 6, y0 + 6, side - 12, side - 12, 12, "#a9bf86");
    const reach = smooth(f.run), short = f.told * r.unserved;
    // Sites that stand almost on top of each other are nudged apart so both can be read.
    const spots = warehouseData.sites.map((s) => at(s)), gap = small ? 25 : 34;
    for (let n = 0; n < 8; n++) spots.forEach((p, i) => spots.forEach((q, j) => { const dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy) || 1, push = (gap - d) / 2; if (j > i && push > 0) { p[0] -= (dx / d) * push; p[1] -= (dy / d) * push; q[0] += (dx / d) * push; q[1] += (dy / d) * push; } }));
    warehouseData.customers.forEach((c, i) => {
      const site = r.serves[i], p = at(c);
      if (site !== null) { const q = spots[site]; line(g, [q, [lerp(q[0], p[0], reach), lerp(q[1], p[1], reach)]], "#f7efd8", 2); if (f.run && i % 2) { const t = (f.beat / 4 + i / 30) % 1; if (t < reach) dot(g, lerp(q[0], p[0], t), lerp(q[1], p[1], t), 3.5, "#7a2f3b"); } }
      dot(g, p[0], p[1], small ? 4.5 : 6, site === null ? INK.ox : "#4a5d3a");
    });
    spots.forEach(([x, y], i) => {
      const open = !!(r.open & (1 << i));
      g.fillStyle = open ? "#b0533f" : "#7d8a68"; g.beginPath(); for (const [dx, dy] of [[-15, 13], [-15, -7], [0, -20], [15, -7], [15, 13]]) g.lineTo(x + dx * roof, y + dy * roof); g.fill();
      words(g, String(i + 1), x, y + 9 * roof, 16, "#fff");
    });
    // The tank shows room against need. The rise arrives after the call.
    if (small) {
      const need = lerp(warehouseData.demand, r.demand, smooth(f.told)), full = Math.max(r.room, 38) * 1.05, X = (v: number) => 16 + (v / full) * (f.w - 32), y = f.h - 60;
      box(g, 12, y - 4, f.w - 24, 28, 6, INK.brass); box(g, 16, y, f.w - 32, 20, 4, "#0a2c2e");
      g.fillStyle = "#3e8c7e"; g.fillRect(16, y, X(Math.min(need, r.room)) - 16, 20);
      if (need > r.room) { g.fillStyle = "#e2505f"; g.fillRect(X(r.room), y, X(need) - X(r.room), 20); }
      line(g, [[X(r.room), y - 8], [X(r.room), y + 28]], INK.milk, 4);
      words(g, `need ${need.toFixed(1)}`, 16, f.h - 12, 16, INK.milk, "left"); words(g, `room ${r.room.toFixed(1)}`, f.w - 16, f.h - 12, 16, INK.milk, "right");
      return;
    }
    const tx = x0 + side + 24, tw = gauge - 34, full = Math.max(r.room, 38) * 1.05, h = side - 48, Y = (v: number) => y0 + 24 + h - (v / full) * h;
    const need = lerp(warehouseData.demand, r.demand, smooth(f.told));
    box(g, tx - 4, y0 + 20, tw + 8, h + 8, 8, INK.brass); box(g, tx, y0 + 24, tw, h, 5, "#0a2c2e");
    g.fillStyle = "#3e8c7e"; g.fillRect(tx, Y(need), tw, (need / full) * h);
    if (short) { g.fillStyle = "#e2505f"; g.fillRect(tx, Y(need), tw, Y(r.room) - Y(need)); }
    line(g, [[tx - 8, Y(r.room)], [tx + tw + 8, Y(r.room)]], INK.milk, 4);
    words(g, `room ${r.room.toFixed(1)}`, tx + tw / 2, Y(r.room) - 8 < y0 + 40 ? Y(r.room) + 20 : Y(r.room) - 8, 16);
    words(g, `need ${need.toFixed(1)}`, tx + tw / 2, y0 + 24 + h - 10, 16);
  },
});

// Door 03
const HALVES = ["price", "power"] as const;
const mint = machine<FitRun>({
  id: "two-fits",
  controls: [
    { kind: "pick", id: "half", label: "Half of the model", options: ["Market price", "Computing power"], start: 0 },
    { kind: "dial", id: "lag", label: "The copier runs late by", min: 1, max: 365, step: 1, start: 30, show: (v) => plural(v, "day") },
  ],
  run: (v) => fit(HALVES[v.half], v.lag),
  reading: (r) => `The copier repeats the recorded ${r.half === "price" ? "price" : "computing power"} ${plural(r.lag, "day")} late and scores ${r.copy.toFixed(3)}. The thesis scores ${r.score.toFixed(3)} over the same years.${r.copyMatches ? " The copier is at least as good, and it knows nothing." : ""}`,
  judge(r, call) {
    const day = fit("price", 1), seen = r.half === "price" && r.copyMatches ? "Your copier tied with it" : `Set the copier to price and one day late. It ties`;
    const reply: Record<FitCall, string> = {
      price: `That half was given the price. The model has a switch that makes it use its own price, and the switch is set to day 10,000 of a 5,000 day run. It ran on its own price for ${day.daysOnOwnPrice} days. ${seen} at ${day.copy.toFixed(3)} by repeating yesterday.`,
      power: `Yes. That half was given prices, fees and costs, and had to work out the computing power by itself. It scored 0.902. The price half scored 0.998 by reading the recorded price, and a copier one day late scores ${day.copy.toFixed(3)} too. A copier also beats 0.902 on computing power, because copying the answer is easy. Neither half was tested on days it had never seen.`,
      neither: "That is fair as a warning. Neither half was tested on days it had never seen, so neither is a forecast. They still differ. The price half was handed the recorded price. The mining half had to work out the computing power, and that is why 0.902 says more than 0.998.",
    };
    return { outcome: judgeFit(call as FitCall), reply: reply[call as FitCall] };
  },
  figures: (r) => ({ half: r.half, copierDaysLate: r.lag, copier: r.copy, thesis: r.score }),
  draw(g, r, f) {
    const { record, model } = fitData[r.half], n = record.length, x0 = 20, x1 = f.w - 20, y0 = f.h - 96, y1 = 66, top = Math.max(...record, ...model) * 1.02;
    const X = (i: number) => lerp(x0, x1, i / (n - 1)), Y = (v: number) => lerp(y0, y1, v / top), end = Math.max(2, Math.floor((f.run || 1) * n));
    box(g, x0 - 10, y1 - 14, x1 - x0 + 20, y0 - y1 + 22, 10, "#8f6320"); box(g, x0 - 5, y1 - 9, x1 - x0 + 10, y0 - y1 + 12, 6, INK.milk);
    const trace = (values: number[], colour: string, width: number, shift = 0) => { const pts: number[][] = []; for (let i = Math.ceil(shift); i < end; i++) { const k = i - shift, a = Math.floor(k); pts.push([X(i), Y(lerp(values[a], values[Math.min(n - 1, a + 1)], k - a))]); } line(g, pts, colour, width); };
    if (f.run) trace(model, "#2f7f7a", 3);
    trace(record, "#2c1830", 1.6);
    if (f.run) trace(record, "#c9404c", 1.6, r.lag / fitData.every);
    const key: [string, string][] = f.w < 560 ? [["recorded", INK.milk], ["thesis", "#7fd4c8"], ["copier", "#ff9c8e"]] : [["black: what was recorded", INK.milk], ["green: the thesis", "#7fd4c8"], ["red: the copier", "#ff9c8e"]];
    key.forEach(([t, c], i) => words(g, t, lerp(x0, x1, (i + 0.5) / 3), 32, 16, c));
    words(g, "2009", x0, y0 + 24, 16, "#cfe3d6", "left"); words(g, "2022", x1, y0 + 24, 16, "#cfe3d6", "right");
    words(g, r.half === "price" ? "dollars for one bitcoin" : "network computing power", f.w / 2, y0 + 24, 16, "#cfe3d6");
    // After the call: how long the run was, and where the switch to the model's own price stood.
    if (f.told) {
      const S = (d: number) => lerp(x0 + 6, x1 - 6, d / r.switchDay), y = f.h - 42, t = smooth(f.told);
      line(g, [[S(0), y], [S(r.switchDay), y]], "#14504f", 8); line(g, [[S(0), y], [S(r.runDays * t), y]], INK.brass, 8); line(g, [[S(r.switchDay), y - 16], [S(r.switchDay), y + 8]], "#e2505f", 6);
      words(g, f.w < 560 ? "run: 5,000 days" : "the run ends at day 5,000", f.w < 560 ? S(0) : S(r.runDays), y + 26, 16, INK.milk, f.w < 560 ? "left" : "right"); words(g, f.w < 560 ? "switch: 10,000" : "its own price starts at day 10,000", S(r.switchDay), y + 26, 16, "#ffb3a6", "right");
    } else gear(g, clamp(f.w / 2, 0, f.w), f.h - 36, 18, 12, turning(f.beat, 12, 3), INK.brass, INK.shade);
  },
});

export const MACHINES: Machine[] = [shortfall, granary, depots, mint];
export const startValues = (m: Machine): Values => Object.fromEntries(m.controls.map((c) => [c.id, c.start]));
