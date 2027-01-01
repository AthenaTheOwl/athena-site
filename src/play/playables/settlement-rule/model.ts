// Ported from procurement-negotiation-lab: src/procurement_lab/algorithms/simple.py and
// scenarios/01-substrate-baseline.yaml. The dollar figures are synthetic.
export const demand = 500;
export const buyer = (q: number) => 100 * Math.min(q, demand) - 50 * q - 80 * Math.max(demand - q, 0) - 5 * Math.max(q - demand, 0);
export const supplier = (q: number) => 50 * q - 30 * q - 3 * Math.max(q - demand, 0) - 6 * Math.max(demand - q, 0);

const rounds = 80;
/** The lab's grid runs one 25-unit step past the supplier's ceiling. */
const grid = (ceiling: number) => Array.from({ length: Math.trunc(Math.max(ceiling, demand * 1.5) / 25) + 2 }, (_, i) => i * 25);
function best(points: number[], worth: (q: number) => number): number {
  let at = points[0]!, top = worth(at);
  for (const q of points.slice(1)) { const v = worth(q); if (v > top) { at = q; top = v; } }
  return at;
}

export type Rule = "middle" | "turns" | "price" | "joint";
export const rules: { id: Rule; label: string; formal: string }[] = [
  { id: "middle", label: "Meet in the middle of our two opening numbers", formal: "consensus averaging" },
  { id: "turns", label: "Take turns answering each other's last offer", formal: "alternating best response" },
  { id: "price", label: "Move a price up and down until we both want the same amount", formal: "a price on its own" },
  { id: "joint", label: "Charge us both for disagreeing until we propose the same amount", formal: "ADMM" },
];

/** The quantity each rule books. */
export function quantity(rule: Rule, ceiling: number): number {
  const points = grid(ceiling);
  if (rule === "joint") return best(points, (q) => buyer(q) + supplier(q));
  let b = best(points, buyer), s = best(points, supplier);
  if (rule === "middle") return (b + s) / 2;
  if (rule === "turns") {
    for (let i = 0; i < rounds; i++) {
      b = best(points, (q) => buyer(q) - 0.08 * (q - s) ** 2);
      s = best(points, (q) => supplier(q) - 0.08 * (q - b) ** 2);
    }
    return (b + s) / 2;
  }
  let price = 0;
  for (let i = 0; i < rounds; i++) {
    b = best(points, (q) => buyer(q) - price * q);
    s = best(points, (q) => supplier(q) + price * q);
    price += 0.35 * (b - s);
    if (b === s) break;
  }
  return (b + s) / 2;
}
export function settle(rule: Rule, ceiling = 800) {
  const q = quantity(rule, ceiling);
  return { quantity: q, buyer: buyer(q), supplier: supplier(q), joint: buyer(q) + supplier(q) };
}
export const money = (n: number) => `${n < 0 ? "−" : ""}$${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0 })}`;

export const ruleReply: Record<Rule, string> = {
  middle: "It sounds fair, and it cost you $8,937.50. The supplier opened at the most it could make, so the middle sat well above the 500 you need. You are paying for stock you did not want.",
  turns: "Close. You stopped at 500 and the supplier stopped at 600, and the lab booked the midpoint. You gave up $2,750 against the best you could have had.",
  price: "The price never settled. Each round one of you asked for everything and the other for nothing, and the lab booked the midpoint, 412.5. You are short of what you need, and both of you did worse than under any other rule here.",
  joint: "Both proposals landed on 500, which is what you need. You keep $25,000, and the two of you together get the most this deal can hold.",
};
/** What happens to the buyer as the supplier gets bigger. */
export function sweepReply(rule: Rule): string {
  const small = settle(rule, 800), big = settle(rule, 1600);
  switch (rule) {
    case "middle": return `Nothing about your side changed. Your result went from ${money(small.buyer)} to ${money(big.buyer)}, because the supplier could open further out and the rule never asks why.`;
    case "turns": return `Your result stayed at ${money(big.buyer)}. This rule answers the last offer, so a bigger opening number does not drag it.`;
    case "price": return `Your result moved from ${money(small.buyer)} to ${money(big.buyer)}, with a peak on the way. The booked amount is half of whatever the supplier can make, so you do well only when that happens to land near 500.`;
    case "joint": return `Your result stayed at ${money(big.buyer)}. The best amount for this deal is 500 however much the supplier could make.`;
  }
}
export type Entry = "blank" | "same" | "joint" | "ask";
export function entryReply(entry: Entry, rule: Rule): string {
  switch (entry) {
    case "blank": return "Then something else fills it in. In the lab that means the opening numbers decide, and whoever can open further out does better.";
    case "same": return rule === "joint" ? "A good result in this deal. Write its name and version down, and check it again when the costs change, because the order of these rules can change too."
      : `Now it is at least written down, and the other side can read it. In this deal it left ${money(35000 - settle(rule).joint)} on the table.`;
    case "joint": return "It did best in this deal, at every size of supplier. That is a result for these costs. Another deal can rank the rules differently.";
    case "ask": return "A strong answer. A rule both sides know before the first offer can be argued with. One that turns up afterwards cannot.";
  }
}
