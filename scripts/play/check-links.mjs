// Every internal link, file and anchor on the play and door pages must resolve,
// and so must every link into them from any other page.
import { existsSync, statSync } from "node:fs";
import { pages, read, report, walk } from "./lib.mjs";

const dist = process.argv[2] ?? "dist";
const origin = "https://athena-site-six.vercel.app";
const all = pages(dist);
const jobs = existsSync(`${dist}/play/manifest.json`) ? new Set(JSON.parse(read(`${dist}/play/manifest.json`)).jobs.map((j) => j.id)) : new Set();
const inScope = (path) => /^\/(play|doors)(\/|$)/.test(path);
const ids = (html) => new Set([...html.matchAll(/\s(?:id|name)="([^"]*)"/g)].map((m) => m[1]));

function fileFor(path) {
  const plain = dist + path;
  for (const candidate of [plain, `${plain.replace(/\/$/, "")}/index.html`, `${plain}.html`]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

const problems = [];
let checked = 0;
for (const page of all) {
  const markup = page.html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/g, (block) => block.slice(0, block.indexOf(">") + 1));
  for (const [, raw] of markup.matchAll(/\s(?:href|src)="([^"]*)"/g)) {
    const value = raw.replace(/&amp;|&#38;/g, "&");
    if (/^(mailto:|tel:|data:)/.test(value)) continue;
    const url = new URL(value, origin + page.route);
    if (url.origin !== origin) continue;
    if (!inScope(page.route) && !inScope(url.pathname)) continue;
    checked += 1;
    const file = fileFor(decodeURIComponent(url.pathname));
    const where = `${page.route} links to ${value}`;
    if (!file) { problems.push(`${where}: nothing is built there`); continue; }
    if (url.hash && file.endsWith(".html") && !ids(read(file)).has(decodeURIComponent(url.hash.slice(1)))) problems.push(`${where}: no such anchor`);
    const job = url.searchParams.get("job");
    if (job && !jobs.has(job)) problems.push(`${where}: no job has the id ${job}`);
  }
}
// Astro splits large sites across multiple sitemap files.
const listed = new Set();
for (const file of walk(dist).filter(file => /sitemap.*\.xml$/.test(file))) {
  for (const [, location] of read(file).matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const path = new URL(location, origin).pathname.replace(/\/$/, "");
    listed.add(path);
    if (/^\/play(\/|$)/.test(path)) problems.push(`${file}: includes ${path}`);
  }
}
for (const page of all.filter(page => page.route.startsWith("/doors/"))) {
  if (!listed.has(page.route.replace(/\/$/, ""))) problems.push(`sitemap missing ${page.route}`);
}
if (!all.some((p) => inScope(p.route))) problems.push("no play or door pages in dist: run the build first");
report("check-links", [...new Set(problems)], `${checked} links`);
