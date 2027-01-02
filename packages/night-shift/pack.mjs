// SPDX-License-Identifier: MIT
import {createHash} from "node:crypto";
import {copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {join, resolve} from "node:path";
import {spawnSync} from "node:child_process";
import assert from "node:assert/strict";

const kit = fileURLToPath(new URL(".", import.meta.url));
const site = resolve(kit, "../..");
const out = resolve(process.argv[2]);
const stage = join(out,"night-shift");
const source = join(site,"scripts/play/extra-50");
const read = file => readFileSync(file,"utf8");
const manifest = JSON.parse(read(join(source,"manifest.json")));
mkdirSync(stage);
mkdirSync(join(stage,"icons"));
for (const file of readdirSync(kit)) {
  if (/\.(ts|mjs|py|css|md|json)$/.test(file)) copyFileSync(join(kit,file),join(stage,file));
}
copyFileSync(join(source,"look.py"),join(stage,"look.py"));
copyFileSync(join(source,"faces/OFL.txt"),join(stage,"OFL.txt"));
copyFileSync(join(site,"LICENSE"),join(stage,"LICENSE"));
const icons = manifest.filter(asset => ["load","clock","clerk"].includes(asset.id) || asset.file.endsWith(".woff2"));
assert.equal(icons.length,5);
for (const asset of icons) {
  const file = join(site,"public/play/extra-50/media",asset.file);
  assert.equal(createHash("sha256").update(readFileSync(file)).digest("hex"),asset.sha256);
  copyFileSync(file,join(stage,"icons",asset.file));
  asset.file = "icons/" + asset.file;
}
writeFileSync(join(stage,"manifest.json"),JSON.stringify(icons,null,2)+"\n");
const pack = spawnSync(process.execPath,[process.env.npm_execpath,"pack","--ignore-scripts","--pack-destination",out],
  {cwd:stage,stdio:"inherit"});
if (pack.status !== 0) throw pack.error ?? Error("Packing failed");
