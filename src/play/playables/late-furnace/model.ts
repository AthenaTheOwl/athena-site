// An invented delay model for the thermostat image in the essay. It forecasts nothing.
export const need = 100, start = 60, delay = 4, years = 14, sweater = 10;
export const orders = [0, 10, 20, 40];
export interface Year { capacity: number; need: number; coming: number }
export interface Plan { orders: number[]; sweaterAt?: number | undefined }
/** State at the start of each year. An order placed in year t arrives in year t + delay. */
export function run(plan: Plan): Year[] {
  const out: Year[] = [];
  let capacity = start;
  for (let t = 0; t <= years; t++) {
    if (t >= delay) capacity += plan.orders[t - delay] ?? 0;
    const coming = plan.orders.slice(Math.max(0, t - delay + 1), t).reduce((a, b) => a + b, 0);
    out.push({ capacity, coming, need: need - (plan.sweaterAt !== undefined && t > plan.sweaterAt ? sweater : 0) });
  }
  return out;
}
export function summary(plan: Plan) {
  const path = run({ ...plan, orders: plan.orders.slice(0, years - delay + 1) });
  const last = path.at(-1)!;
  return { end: last.capacity, need: last.need, over: last.capacity - last.need, shortYears: path.filter((y) => y.capacity < y.need).length };
}
export type Shape = "over" | "under" | "close";
export const shape = (over: number): Shape => (over > 10 ? "over" : over < -10 ? "under" : "close");
export function roundReply(plan: Plan, seen: boolean): string {
  const s = summary(plan);
  const short = `The room was cold for ${s.shortYears} of ${years + 1} years.`;
  switch (shape(s.over)) {
    case "over": return seen ? `You could see what was on its way and still ended at ${s.end} against a need of ${s.need}. ${short} Some of that may be a choice: being cold has a cost as well.`
      : `You ended at ${s.end} against a need of ${s.need}. ${short} The early orders had not arrived, so the gap looked the same and you ordered it again.`;
    case "under": return `You ended at ${s.end} against a need of ${s.need}. ${short} You avoided a glut by staying short.`;
    case "close": return seen ? `You ended at ${s.end} against a need of ${s.need}. ${short} You counted what was already ordered, and the delay stopped mattering as much.`
      : `You ended at ${s.end} against a need of ${s.need}, without being shown what was on its way. ${short} You kept the count in your head.`;
  }
}
/** Orders that answer today's gap and forget what is already coming. */
export function forgetful(): Plan {
  const plan: number[] = [];
  for (let t = 0; t <= years - delay; t++) { const now = run({ orders: plan })[t]!; plan.push(orders.filter((o) => o <= Math.max(0, now.need - now.capacity)).at(-1)!); }
  return { orders: plan };
}
export const turns = years - delay + 1;
