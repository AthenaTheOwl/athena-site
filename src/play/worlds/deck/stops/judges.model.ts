import data from "../data/judges.json";

export const textbook = data.textbook;
export const saved = data.saved;
/** The limits judge-kappa applies unless told otherwise. */
export const BAR = 0.6, MOST_SWITCHES = 0.1;

export interface Agreement { total: number; matched: number; byChance: number; kappa: number }
/** How often two sets of labels match, and how much of that chance alone would give. */
export function agreement(people: string, judge: string): Agreement {
  const total = people.length, labels = new Set(people + judge);
  const matched = [...people].filter((label, i) => label === judge[i]).length;
  const count = (all: string, label: string) => all.split(label).length - 1;
  const chance = [...labels].reduce((sum, label) => sum + (count(people, label) / total) * (count(judge, label) / total), 0);
  return { total, matched, byChance: chance * total, kappa: (matched / total - chance) / (1 - chance) };
}

export type Mark = "fine" | "wrong" | "switched" | "both";
/** One mark per pair: did the judge differ from people, and did it change its choice when the order changed? */
export const marks: Mark[] = [...saved.people].map((person, i) => {
  const wrong = saved.judge[i] !== person, switched = saved.judge[i] !== saved.swapped[i];
  return wrong ? (switched ? "both" : "wrong") : switched ? "switched" : "fine";
});
export const tally = (...kinds: Mark[]): number => marks.filter((mark) => kinds.includes(mark)).length;
