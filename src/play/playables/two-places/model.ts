// The worked example in "Two places to put a megawatt". The probabilities are the essay's, and invented.
export interface Outcome { id: "a" | "b" | "neither"; label: string; share: number; load: number }
export const outcomes: Outcome[] = [
  { id: "a", label: "Site A opens", share: 60, load: 100 },
  { id: "b", label: "Site B opens", share: 20, load: 100 },
  { id: "neither", label: "Neither opens", share: 20, load: 0 },
];
export const appliedFor = 200;
export const expectedLoad = outcomes.reduce((sum, o) => sum + o.share * o.load, 0) / 100;

/** What a planning number leaves short or idle in one outcome, in MW. */
export const gap = (planned: number, outcome: Outcome) => ({
  short: Math.max(0, outcome.load - planned),
  idle: Math.max(0, planned - outcome.load),
});

export type Plan = "nothing" | "average" | "under" | "one" | "over" | "both";
export function readPlan(planned: number): Plan {
  if (planned === 0) return "nothing";
  if (planned === expectedLoad) return "average";
  if (planned < 100) return "under";
  if (planned === 100) return "one";
  return planned < appliedFor ? "over" : "both";
}

export function planReply(planned: number): string {
  const short = 100 - planned;
  switch (readPlan(planned)) {
    case "nothing": return "You planned for nothing. In four summers out of five a campus opens and the grid is 100 MW short. In the fifth you were right.";
    case "average": return "80 MW is the average of the three summers, and it happens in none of them. In four out of five you are 20 MW short. In the fifth, all 80 MW sits idle.";
    case "under": return `In four summers out of five you are ${short} MW short. In the fifth, all ${planned} MW sits idle. No summer on this sheet asks for ${planned}.`;
    case "one": return "100 MW covers every summer on this sheet. In one out of five nobody turns up and all of it sits idle. You planned for one order with two addresses.";
    case "over": return `At most one campus opens, so at least ${planned - 100} MW sits idle every summer. In one summer out of five the whole ${planned} MW does.`;
    case "both": return "You counted one order twice. The buyer will build at most one campus, so 100 MW sits idle in every summer, and 200 MW in one out of five.";
  }
}

export type Cover = "none" | "half" | "all";
export const coverShare: Record<Cover, number> = { none: 0, half: 0.5, all: 1 };
/** Who carries the idle megawatts when neither site opens. */
export function bill(planned: number, cover: Cover) {
  const buyer = planned * coverShare[cover];
  return { buyer, households: planned - buyer };
}
export function billReply(planned: number, cover: Cover): string {
  const { buyer, households } = bill(planned, cover);
  if (planned === 0) return "You planned nothing, so there is nothing idle to bill for. The other desk still has the problem: four summers in five, the campus opens anyway.";
  switch (cover) {
    case "none": return `If neither site opens, other customers carry all ${households} MW of it. The household at breakfast is paying for a building that is not there.`;
    case "half": return `If neither site opens, the buyer's security pays for ${buyer} MW and other customers carry ${households} MW. Somebody chose that split, and the sheet should say who.`;
    case "all": return `If neither site opens, the buyer pays for all ${buyer} MW. Other customers owe nothing for it, provided the security can be collected.`;
  }
}

export type Column = "physical" | "financial" | "both";
export interface News { id: string; text: string; answer: Column; replies: Record<Column, string> }
export const news: News[] = [
  {
    id: "transformer",
    text: "A transformer for site A is running late. The signed payment agreement has not changed.",
    answer: "physical",
    replies: {
      physical: "Yes. The campus is less likely to arrive by summer. What the buyer owes is the same as yesterday.",
      financial: "The agreement did not change, so nobody owes a different amount. What moved is the chance of a campus arriving by summer, and that belongs to the grid desk.",
      both: "Only one moved. The campus is less likely to arrive by summer, but the payment obligation stays in force as signed.",
    },
  },
  {
    id: "guarantee",
    text: "The buyer signs a stronger guarantee. The construction schedule has not changed.",
    answer: "financial",
    replies: {
      physical: "A guarantee pays for a bad forecast. It does not improve the forecast. The site opens on the same schedule as before.",
      financial: "Yes. More of the cost can be collected if the date slips. The date itself has not moved.",
      both: "Only the money moved. It is tempting to read a large deposit as a likelier campus, but the schedule is the same one.",
    },
  },
];
export const sortedRight = (answers: Record<string, Column>) => news.filter((item) => answers[item.id] === item.answer).length;
