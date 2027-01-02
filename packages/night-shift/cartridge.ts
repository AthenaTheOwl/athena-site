// SPDX-License-Identifier: MIT
export type Move = "change-seats" | "unpaid-part" | "aftermath";
export type Role = "Modeller" | "Scout" | "Inspector" | "Mechanic" | "Witness";
export interface Source { label: string; date: string; url: string; commit: string }
export interface Choice { id: string; label: string; outcome: string; reply: string; hook: string }
export interface Cartridge<P, Result, Parameter = number> {
  claim: string;
  evidence: readonly string[];
  question: string;
  choices: readonly Choice[];
  run(params: P): Result;
  flip(param: Parameter): Result;
  seats: readonly [string, string, ...string[]];
  receipt(choice: string, result: Result): { message: string; question: string; correct: boolean };
  sources: readonly Source[];
  role: Role;
  invariants: readonly [Move, Move, ...Move[]];
  place_on_map: string;
}

// The catalogue may also contain ordinary links. Only executable entries get a call.
export function runnable<P, R, T>(item: Partial<Cartridge<P, R, T>>): item is Cartridge<P, R, T> {
  return typeof item.run === "function" && typeof item.flip === "function"
    && typeof item.receipt === "function" && !!item.claim?.trim() && !!item.question?.trim()
    && !!item.place_on_map?.trim() && !!item.role && !!item.evidence?.length
    && !!item.choices && item.choices.length >= 2 && item.choices.length <= 4
    && new Set(item.choices.map(c => c.id)).size === item.choices.length
    && new Set(item.choices.map(c => c.reply)).size === item.choices.length
    && item.choices.every(c => [c.label,c.id,c.reply,c.hook,c.outcome].every(v => v?.trim()))
    && new Set(item.seats).size >= 2 && new Set(item.invariants).size >= 2
    && !!item.sources?.length && item.sources.every(s => /^[a-f0-9]{40}$/.test(s.commit)
      && /^https:\/\//.test(s.url) && s.url.includes(s.commit) && !!s.label.trim()
      && /^\d{4}-\d{2}-\d{2}$/.test(s.date) && Number.isFinite(Date.parse(s.date)));
}
