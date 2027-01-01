// SPDX-License-Identifier: MIT
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
const cwd=fileURLToPath(new URL("../../",import.meta.url));
function run(program,...args) { execFileSync(program,args,{cwd,stdio:"inherit"}); }
if (process.argv.includes("--build")) {
  for (const name of ["extra-50","blender"]) {
    run("uv","run","--project","scripts/play/extra-50","--frozen","python","-B","scripts/play/"+name+"/build.py");
  }
  run(process.execPath,"scripts/play/blender/media.mjs","--write");
}
for (const name of ["extra-50","blender"]) run(process.execPath,"scripts/play/"+name+"/media.mjs");
const manifest = name => JSON.parse(readFileSync(join(cwd,"scripts/play",name,"manifest.json"),"utf8"));
const files = [
  ...manifest("extra-50").map(record => "public/play/extra-50/media/"+record.file),
  ...manifest("blender").map(record => record.file).filter(f => !f.endsWith(".ts")),
];
// An asset outside the usual art subfolders must not bypass the two inventories.
const found = ["src/play","public/play","src/components/play","src/pages/play"].flatMap(folder =>
  readdirSync(join(cwd,folder), {recursive:true,withFileTypes:true})
    .filter(e => e.isFile() && (folder.startsWith("public/") || !/\.(astro|css|gitkeep|html|json|md|mjs|py|ts)$/i.test(e.name)))
    .map(e => join(e.parentPath,e.name).slice(cwd.length).replaceAll("\\","/")));
assert.deepEqual(found.sort(),files.sort(),"Unregistered play asset");
console.log("Verified complete play media inventory.");
