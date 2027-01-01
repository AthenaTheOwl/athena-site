// SPDX-License-Identifier: MIT
// Only send lossless intermediates to the shared print pass.
import { join } from "node:path";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const scratch = process.env.DISTRICT_PLATES;
if (!scratch) throw new Error("Use scripts/play/blender/build.py to build district art.");
const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const jobs = [
  { name: "night", width: 1600, height: 900 },
  { name: "dusk", width: 2000, height: 900 },
  ...["garden", "ember", "orchard", "violet", "river"].flatMap((arg) => [
    { name: `hills-${arg}`, painter: "hills", arg, width: 2240, height: 330 },
    { name: `land-${arg}`, painter: "land", arg, width: 2600, height: 440 },
  ]),
];

const wanted = process.argv.slice(2);
const source = await readFile(here("./paint.mjs"), "utf8");
const browser = await chromium.launch({ args: ["--disable-gpu"] });
const page = await browser.newPage();
for (const job of jobs.filter((j) => !wanted.length || wanted.includes(j.name))) {
  const data = await page.evaluate(async ({ source, job }) => {
    const painters = await import(URL.createObjectURL(new Blob([source], { type: "text/javascript" })));
    const canvas = document.createElement("canvas");
    canvas.width = job.width; canvas.height = job.height;
    painters[job.painter ?? job.name](canvas.getContext("2d"), job.width, job.height, job.arg);
    return canvas.toDataURL("image/png").split(",")[1];
  }, { source, job });
  const bytes = Buffer.from(data, "base64");
  await writeFile(join(scratch, job.name + ".png"), bytes);
  console.log(`${job.name}: ${(bytes.length / 1024).toFixed(0)} KB`);
}
await browser.close();
