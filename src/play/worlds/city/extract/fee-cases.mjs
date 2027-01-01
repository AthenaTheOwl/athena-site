// Runs the negotiation lab's own engine on a grid of fees and commitments and saves the answers.
// Usage: node fee-cases.mjs <procurement-negotiation-lab folder>. Reads that folder, writes only ../data.
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const lab = process.argv[2];
const git = (...args) => execFileSync("git", ["-C", lab, ...args], { encoding: "utf8" }).trim();
const { build } = createRequire(join(lab, "package.json"))("esbuild");
const made = await build({
  stdin: { contents: 'export * from "./packages/engine/src/learn/minimumVolume"; export { buildWeightedNashLedger } from "./packages/engine/src/model/weightedNash";', resolveDir: lab, loader: "ts" },
  bundle: true, format: "esm", platform: "node", write: false,
});
const engine = await import(`data:text/javascript;base64,${Buffer.from(made.outputFiles[0].text).toString("base64")}`);
const scenario = JSON.parse(readFileSync(join(lab, "scenarios/06-minimum-volume.json"), "utf8"));
const [buyer, supplier] = scenario.participants;

const at = (fee, minimum, quantity) => {
  const { local } = engine.buildWeightedNashLedger(
    { ...scenario, participants: scenario.participants.map((p) => ({ ...p, parameters: { ...p.parameters, fee, minimum } })) },
    { [buyer.id]: [quantity], [supplier.id]: [quantity] },
  );
  return [local[buyer.id], local[supplier.id]];
};
const cases = [];
for (const minimum of [310, 350, 400]) for (const fee of [0, 17, 35, 54, 55, 56, 65, 100]) {
  // Every whole order the buyer could place, so the test also proves that no order in between wins.
  const payoffs = Array.from({ length: 501 }, (_, q) => at(fee, minimum, q)[0]);
  const top = Math.max(...payoffs);
  cases.push({ fee, minimum, best: payoffs.flatMap((v, q) => (v === top ? [q] : [])).filter((_, i, all) => i === 0 || i === all.length - 1), atDemand: at(fee, minimum, 300), atMinimum: at(fee, minimum, minimum) });
}
const published = [35, 55, 65].map((fee) => ({ fee, rows: engine.compareMinimumVolume(fee).rows }));
const { buyer: b, supplier: s } = { buyer: buyer.parameters, supplier: supplier.parameters };
writeFileSync(new URL("../data/fee.json", import.meta.url), JSON.stringify({
  source: { repo: "procurement-negotiation-lab", commit: git("rev-parse", "HEAD"), date: git("log", "-1", "--format=%cs"), files: ["scenarios/06-minimum-volume.json", "packages/engine/src/learn/minimumVolume.ts"] },
  demand: scenario.products[0].demand_mean, unitValue: scenario.products[0].unit_value, price: b.unit_price,
  buyerHolding: b.holding_cost, productionCost: s.production_cost, supplierHolding: s.holding_cost, usualMinimum: b.minimum,
}) + "\n");
writeFileSync(new URL("../data/fee-checks.json", import.meta.url), JSON.stringify({ cases, published }) + "\n");
