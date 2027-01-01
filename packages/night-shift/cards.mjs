// SPDX-License-Identifier: MIT
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
import {runnable} from "./cartridge.ts";
import {registerHooks} from "node:module";

// The site's TS imports omit the extension under Astro.
const hook = registerHooks({
  resolve(specifier, context, next) {
    return next(specifier === "./volume" ? "./volume.ts" : specifier, context);
  }
});
const {cartridge} = await import("../../src/play/extra-50/case.ts");
hook.deregister();

const cards = {
  "procurement-negotiation-lab": {
    ...cartridge, scene: "load", lines: ["The extra 50"],
    link: "Check the terms", source: cartridge.sources[0].url,
  },
  "earnings-pillar-diff": {
    role: "Inspector", scene: "clock", lines: ["Which leases", "count?"],
    claim: "Microsoft’s lease commitments fell $24.3 billion in fiscal 2025. Comparing just finance leases against the next year’s total hides $8.6 billion of the fall.",
    link: "Read the correction", path: "README.md#L55-L61",
  },
  "source-decay-ledger": {
    role: "Scout", scene: "clerk", lines: ["Who found", "the paper?"],
    claim: "A newsletter can earn credit for finding a paper while the paper earns the citation.",
    link: "Trace the two records", path: "README.md#L7",
  },
};

const kit = fileURLToPath(new URL(".", import.meta.url));
const site = resolve(kit, "../..");
const [mode, ...folders] = process.argv.slice(2);
if (!["--write","--check"].includes(mode) || !folders.length) throw Error("Use --check or --write and explicit worktree paths.");
for (const folder of folders) {
  const repo = resolve(folder);
  function git(...args) {
    const proc = spawnSync("git", ["-C", repo, ...args], {encoding:"utf8"});
    if (proc.status) throw Error(proc.stderr);
    return proc.stdout.trim();
  }
  const base = git("remote","get-url","origin").replace(/\.git$/, "");
  const name = base.split("/").pop();
  if (!Object.hasOwn(cards, name) || base !== "https://github.com/AthenaTheOwl/" + name
      || git("branch","--show-current") !== "night-shift/" + name) throw Error("Unexpected worktree");
  const card = cards[name];
  const source = card.source ?? base + "/blob/" + git("rev-parse","origin/main") + "/" + card.path;
  const record = {name, role:card.role, claim:card.claim, source, link:card.link,
    scene:card.scene, lines:card.lines, playable:runnable(card),
    map:"https://athena-site-six.vercel.app/labs/?q=" + name};
  const proc = spawnSync("uv", ["run","--project","scripts/play/extra-50","--frozen","python","-B",
    "packages/night-shift/social.py",mode,repo], {cwd:site,input:JSON.stringify(record),encoding:"utf8"});
  if (proc.status !== 0) throw proc.error ?? Error(proc.stderr);
  console.log(name, proc.stdout.trim());
}
