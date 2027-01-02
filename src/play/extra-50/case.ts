// SPDX-License-Identifier: MIT
import type { Forecast, PlayEvent, Save, StatePort } from "../contracts";

import { base, compareMinimumVolume } from "./volume";
import type { Cartridge } from "../../../packages/night-shift/cartridge";

// The two allowed quantities and costs come from the one-period scenario.
// $20 is a proposed fee in a new run, not a new observation.
export const revision = "8a9e0fe83b230655d85b1b1ba2d611eaa179f3ad";
const repo = "https://github.com/AthenaTheOwl/procurement-negotiation-lab/blob/" + revision;
export const sources = [
  { label: "Cost sheet", url: repo + "/scenarios/06-minimum-volume.json", date: "2026-12-22", commit: revision },
  { label: "Order comparison", url: repo + "/packages/engine/src/learn/minimumVolume.ts", date: "2026-12-22", commit: revision },
];
export const subject = "machine:extra-50";
export const title = "The extra 50";
export const question = "Which fee earns you more profit?";
export const confidence = { 0: 50, 1: 60, 2: 80, 3: 95 } as const;
const supplier = base.participants.find(p => p.role === "supplier")!.parameters;
const buyer = base.participants.find(p => p.role === "buyer")!.parameters;
export const terms = { need: base.products[0].demand_mean, minimum: buyer.minimum, price: buyer.unit_price,
  make: supplier.production_cost, supplierStorage: supplier.holding_cost, buyerStorage: buyer.holding_cost };
export const fees = { keep: 65, cut: 20 };
export type Deal = keyof typeof fees;
export const other = (id: Deal): Deal => id === "keep" ? "cut" : "keep";
export const usd = (v: number) => "$" + v.toLocaleString("en-US");
const baseProfit = compareMinimumVolume(0).rows[0].supplier;
export const extra = terms.minimum - terms.need;
export const margin = (compareMinimumVolume(fees.keep).rows[1].supplier - baseProfit) / extra;

export function compare(fee: number) {
  if (!Number.isFinite(fee) || fee < 0) throw RangeError("Invalid fee");
  const { rows: [short, full] } = compareMinimumVolume(fee);
  if (short.buyer === full.buyer) return null;
  const row = short.buyer > full.buyer ? short : full;
  return { fee, quantity: row.quantity, fees: row.payment, total: row.supplier,
    profit: row.supplier - baseProfit, buyer: row.buyer, joint: row.joint };
}

function run({fee}: {fee: number}) {
  if (fee >= terms.price + terms.buyerStorage) throw RangeError("The counteroffer must leave the buyer taking 300.");
  const keep=compare(fees.keep)!, cut=compare(fee)!;
  return { keep, cut, supplierGain:cut.total-keep.total, buyerGain:cut.buyer-keep.buyer, saved:cut.joint-keep.joint };
}

export const deals = {
  keep: {
    id: "keep", label: "Keep the $65 fee", outcome: "lower profit",
    reply: "You shipped 350. The last 50 earned you $850. You gave up $150 in profit and the buyer spent an extra $1,750. Together you spent $1,900 on parts nobody needed.",
    hook: "How low must the other fee fall for your full shipment to win?",
  },
  cut: {
    id: "cut", label: "Cut the fee to $20", outcome: "higher profit",
    reply: "You shipped 300 and collected $1,000 in fees. You earned $150 more and the buyer saved $1,750. Together you avoided spending $1,900 on 50 unwanted parts.",
    hook: "How far can you cut the fee before the full shipment wins?",
  },
} as const;

export const cartridge = {
  claim: "A higher fee can earn you less.",
  evidence: ["You supply parts at $50 each. Your buyer needs 300 but promised 350. For each spare they’ll either take delivery or pay your fee, whichever costs less.",
    "Each part costs you $30 to make. For each spare you store, you pay $3 and the buyer pays another $5 on delivery."],
  question, choices: Object.values(deals), run, flip: (fee: number) => run({fee}),
  seats: ["Supplier","Buyer"],
  receipt(choice, result) {
    if (choice !== "keep" && choice !== "cut") throw Error("Unknown deal");
    const delta = choice === "cut" ? result.supplierGain : -result.supplierGain;
    return { message: delta === 0 ? "Both deals tie." : usd(Math.abs(delta)) + (delta > 0 ? " ahead." : " behind."),
      question: deals[choice].hook, correct: delta > 0 };
  },
  sources, role: "Modeller", invariants: ["change-seats","unpaid-part","aftermath"], place_on_map: "/play/extra-50/",
} satisfies Cartridge<{fee: number},ReturnType<typeof run>>;
export const outcomes = cartridge.run({fee:fees.cut});
export const difference = outcomes.supplierGain;
export type Entry = Extract<PlayEvent, { k: "call.made" }> & { call: Deal; confidence: Forecast };
export function signed(save: Readonly<Save>) {
  return save.log.find((e): e is Entry => e.k === "call.made" && e.subject === subject
    && (e.call === "keep" || e.call === "cut") && e.confidence !== undefined);
}
export function sign(state: StatePort, id: Deal, level: Forecast) {
  const prior = signed(state.read());
  if (prior) return prior;
  const original = cartridge.run({fee:fees.cut});
  const order = original[id];
  state.record("deck", {
    k: "call.made", subject, call: id, outcome: deals[id].outcome, confidence: level,
    doors: ["17"], figures: { fee: order.fee, quantity: order.quantity, profitOnLast50: order.profit,
      alternativeProfit: original[other(id)].profit, certaintyPercent: confidence[level],
      buyerDifference: id==="cut" ? original.buyerGain : -original.buyerGain, jointCost: id==="cut" ? 0 : original.saved,
      forecast:1, correct:Number(cartridge.receipt(id,original).correct), sourceRevision: revision.slice(0, 7) },
  });
  return signed(state.read())!;
}
