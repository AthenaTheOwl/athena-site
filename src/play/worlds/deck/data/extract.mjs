// Copies the figures the deck shows out of the project repos, each pinned to one commit.
// Run from the repo root: node src/play/worlds/deck/data/extract.mjs <folder that holds the repos>
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const repos = process.argv[2];
if (!repos) throw new Error("Give the folder that holds the project repos");
const here = fileURLToPath(new URL(".", import.meta.url));

const PINS = {
  "grid-silicon": "4247e91cb04e3faef4dcd34995c830ecdfb02051",
  "chip-supply-chain-map": "485d472bfe16ee162e8918706904e4267d201719",
  "ai-field-brief": "40c01cd15a73cd204e624aa91fe5688a9acad0ef",
};
const read = (repo, path) =>
  execFileSync("git", ["-C", join(repos, repo), "show", `${PINS[repo]}:${path}`], { encoding: "utf8", maxBuffer: 1 << 26 });
const from = (repo, path) => ({ repo, path, commit: PINS[repo] });
const save = (name, data) => writeFileSync(join(here, name), `${JSON.stringify(data)}\n`);

/** Small CSV reader: quoted fields, doubled quotes, no line breaks inside a field. */
function csv(text) {
  const rows = text.replace(/^\uFEFF/, "").trim().split(/\r?\n/).map((line) => {
    const cells = [];
    let cell = "", quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      const c = line[i];
      if (quoted) { if (c !== '"') cell += c; else if (line[i + 1] === '"') { cell += c; i += 1; } else quoted = false; }
      else if (c === '"') quoted = true;
      else if (c === ",") { cells.push(cell); cell = ""; }
      else cell += c;
    }
    return [...cells, cell];
  });
  const head = rows.shift();
  return rows.map((row) => Object.fromEntries(head.map((name, i) => [name, row[i] ?? ""])));
}

// Door 22: what ERCOT approved, and the sum of what each load drew at its own monthly peak.
const grid = JSON.parse(read("grid-silicon", "data/ercot-approved-load.json"));
save("grid.json", {
  from: from("grid-silicon", "data/ercot-approved-load.json"),
  months: grid.observations.map((o) => ({ month: o.month, approved: o.approved_mw, drawn: o.observed_peak_sum_mw })),
});

// Door 12: the companies and the links between them. Links hold positions in the company list.
const nodes = csv(read("chip-supply-chain-map", "src/data/nodes.csv"));
const edges = csv(read("chip-supply-chain-map", "src/data/edges.csv"));
const at = new Map(nodes.map((n, i) => [n.id, i]));
save("chips.json", {
  from: from("chip-supply-chain-map", "src/data/edges.csv"),
  checkedThrough: JSON.parse(read("chip-supply-chain-map", "src/data/snapshot.json")).sources_checked_through,
  nodes: nodes.map((n) => [n.id, n.name, n.type, n.subtype, n.country]),
  links: edges.map((e) => {
    if (!at.has(e.source) || !at.has(e.target)) throw new Error(`Link to an unknown company: ${e.source} ${e.target}`);
    return [at.get(e.source), at.get(e.target)];
  }),
});

// Door 18: five leads with the day they arrived, the date on their own page, and the verdict in the record.
const WEEKS = { w44: ["2026-10-24", "2026-10-30"], w50: ["2026-12-05", "2026-12-11"], w52: ["2026-12-19", "2026-12-25"] };
const PICKED = [
  ["w52", 87, "SpaceX's ambitious compute goals could require over two million Nvidia Rubin GPUs"],
  ["w44", 37, "Nvidia eyes converting old nuclear plants into massive AI data centers"],
  ["w50", 32, "122 GW of Gas Demand, ~20 GW of Output: How Turbines Became AI's Scarce Asset"],
  ["w52", 107, "Nvidia Stock Climbs as SpaceX Reportedly Plans $250 Billion AI Chip Spending Spree"],
  ["w52", 15, "Micron Locks In 80% of FY27 Shipments, Stock Still Drops 5.3%"],
];
const leads = PICKED.map(([week, n, title]) => {
  const row = read("ai-field-brief", `ops/${week}/dated.tsv`).split(/\r?\n/).map((l) => l.split("\t")).find((c) => c[0] === String(n));
  const [, arrived, dated, verdict, , , , url] = row;
  return { title, url, arrived, dated, week: WEEKS[week], inWeek: verdict === "in" };
});
const counts = JSON.parse(read("ai-field-brief", "ops/w52/findings.json")).counts.digest_candidates;
save("leads.json", {
  from: from("ai-field-brief", "ops/w52/dated.tsv"),
  leads,
  week52: { total: counts.attempted, inWeek: counts.in_window, older: counts.out_of_window, undated: counts.undated_fetch_failed + counts.undated_no_date_on_page },
});
