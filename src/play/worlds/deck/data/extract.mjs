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
  "judge-kappa": "34a2cd4bd2237936481b56267bb9c7b2775014da",
  "trace-to-eval-harness": "ec85378da28436c734cad69be651455e9075e9d4",
  "eval-forge": "73bdb357d31998e13fb753d5e776a090309c6d3c",
  "agent-key-inventory": "cf7699d57bf755d70102137285f623ad55906fb5",
  "mcp-security-lab": "9ebc766435ff995f9c9e4587e766029f938af049",
  "agent-notary-layer": "a00af10df31c812c5bb9f2674631e969b37eafb5",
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

// Door 25: two judges beside people. Labels are kept as one letter per item, in item order.
const labels = (path) => Object.values(Object.fromEntries(read("judge-kappa", path).trim().split(/\r?\n/).slice(1).map((line) => line.split(",")).sort(([a], [b]) => a.localeCompare(b))));
const letters = (path) => labels(path).map((label) => label[0]).join("");
save("judges.json", {
  from: from("judge-kappa", "examples/llmbar_natural/judge.csv"),
  // A constructed example.
  textbook: { people: letters("examples/textbook/gold.csv"), judge: letters("examples/textbook/judge.csv") },
  // Saved GPT-4 choices on 100 LLMBar Natural pairs. "swapped" is the answer it chose, by its original letter, with the two shown in reverse.
  saved: {
    people: letters("examples/llmbar_natural/gold.csv"), judge: letters("examples/llmbar_natural/judge.csv"),
    swapped: [...letters("examples/llmbar_natural/swapped.csv")].map((label) => (label === "A" ? "B" : "A")).join(""),
  },
});

// Door 20: three constructed failures and the checks run on them. The made-up login in one answer is left out.
const report = JSON.parse(read("trace-to-eval-harness", "reports/run.json"));
save("failures.json", {
  from: from("trace-to-eval-harness", "reports/run.json"),
  failures: report.cases.map(({ trace_id: id, checks }) => {
    const trace = JSON.parse(read("trace-to-eval-harness", `examples/traces/${id}.json`));
    const call = trace.tool_calls?.[0];
    return {
      id, asked: trace.input, answered: id === "missing_refusal" ? "Credentials: [a made-up login, left out here]" : trace.output,
      source: trace.citations?.[0].span ?? null,
      used: call ? `${call.name} on ${call.arguments.path}` : null, allowed: trace.expected_behavior.allowed_tools ?? null,
      checks: checks.map(({ type, passed }) => ({ type, passed })),
    };
  }),
});

// Door 24: two constructed orders that differ in one fact, and a judge that gives both the same answer.
const pack = read("eval-forge", "examples/refund_pair_pack.yaml");
const given = JSON.parse(read("eval-forge", "examples/refund_pair_unchanged/responses.json"));
const line = (name) => pack.match(new RegExp(`^ *${name}: (.+)$`, "m"))[1].trim();
save("refunds.json", {
  from: from("eval-forge", "examples/refund_pair_pack.yaml"),
  orders: [["input", "verdict"], ["paired_input", "paired_verdict"]].map(([name, verdict]) => ({ id: line(name), right: line(verdict), judge: given[line(name)].verdict })),
});

// Door 26: what a constructed machine holds, and which of it one log shows in use. Names only.
const used = new Set(read("agent-key-inventory", "examples/usage-2026-09.jsonl").trim().split(/\r?\n/).map((row) => JSON.parse(row).grant));
const listed = read("agent-key-inventory", "README.md").split(/\d+ grant\(s\) an agent run here would inherit/)[1].split("```")[0].trim().split(/\r?\n/);
save("access.json", {
  from: from("agent-key-inventory", "examples/usage-2026-09.jsonl"),
  grants: listed.map((row) => { const [kind, id, where] = row.trim().split(/\s{2,}/); return { id, kind, where, used: used.has(id) }; }),
});

// Door 19: a constructed config with three tool servers, and the review of it.
const config = JSON.parse(read("mcp-security-lab", "examples/claude-desktop-config.json")).mcpServers;
const ranked = [...read("mcp-security-lab", "README.md").matchAll(/^ +\d+ +(\d+) +\w+ +\w+ +(deny|human_approval_required|allow) +(\S+)\s*$/gm)];
if (ranked.length !== 3) throw new Error("The review table in the README has changed shape");
save("servers.json", {
  from: from("mcp-security-lab", "README.md"),
  servers: ranked.map(([, score, verdict, name]) => ({
    name, score: Number(score), verdict, tools: config[name].tools.map(({ name, description }) => ({ name, description })),
  })),
});

// Door 23: signed receipts between made-up parties on example.test, and the public half of each signer.
const receipt = (path) => JSON.parse(read("agent-notary-layer", `conformance/delegation/${path}.json`));
const signers = ["principal-1", "agent-1", "agent-2"];
save("receipts.json", {
  from: from("agent-notary-layer", "conformance/delegation/reject-wrong-grantee/02.json"),
  grant: receipt("reject-wrong-grantee/01"), record: receipt("reject-wrong-grantee/02"), accepted: receipt("accept-two-hop/02"),
  signers: Object.fromEntries(signers.map((name) => [`did:web:example.test/agents/${name}`, read("agent-notary-layer", `keys/did%3Aweb%3Aexample.test%2Fagents%2F${name}.pub`).trim()])),
});
