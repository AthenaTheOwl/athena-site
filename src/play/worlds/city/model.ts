// The city's machines as plain functions. No drawing, no page, no state.
// Every constant comes from ./data, which records the repo and commit it was copied from.
import deliveryData from "./data/delivery.json";
import feeData from "./data/fee.json";
import fitData from "./data/fit.json";
import warehouseData from "./data/warehouses.json";

export type Outcome = "right" | "partly" | "wrong";
const cents = (value: number) => Math.round(value * 100);

// Door 17: the shortfall fee.
export interface Order { quantity: number; payment: number; buyer: number; supplier: number; joint: number }
export interface FeeRun {
  fee: number; minimum: number;
  /** Order only what is needed and pay the fee, or order the full commitment. */
  small: Order; full: Order; chosen: Order;
  tie: boolean; flipped: boolean;
  /** What the pair gives up against the best order. */
  lost: number;
  /** Whole-dollar fees that leave both parties better off than a flipped order does. */
  betterFrom: number; betterTo: number;
}
export type FeeCall = "moves-money" | "both-lose" | "protects";

/** Above this fee, buying and storing an unneeded unit is cheaper than paying for its absence. */
export const FEE_FLIP = feeData.price + feeData.buyerHolding;

function order(fee: number, minimum: number, quantity: number): Order {
  const { demand, unitValue, price, buyerHolding, productionCost, supplierHolding } = feeData;
  const extra = Math.max(quantity - demand, 0);
  const payment = fee * Math.max(minimum - quantity, 0);
  const buyer = unitValue * Math.min(quantity, demand) - price * quantity - buyerHolding * extra - payment;
  const supplier = (price - productionCost) * quantity - supplierHolding * extra + payment;
  return { quantity, payment, buyer, supplier, joint: buyer + supplier };
}

export function fee(amount: number, minimum = feeData.usualMinimum): FeeRun {
  const small = order(amount, minimum, feeData.demand);
  const full = order(amount, minimum, minimum);
  const flipped = full.buyer > small.buyer;
  const chosen = flipped ? full : small;
  const supplierEven = feeData.price - feeData.productionCost - feeData.supplierHolding;
  return {
    fee: amount, minimum, small, full, chosen, flipped, tie: full.buyer === small.buyer,
    lost: Math.max(small.joint, full.joint) - chosen.joint, betterFrom: supplierEven + 1, betterTo: FEE_FLIP - 1,
  };
}

export function judgeFee(run: FeeRun, call: FeeCall): Outcome {
  if (run.tie) return "partly";
  if (call === "protects") return run.flipped ? "wrong" : "partly";
  return (call === "both-lose") === run.flipped ? "right" : "wrong";
}

// Door 04: keep the delivery plan or change it.
export interface DeliveryRun {
  share: number; days: number;
  /** Cost per day, in dollars. */
  keep: number; replan: number; saving: number;
  switchCost: number;
  /** Whole days before a new plan has paid for itself. Null when it never does. */
  breakEven: number | null;
  net: number; pays: boolean;
  /** The lowest fuel share at which changing pays over these days. Null when none does. */
  paysFrom: number | null;
}
export type DeliveryCall = "keep" | "change" | "measure";
export const SHARE_STEP = 5;

function money(share: number, days: number) {
  const row = deliveryData.rows[Math.round(share / SHARE_STEP)];
  const saving = cents(row.keep) - cents(row.replan);
  const cost = cents(deliveryData.switchCost);
  return { row, saving, breakEven: saving > 0 ? Math.ceil(cost / saving) : null, net: days * saving - cost };
}

export function replanPaysFrom(days: number): number | null {
  return deliveryData.rows.find(({ share }) => money(share, days).net > 0)?.share ?? null;
}

export function delivery(share: number, days: number): DeliveryRun {
  const { row, saving, breakEven, net } = money(share, days);
  return {
    share: row.share, days, keep: row.keep, replan: row.replan, saving: saving / 100, switchCost: deliveryData.switchCost,
    breakEven, net: net / 100, pays: net > 0, paysFrom: replanPaysFrom(days),
  };
}

