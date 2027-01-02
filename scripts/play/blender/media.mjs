// SPDX-License-Identifier: MIT
// Verify the inputs as well as the output bytes, without needing a renderer in CI.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const place = "scripts/play/blender/";
const register = place + "manifest.json";
const worlds = "src/play/worlds/";
const read = file => readFileSync(join(root, file));
const text = file => read(file).toString("utf8").replaceAll("\r\n", "\n");
const sha = data => createHash("sha256").update(data).digest("hex");
const shared = [place + "build.py", place + "stock.py", "scripts/play/extra-50/look.py",
  "scripts/play/extra-50/uv.lock", "src/play/grid.json"];
const manifest = [];

function record(world, id, seed, painted = false) {
  const art = worlds + world + "/art/";
  const file = (id === "night" ? "src/play/sky/" : art) + id + ".webp";
  const raw = read(file);
  assert(raw.toString("ascii", 0, 4) === "RIFF" && raw.toString("ascii", 8, 12) === "WEBP"
    && raw.readUInt32LE(4) + 8 === raw.length, "Invalid plate " + file);
  const inputs = painted ? [art + "bake.mjs", ...(world === "city"
    ? [art + "paint.ts", worlds + "city/plan.ts"] : [art + "paint.mjs"]), "package-lock.json"]
    : [place + world + ".py"];
  manifest.push({
    id: world + "/" + id, file, kind: "plate", origin: "made",
    tool: painted ? "Chromium canvas / Pillow" : "Blender Cycles / Pillow",
    version: painted ? "Chromium 1260 (Playwright 1.66.1) / Pillow 13.0.0" : "5.3.1 / Pillow 13.0.0",
    script: inputs[0], seed, upstream_url: null, licence: "CC BY 4.0", checked_on: "2027-01-01",
    sha256: sha(raw), bytes: raw.length,
    derived_from: [...inputs, ...shared].map(path => ({ path, sha256: sha(text(path)) })),
  });
}
for (const id of ["relay", "uplink", "cooler"]) record("deck", id, 1731);
for (const id of ["dial", "escapement", "pinion"]) record("city", "clock-" + id, 1731);
record("road", "arch", 1731);
record("road", "ferry", 730);
for (const id of ["sky-01", "far-01", "far-02", "near-01", "near-02", "street-01", "street-02"]) {
  record("city", id, 23, true);
}
record("road", "night", 41, true);
record("road", "dusk", 7, true);
for (const [i, name] of ["garden", "ember", "orchard", "violet", "river"].entries()) {
  record("road", "hills-" + name, 100 + i, true);
  record("road", "land-" + name, 200 + i, true);
}

const folders = ["src/play/sky/", ...["deck", "city", "road"].map(world => worlds + world + "/art/")];
const files = folders.flatMap(folder => readdirSync(join(root, folder))
  .filter(file => !/\.(md|ts|mjs|json|css)$/.test(file)).map(file => folder + file));
assert.deepEqual(files.sort(), manifest.map(record => record.file).sort(), "Unregistered district art");
for (const world of ["deck", "city", "road"]) {
  const bytes = manifest.filter(r => r.id.startsWith(world + "/")).reduce((sum, r) => sum + r.bytes, 0);
  assert(bytes <= 1200000, world + " art exceeds 1.2 MB");
  console.log(world, bytes, "art bytes");
}

// Scores and cues ship as programs. Hash LF-normalized source, since the
// browser renders the samples locally at the device's own sample rate.
const plates = manifest.length;
const audio = "src/play/audio/";
const synth = ["clock.ts", "clockwork.ts", "engine.ts", "fader.ts", "layers.ts", "mix.ts",
  "output.ts", "scores/index.ts", "scores/shared.ts", "stems.ts", "synth.ts"].map(path => audio + path);
const projects = ["scores/deck.ts", "scores/city.ts", "scores/road.ts", "cues.ts"];
for (const project of projects) {
  const file = audio + project;
  const source = text(file);
  manifest.push({
    id: "audio/" + project.slice(0, -3), file, kind: "audio", origin: "made",
    tool: "Web Audio API / TypeScript", version: "1.0 / 6.0.3", script: file, seed: 72,
    upstream_url: null, licence: "CC BY 4.0", checked_on: "2027-01-01",
    sha256: sha(source), bytes: Buffer.byteLength(source),
    derived_from: ["src/play/clock.ts", "src/play/grid.json", ...synth]
      .map(path => ({ path, sha256: sha(text(path)) })),
  });
}
assert.deepEqual(readdirSync(join(root, audio, "scores")).sort(),
  ["city.ts", "deck.ts", "index.ts", "road.ts", "shared.ts"], "Unregistered score");
assert.deepEqual(readdirSync(join(root, audio), { recursive: true })
  .filter(file => /\.(wav|ogg|opus|flac|webm|aac|mp3|m4a)$/i.test(file)), [], "Unregistered district recordings");

function check(file, expected) {
  if (process.argv.includes("--write")) writeFileSync(join(root, file), expected);
  assert(text(file) === expected, file + " is stale. Rebuild district art.");
}
check(register, JSON.stringify(manifest, null, 2) + "\n");

const mark = "<!-- district-art -->";
const credit = ["## Deck, City and Road", "",
  "Original art and sound by Vignesh Gopalakrishnan · [Asset register](" + register + ")", "",
  ...manifest.map(r => "- [" + r.id + "](" + r.file + ") · " + r.licence)];
const licence = ["## Deck, City and Road", "",
  "The " + plates + " [district plates](" + register + "), three original scores and effects are " +
    manifest[0].licence + ". The source code is MIT."];
for (const [file, body] of [["CREDITS.md", credit], ["LICENSE-CONTENT.md", licence]]) {
  const parts = text(file).split(mark);
  assert([1, 3].includes(parts.length), "Broken generated notice in " + file);
  check(file, parts[0].trimEnd() + "\n\n" + mark + "\n" + body.join("\n") + "\n" + mark + (parts[2] ?? "\n"));
}
console.log("Checked", plates, "district plates,", projects.length, "sound projects and both content notices.");
