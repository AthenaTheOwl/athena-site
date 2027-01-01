// The two imaginary shops and the FuelCell Energy figures, as printed in "The eighth module".
export const price = 100;
export interface Shop { id: "a" | "b"; name: string; fixed: number; each: number }
export const shops: [Shop, Shop] = [
  { id: "a", name: "Shop A", fixed: 60, each: 50 },
  { id: "b", name: "Shop B", fixed: 5, each: 105 },
];
/** Profit for the period after selling some number of items. */
export const result = (shop: Shop, sold: number, extra = 0) => sold * (price - shop.each) - shop.fixed - extra;

export type Answer = "accept" | "refuse" | "ask";
/** Where each shop finishes. Asking first means each shop can decide for itself. */
export function play(answer: Answer, shop: Shop): { sold: 1 | 2; result: number } {
  const take = answer === "accept" || (answer === "ask" && shop.each < price);
  const sold = take ? 2 : 1;
  return { sold, result: result(shop, sold) };
}
export const orderReply: Record<Answer, string> = {
  accept: "In Shop A you were right: the second item puts $50 toward the bills, and the period finishes at plus $40. In Shop B the same yes costs another $5, and it finishes at minus $15.",
  refuse: "In Shop B you were right to stop: a second item would have lost another $5. In Shop A the same no left $50 on the counter, and the period stays at minus $10.",
  ask: "That was the missing line. Shop A answers $50, takes the order and finishes at plus $40. Shop B answers $105, turns it down and stays at minus $10. You made the best call in both shops.",
};

/** The extra shift at which Shop A is no better off for taking the second order. */
export const shiftLimit = result(shops[0], 2) - result(shops[0], 1);
export function shiftReply(guess: number): string {
  const after = result(shops[0], 2, guess);
  const money = (n: number) => `${n < 0 ? "minus" : "plus"} $${Math.abs(n)}`;
  if (guess === shiftLimit) return "Exactly. At $50 the shift eats all the second item brings in, and Shop A is back at minus $10 either way.";
  if (guess < shiftLimit) return `At $${guess} the order still pays. Shop A would finish at ${after === 0 ? "zero" : money(after)}, better than the minus $10 it has now. The limit is $50, which is what the second item brings in.`;
  return `At $${guess} the order has already turned bad. Shop A would finish at ${money(after)}, worse than the minus $10 it has now. The limit is $50, which is what the second item brings in.`;
}

// Millions of dollars, from the company's fiscal 2026 accounts.
export const accounts = { modules: 7, quarterGrossLoss: 26.4, charge: 31.1, offset: 4.3, netCharge: 26.8 };
export type Line = "quarter" | "charge" | "neither";
const perModule = (millions: number) => (millions / accounts.modules).toFixed(1);
export const lineReply: Record<Line, string> = {
  quarter: `That gives about $${perModule(accounts.quarterGrossLoss)} million each, and it answers a different question. The loss covers a whole company that also sells power and services older plants.`,
  charge: `That gives about $${perModule(accounts.netCharge)} million each, and it answers a different question. The charge covers a year of inventory and purchase commitments, some of it for equipment that has not shipped.`,
  neither: "Right. One covers the whole company for a quarter. The other covers inventory and commitments for a year. Neither is the cost of putting one more module on a truck.",
};
