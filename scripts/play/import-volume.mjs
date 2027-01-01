// SPDX-License-Identifier: MIT
// Usage: node scripts/play/import-volume.mjs <procurement-negotiation-lab checkout>
// Fetch nothing. Resolve every input from the same recorded Git tree.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { parseExpressionAt } from "acorn";
import { z } from "zod";
const revision = "8a9e0fe83b230655d85b1b1ba2d611eaa179f3ad";
const file = name => execFileSync("git", ["-C",process.argv[2],"show",revision+":"+name], {encoding:"utf8"}).replaceAll("\r","");
const model = name => file("packages/engine/src/"+name+".ts");
const f = model("model/formula"), w = model("model/weightedNash"), v = model("learn/minimumVolume");
const part = (s, lo, hi) => {
  if (s.indexOf(lo)<0 || (hi && s.indexOf(hi)<s.indexOf(lo))) throw Error("Source moved");
  return s.slice(s.indexOf(lo),hi?s.indexOf(hi):undefined);
};
const fixture=JSON.parse(file("scenarios/06-minimum-volume.json"));
z.literal("USD").parse(fixture.currency);
const ast={};
for (const p of fixture.participants) {
  z.object({ role:z.enum(["buyer","supplier"]), parameters:z.record(z.string(),z.number()) }).parse(p);
  ast[p.utility_formula]=parseExpressionAt(p.utility_formula,0,{ecmaVersion:"latest"});
}
const out=[
  "// SPDX-License-Identifier: Apache-2.0\n// Copyright 2026 Vignesh Gopalakrishnan",
  "// procurement-negotiation-lab @ "+revision+" · see public/licenses/procurement.txt",
  "// Adapted by scripts/play/import-volume.mjs. Only the fixed fixture is parsed ahead of time.",
  "// compareMinimumVolume, both ledger functions and the formula evaluator run on every change.",
  part(w,"export type NashRole","export interface IterationRecord"),
  part(w,"export interface UtilityLedger","export interface MechanismFailure"),
  "const trees: Record<string, FormulaNode> = JSON.parse("+JSON.stringify(JSON.stringify(ast))+");",
  part(f,"const MAX_EXPR_LEN").replace('parseExpressionAt(trimmed, 0, { ecmaVersion: "latest" }) as unknown as FormulaNode','trees[trimmed]'),
  part(w,"export function evaluateParticipantUtility","export function computeNashProduct"),
  "export const base: NashScenario = "+JSON.stringify(fixture,null,2)+";",
  part(v,"const buyer ="),
].join("\n");
writeFileSync("src/play/extra-50/volume.ts",out);
