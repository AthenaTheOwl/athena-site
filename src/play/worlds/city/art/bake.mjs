// SPDX-License-Identifier: MIT
// Only send lossless intermediates to the shared print pass.
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { build } from "vite";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const scratch = process.env.DISTRICT_PLATES;
if (!scratch) throw new Error("Use scripts/play/blender/build.py to build district art.");
const here = (name) => fileURLToPath(new URL(name, import.meta.url));
const made = await build({ configFile: false, logLevel: "error", build: { write: false, minify: false, lib: { entry: here("paint.ts"), formats: ["es"] } } });
const browser = await chromium.launch({ args: ["--disable-gpu"] });
const page = await browser.newPage();
await page.addScriptTag({ type: "module", content: made[0].output[0].code });
await page.waitForFunction(() => "paint" in window);
const sheet = [];
for (const [id, depth] of [["sky", 0.1], ["far", 0.3], ["near", 0.62], ["street", 1]]) {
  const strips = await page.evaluate((name) => window.paint(name), id);
  let x = 0;
  for (const [i, url] of strips.entries()) {
    const file = `${id}-${String(i + 1).padStart(2, "0")}.webp`, bytes = Buffer.from(url.split(",")[1], "base64");
    writeFileSync(join(scratch, file.replace(".webp", ".png")), bytes);
    const { width, height } = await page.evaluate(async (src) => { const im = new Image(); im.src = src; await im.decode(); return { width: im.naturalWidth, height: im.naturalHeight }; }, url);
    sheet.push({ file, layer: id, depth, x, y: 0, width, height });
    console.log(file, width, height, Math.round(bytes.length / 1000), "KB");
    x += width;
  }
}
writeFileSync(here("layers.json"), JSON.stringify(sheet, null, 1) + "\n");
await browser.close();
