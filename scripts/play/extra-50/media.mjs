// SPDX-License-Identifier: MIT
// Independent of the renderer so Linux CI can check a Windows bake without Blender.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";

const here = fileURLToPath(new URL(".", import.meta.url));
const root = resolve(here, "../../..");
const dir = "public/play/extra-50/media";
const sha = data => createHash("sha256").update(data).digest("hex");
const raw = file => readFileSync(join(root, file));
const text = file => raw(file).toString().replaceAll("\r\n", "\n");
const made = "CC BY 4.0";
const ofl = "SIL OFL 1.1";
const source = "scripts/play/extra-50/";
const images = ["clerk","clock","harbour","landing","load","pier","tram","look-1","look-2","look-3","look-4","look-5"];
const fonts = ["BarlowSemiCondensed-Bold","BarlowSemiCondensed-Medium"];
const upstream = "https://raw.githubusercontent.com/google/fonts/main/ofl/barlowsemicondensed/";
const manifest = [];
function record(id, kind, ext, scripts, tool, version, seed, licence = made) {
  const file = id + "." + ext;
  const bytes = raw(dir + "/" + file);
  const inputs = scripts.map(s => source+s);
  inputs.push("src/play/grid.json");
  if (kind === "font") inputs.push(source+"faces/"+id+".ttf", source+"faces/OFL.txt");
  manifest.push({
    id, file, kind, origin:"made", tool, version, script:source+scripts[0], seed,
    upstream_url: kind === "font" ? upstream+id+".ttf" : null, licence, checked_on:"2027-01-01",
    sha256:sha(bytes), bytes:bytes.length,
    derived_from:inputs.map(path => ({path,sha256:sha(path.endsWith(".ttf") ? raw(path) : text(path))})),
  });
}
for (const name of images) {
  const inputs = ["models.py","look.py"];
  if (name === "clerk" || name.startsWith("look-")) inputs.push("owl.py");
  if (name === "harbour") inputs.unshift("harbour.py");
  record(name,"plate","webp",inputs,"Blender Cycles","5.3.1 / Pillow 13.0.0",1731);
}
for (const face of fonts) record(face,"font","woff2",["typecase.py","look.py"],"FontTools","4.61.1 / Barlow Semi Condensed 1.408",null,ofl);
record("clockwork","audio","m4a",["score.py","look.py","build.py"],"NumPy / FFmpeg","2.6.0 / 7.1",17032027);

const files = manifest.map(r => r.file).sort();
assert.deepEqual(readdirSync(join(root,dir)).sort(), files, "Unregistered media in The extra 50");
const sum = list => list.reduce((n,r) => n+r.bytes,0);
const art = manifest.filter(r => r.kind==="plate");
const wide = sum(art.filter(r => !r.id.startsWith("look-")));
const restored = sum(art.filter(r => ["harbour","pier","clock","tram","look-5"].includes(r.id)));
assert(Math.max(wide,restored) <= 500000 && sum(art) <= 1200000);
assert(sum(manifest.filter(r => r.kind==="font")) <= 60000);
assert(sum(manifest.filter(r => r.kind==="audio")) <= 1600000);
const records = source+"manifest.json";
const mark = "<!-- extra-50 -->";
const credits = ["## The extra 50", "", "Night Shift · Vignesh Gopalakrishnan · 2027. [Asset register]("+records+").",
  "", ...manifest.map(r => "- ["+r.file+"]("+dir+"/"+r.file+") · "+r.licence+
     (r.upstream_url ? " · [The Barlow Project Authors, subset from version 1.408]("+r.upstream_url+")" : ""))];
const licences = ["## The extra 50", "",
  "The "+art.length+" original Blender layers and the original score are CC BY 4.0. The "+fonts.length+
  " self-hosted font subsets retain [SIL OFL 1.1]("+source+"faces/OFL.txt). The scripts are MIT."];
function check(path, expected) {
  if (process.argv.includes("--write")) writeFileSync(join(root,path),expected);
  assert(text(path)===expected,path+" is stale. Rebuild The extra 50.");
}
check(records,JSON.stringify(manifest,null,2)+"\n");
for (const [file,body] of [["CREDITS.md",credits],["LICENSE-CONTENT.md",licences]]) {
  const [before, previous, after] = text(file).split(mark);
  assert(previous===undefined || after!==undefined, "Broken generated notice");
  check(file,before.trimEnd()+"\n\n"+mark+"\n"+body.join("\n")+"\n"+mark+(after ?? "\n"));
}
console.log("Checked "+files.length+" named media files and both content notices.");
