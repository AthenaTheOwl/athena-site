// New copy uses plain sentences: no em dashes, and none of the banned phrases.
import { spawnSync } from "node:child_process";
import { relative } from "node:path";
import { read, report, slashes, walk } from "./lib.mjs";

const places = ["src/play", "src/data/play", "src/pages/play", "src/pages/doors", "src/components/play", "src/layouts/Play.astro"];
const files = places
  .flatMap((place) => (place.endsWith(".astro") ? [place] : walk(place)))
  .filter((f) => /\.(astro|ts|json|md|mdx|css)$/.test(f))
  .map((f) => slashes(relative(".", f)));

const problems = files.flatMap((file) =>
  read(file).split("\n").flatMap((line, i) => (/—|&mdash;/.test(line) || (file.endsWith(".json") && line.includes("\\u2014")) ? [`${file}:${i + 1}: em dash`] : [])),
);

const copy = files.filter((f) => /\.(astro|json)$/.test(f));
const python = process.platform === "win32" ? "python" : "python3";
const lint = spawnSync(python, ["scripts/voice_lint.py", ...copy.flatMap((f) => ["--target", f.replace(/[[\]]/g, "[$&]")])], { encoding: "utf8" });
if (lint.status !== 0) problems.push(`voice lint failed:\n${lint.stdout}${lint.stderr}${lint.error ?? ""}`);
report("check-copy", problems, `${files.length} files`);
