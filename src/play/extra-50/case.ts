// SPDX-License-Identifier: MIT
import type { Confidence, PlayEvent, Save, StatePort } from "../contracts";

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
export const question = "Which deal earns you more profit?";
export const confidence = { 1: 60, 2: 80, 3: 95 } as const;
export const terms = { need: 300, minimum: 350, price: 50, make: 30, supplierStorage: 3, buyerStorage: 5 };
export const fees = { keep: 65, cut: 20 };
export type Deal = keyof typeof fees;
export const other = (id: Deal): Deal => id === "keep" ? "cut" : "keep";
export const usd = (v: number) => "$" + v.toLocaleString("en-US");
export const spareCost = terms.make + terms.supplierStorage;
export const margin = terms.price - spareCost;
export const extra = terms.minimum - terms.need;
export const breakCost = terms.price - fees.cut;

export function compare(fee: number) {
  const { need, minimum, price, buyerStorage, make } = terms;
  const decline = { quantity: need, fees: extra * fee, profit: extra * fee };
  const ship = { quantity: minimum, fees: 0, profit: extra * margin };
  // At equality the supplier cannot infer which order the buyer will place.
  const buyerCost = price + buyerStorage;
  const order = fee === buyerCost ? null : fee < buyerCost ? decline : ship;
  return order && { ...order, fee, total: (price - make) * need + order.profit };
}

export const outcomes = { keep: compare(fees.keep)!, cut: compare(fees.cut)! };
export const difference = outcomes.cut.profit - outcomes.keep.profit;
export const deals = {
  keep: {
    id: "keep", label: "Keep the $65 fee", outcome: "lower profit",
    reply: "You shipped 350. The extra 50 earned you $850. Taking the fees would have earned $150 more.",
    hook: "How cheap would a spare have to be for shipping to pay more?",
    answer: "Under $30 to make and store. At $30, the $50 sale leaves exactly $20, the same as the fee.",
  },
  cut: {
    id: "cut", label: "Cut the fee to $20", outcome: "higher profit",
    reply: "You shipped 300. The 50 fees earned you $1,000, which beats shipping the spares by $150.",
    hook: "How low could you cut the fee and still beat the sale?",
    answer: "Stay above $17 per part. At $17 you tie the sale. Below it, you would have earned more by shipping all 350.",
  },
} as const;

export type Entry = Extract<PlayEvent, { k: "call.made" }> & { call: Deal; confidence: Confidence };
export function signed(save: Readonly<Save>) {
  return save.log.find((e): e is Entry => e.k === "call.made" && e.subject === subject
    && (e.call === "keep" || e.call === "cut") && !!e.confidence);
}

export function sign(state: StatePort, id: Deal, level: Confidence) {
  const prior = signed(state.read());
  if (prior) return prior;
  const order = outcomes[id];
  state.record("deck", {
    k: "call.made", subject, call: id, outcome: deals[id].outcome, confidence: level,
    doors: ["17"], figures: { fee: order.fee, quantity: order.quantity, profitOnLast50: order.profit,
      alternativeProfit: outcomes[other(id)].profit, certaintyPercent: confidence[level],
      unitCost: spareCost, sourceRevision: revision.slice(0, 7) },
  });
  return signed(state.read())!;
}