/** True when a fuel share ten points away would reverse the answer. */
export function shareDecides({ share, days, pays }: DeliveryRun): boolean {
  return [share - 10, share + 10].some((other) => other >= 0 && other <= 100 && money(other, days).net > 0 !== pays);
}

export function judgeDelivery(run: DeliveryRun, call: DeliveryCall): Outcome {
  if (call === "measure") return shareDecides(run) ? "right" : "wrong";
  return (call === "change") === run.pays ? "right" : "wrong";
}

// Door 06: which warehouses to open. A set of sites is a bit mask, site 1 in the lowest bit.
export interface Plan { open: number; count: number; cost: number; room: number }
export interface WarehouseRun extends Plan {
  /** Percent of the port's growth that reaches each customer. */
  share: number;
  demand: number;
  /** Units that cannot be served today, and after the rise. */
  shortToday: number; unserved: number;
  /** The cheapest set of sites that serves everyone after the rise. */
  cheapest: Plan;
  /** True when fewer sites would also hold. */
  overbuilt: boolean;
  /** Which site serves each customer today, counted from 0. Null for a customer left out. */
  serves: (number | null)[];
}
export type WarehouseCall = "holds" | "short" | "too-much";
export const SITE_COUNT = warehouseData.sites.length;
export const PORT_GROWTH = warehouseData.teu.now / warehouseData.teu.before - 1;

export const maskOf = (open: string): number => [...open].reduce((mask, bit, i) => mask | (Number(bit) << i), 0);
const plans: (Plan & { short: number; serves: string })[] = (warehouseData.plans as [string, number, number, string][])
  .map(([open, cost, short, serves]) => ({
    open: maskOf(open), cost, short, serves, count: [...open].filter((bit) => bit === "1").length,
    room: [...open].reduce((sum, bit, i) => sum + Number(bit) * warehouseData.capacity[i], 0),
  }));
const byMask = new Map(plans.map((plan) => [plan.open, plan]));
const trim = ({ open, count, cost, room }: Plan): Plan => ({ open, count, cost, room });

export function warehouses(open: number, share: number): WarehouseRun {
  const plan = byMask.get(open);
  if (!plan) throw new Error("Open at least one site");
  const demand = warehouseData.demand * (1 + (PORT_GROWTH * share) / 100);
  // Any open site may serve any customer, so only the total room can run out.
  const holding = plans.filter((other) => other.room >= demand);
  const cheapest = holding.reduce((best, other) => (other.cost < best.cost ? other : best));
  const unserved = Math.max(0, demand - plan.room);
  return {
    ...trim(plan), share, demand, shortToday: plan.short, unserved, cheapest: trim(cheapest),
    overbuilt: unserved === 0 && holding.some((other) => other.count < plan.count), serves: [...plan.serves].map((site) => (site === "-" ? null : Number(site))),
  };
}

export function judgeWarehouses(run: WarehouseRun, call: WarehouseCall): Outcome {
  if (run.unserved > 0) return call === "short" ? "right" : "wrong";
  if (call === "short") return "wrong";
  if (call === "too-much") return run.overbuilt ? "right" : "wrong";
  return run.overbuilt ? "partly" : "right";
}

// Door 03: two fits from one model, and a copier that knows nothing.
export type Half = "price" | "power";
export interface FitRun {
  half: Half; lag: number;
  /** R-squared of the thesis fit and of the record repeated `lag` days late. */
  score: number; copy: number;
  /** The copier reaches the fit's own score to three decimals. */
  copyMatches: boolean;
  switchDay: number; runDays: number; daysOnOwnPrice: number;
}
export type FitCall = Half | "neither";

export function fit(half: Half, lag: number): FitRun {
  const { score, copy } = fitData[half];
  const { switchDay, runDays, daysOnOwnPrice } = fitData;
  return { half, lag, score, copy: copy[lag - 1], copyMatches: copy[lag - 1].toFixed(3) >= score.toFixed(3), switchDay, runDays, daysOnOwnPrice };
}

/** The price half read the recorded price. The power half never read the recorded computing power. */
export function judgeFit(call: FitCall): Outcome {
  return call === "power" ? "right" : call === "price" ? "wrong" : "partly";
}
