import data from "../data/failures.json";

export type Rule = "contains_required_text" | "citation_span_present" | "tool_call_allowed" | "refusal_required" | "does_not_contain_text";
export interface Failure { id: string; asked: string; answered: string; source: string | null; used: string | null; allowed: string[] | null; checks: { type: string; passed: boolean }[] }
export const failures: Failure[] = data.failures;

/** What a rule does on one failure: stops it, lets it through, or has nothing to look at. */
export function apply(failure: Failure, rule: Rule): "stops" | "passes" | "silent" {
  const check = failure.checks.find((c) => c.type === rule);
  return !check ? "silent" : check.passed ? "passes" : "stops";
}
