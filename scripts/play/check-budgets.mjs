// Size limits from the architecture notes that can be read from files. What a page
// actually downloads is measured in the browser by tests-web/budgets.spec.ts.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { build } from "vite";
import { gzipSize, KB, pages, report, sizeOf, slashes, walk } from "./lib.mjs";

const problems = [];
let checked = 0;
const show = (bytes) => `${(bytes / KB).toFixed(1)} KB`;
const limit = (what, bytes, max) => {
  checked += 1;
  console.log(`  ${what}: ${show(bytes)} of ${show(max)}`);
  if (bytes > max) problems.push(`${what} is ${show(bytes)}, over the ${show(max)} limit`);
};
const folders = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : []);

// Script per world and per playable, bundled alone so one cannot hide behind another.
async function bundle(entry) {
  const result = await build({
    configFile: false,
    logLevel: "error",
    build: {
      write: false,
      assetsInlineLimit: 0,
      rollupOptions: { input: resolve(entry), preserveEntrySignatures: "strict" },
    },
  });
  const output = (Array.isArray(result) ? result : [result]).flatMap((part) => part.output);
  const script = output.filter((o) => o.type === "chunk").reduce((sum, o) => sum + gzipSize(o.code), 0);
  const assets = output.filter((o) => o.type === "asset" && !o.fileName.endsWith(".css")).reduce((sum, o) => sum + Buffer.byteLength(o.source), 0);
  return { script, assets };
}

for (const id of folders("src/play/worlds")) {
  const entry = `src/play/worlds/${id}/index.ts`;
  if (existsSync(entry)) limit(`world ${id} script, gzipped`, (await bundle(entry)).script, 60 * KB);
  limit(`world ${id} art`, walk(`src/play/worlds/${id}/art`).filter((f) => !/\.(md|json)$/.test(f)).reduce((s, f) => s + sizeOf(f), 0), 1.2 * KB * KB);
}
for (const id of folders("src/play/playables")) {
  const entry = `src/play/playables/${id}/index.ts`;
  if (!existsSync(entry)) continue;
  const { script, assets } = await bundle(entry);
  limit(`playable ${id} script, gzipped`, script, 40 * KB);
  limit(`playable ${id} assets`, assets, 150 * KB);
}

// Images: no side over 4096 pixels. PNG and WebP cover the art rules; others are rejected.
function imageSize(file) {
  const b = readFileSync(file);
  if (b.toString("ascii", 1, 4) === "PNG") return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b.toString("ascii", 8, 12) !== "WEBP") return null;
  const kind = b.toString("ascii", 12, 16);
  if (kind === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  if (kind === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (kind === "VP8L") { const bits = b.readUInt32LE(21); return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1]; }
  return null;
}
for (const file of walk("src/play").filter((f) => /\.(png|webp|jpe?g|gif|avif)$/i.test(f))) {
  const name = slashes(relative(".", file));
  const size = imageSize(file);
  checked += 1;
  if (!size) problems.push(`${name}: save art as WebP or PNG`);
  else if (Math.max(...size) > 4096) problems.push(`${name}: ${size.join(" x ")} has a side over 4096 pixels`);
}

// Fonts and sound.
const fonts = walk("src/play").filter((f) => /\.(woff2?|ttf|otf)$/i.test(f));
limit("fonts in src/play", fonts.reduce((s, f) => s + sizeOf(f), 0), 60 * KB);
if (fonts.length > 2) problems.push(`${fonts.length} font files in src/play, the limit is two`);
const sound = walk("src/play/audio").map(slashes).filter((f) => /\.(m4a|mp3|ogg|opus|wav|aac)$/i.test(f) && !/voice/i.test(f));
for (const world of ["deck", "city", "road"]) {
  limit(`${world} sound without voice`, sound.filter((f) => f.split("/").some((part) => part.startsWith(world))).reduce((s, f) => s + sizeOf(f), 0), 1.6 * KB * KB);
}
limit("all sound without voice", sound.reduce((s, f) => s + sizeOf(f), 0), 3 * 1.6 * KB * KB);

// Existing pages keep their small stylesheet.
const dist = "dist";
const home = pages(dist).find((p) => p.route === "/");
if (!home) problems.push("dist has no home page: run the build first");
else {
  const sheets = [...home.html.matchAll(/href="(\/[^"]+\.css)"/g)].map((m) => m[1]);
  limit("home stylesheet, gzipped", sheets.reduce((s, href) => s + gzipSize(readFileSync(dist + href)), 0), 8 * KB);
}
report("check-budgets", problems, `${checked} limits`);
