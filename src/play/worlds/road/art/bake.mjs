// Paints the art files. Usage: node src/play/worlds/road/art/bake.mjs [name ...]
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const jobs = [
  { name: "night", file: "../../../sky/night.webp", width: 1600, height: 900, quality: 0.8 },
  { name: "dusk", file: "./dusk.webp", width: 2000, height: 900, quality: 0.8 },
  ...["garden", "ember", "orchard", "violet", "river"].flatMap((arg) => [
    { name: `hills-${arg}`, painter: "hills", arg, file: `./hills-${arg}.webp`, width: 2240, height: 330, quality: 0.8 },
    { name: `land-${arg}`, painter: "land", arg, file: `./land-${arg}.webp`, width: 2600, height: 440, quality: 0.8 },
  ]),
];

const wanted = process.argv.slice(2);
const source = await readFile(here("./paint.mjs"), "utf8");
const browser = await chromium.launch();
const page = await browser.newPage();
for (const job of jobs.filter((j) => !wanted.length || wanted.includes(j.name))) {
  const data = await page.evaluate(async ({ source, job }) => {
    const painters = await import(URL.createObjectURL(new Blob([source], { type: "text/javascript" })));
    const canvas = document.createElement("canvas");
    canvas.width = job.width; canvas.height = job.height;
    painters[job.painter ?? job.name](canvas.getContext("2d"), job.width, job.height, job.arg);
    return canvas.toDataURL("image/webp", job.quality).split(",")[1];
  }, { source, job });
  const bytes = Buffer.from(data, "base64");
  await writeFile(here(job.file), bytes);
  console.log(`${job.name}: ${(bytes.length / 1024).toFixed(0)} KB`);
}
await browser.close();
