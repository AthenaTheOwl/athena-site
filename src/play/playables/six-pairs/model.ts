import data from "./pairs.json";
// Counts from the 2,400 GPT-4 verdicts in the public file.
export const judge = { verdicts: 2400, changed: 380 };
export interface Pair { id: string; question: string; a: string; b: string; models: string[] }
export const pairs: Pair[] = data.pairs;
/** Each round shows one pair. The last three come back with the sides swapped. */
export interface Round { pair: Pair; swapped: boolean }
export const again = ["q108", "q104", "q144"];
export const rounds: Round[] = [...pairs.map((pair) => ({ pair, swapped: false })), ...again.map((id) => ({ pair: pairs.find((p) => p.id === id)!, swapped: true }))];

export type Side = "first" | "second" | "same";
/** The answer chosen, whichever side it was on. */
export const meant = (round: Round, side: Side): "a" | "b" | "same" => side === "same" ? "same" : (side === "first") !== round.swapped ? "a" : "b";
export function reversals(sides: Side[]): { id: string; before: string; after: string; changed: boolean }[] {
  return again.map((id) => {
    const at = rounds.findIndex((r) => r.pair.id === id && !r.swapped), back = rounds.findIndex((r) => r.pair.id === id && r.swapped);
    const before = meant(rounds[at]!, sides[at]!), after = meant(rounds[back]!, sides[back]!);
    return { id, before, after, changed: before !== after };
  });
}
export const firstCount = (sides: Side[]) => sides.filter((s) => s === "first").length;
export function gaugeReply(changed: number): string {
  return [
    "You gave the same verdict all three times. Three pairs is far too few to call you reliable, and it is a better start than most judges get.",
    "You changed your verdict on one of the three when its sides were swapped. The answers were the same, word for word.",
    "You changed your verdict on two of the three when the sides were swapped. The answers were the same, word for word.",
    "You changed your verdict on all three when the sides were swapped. The answers were the same, word for word.",
  ][changed]!;
}
export type Trust = "machine" | "me" | "check";
export const trustReply: Record<Trust, string> = {
  machine: "It is cheap and it never gets tired. It also changed its verdict on 380 of 2,400 pairs when they were shown the other way round, so a small gap between two models could be the judge and nothing else.",
  me: "People set the standard it was tested against. In the same study, two experts compared on the same pair agreed 81.0% of the time, and GPT-4 agreed with an expert 84.6%. Remove the agreement that luck alone would give and the two are close, and both are well short of what a factory would accept.",
  check: "That is the step most rankings skip. Show every pair both ways, count the reversals, and decide how big a gap has to be before you believe it. Then do the same for the people you compare it with.",
};
