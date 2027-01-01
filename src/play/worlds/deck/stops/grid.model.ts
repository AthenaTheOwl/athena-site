import data from "../data/grid.json";

export interface Month { month: string; approved: number; drawn: number }
export const months: Month[] = data.months;
export const latest = months.at(-1)!;
export const first = months[0]!;
export const highest = months.reduce((top, m) => (m.drawn > top.drawn ? m : top));

/** Share of the approved megawatts that the loads drew, by their own monthly peaks. */
export const share = (m: Month): number => m.drawn / m.approved;

export interface Plan { planned: number; spare: number; short: number; monthsShort: number }
/** Compares one planned supply figure with what was drawn. */
export function judgePlan(planned: number): Plan {
  return {
    planned,
    spare: Math.max(0, planned - latest.drawn),
    short: Math.max(0, latest.drawn - planned),
    monthsShort: months.filter((m) => m.drawn > planned).length,
  };
}
