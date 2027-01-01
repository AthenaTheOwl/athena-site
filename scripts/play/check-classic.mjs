// The pages that existed before the play section must carry none of its script or styles.
// Door pages are new, so they are left out. An essay with a playable may load script.
import { pages, report } from "./lib.mjs";

const all = pages(process.argv[2] ?? "dist");
const play = all.filter((p) => p.route.startsWith("/play/"));
const classic = all.filter((p) => !/^\/(play|doors)\//.test(p.route) && !/\sdata-playable\b/.test(p.html));

const assets = (html) => [...html.matchAll(/(?:src|href)="(\/_astro\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
const playOnly = new Set(play.flatMap((p) => assets(p.html)));
const problems = [];
for (const page of classic) {
  for (const asset of assets(page.html)) {
    if (playOnly.has(asset)) problems.push(`${page.route}: loads ${asset}, which belongs to the play pages`);
    else if (asset.endsWith(".js")) problems.push(`${page.route}: loads a script file, ${asset}`);
  }
  if (page.html.includes("astro-view-transitions-enabled")) problems.push(`${page.route}: includes the page router`);
  // The one allowed addition is the short back-button fix.
  for (const [, code] of page.html.matchAll(/<script(?![^>]*application\/)[^>]*>([\s\S]*?)<\/script>/g)) {
    if (/__play|athena\.play|data-play/.test(code) && code.length > 160) problems.push(`${page.route}: carries play script inline (${code.length} characters)`);
  }
}
if (!play.length) problems.push("no /play/ pages in dist: run the build first");
report("check-classic", problems, `${classic.length} existing pages`);
