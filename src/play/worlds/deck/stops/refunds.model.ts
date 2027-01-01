import data from "../data/refunds.json";

export const orders = data.orders;
export const right = orders.filter((order) => order.judge === order.right).length;
/** A pair counts only when both verdicts are right. */
export const pairScore = right === orders.length ? 1 : 0;
