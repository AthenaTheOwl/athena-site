// SPDX-License-Identifier: MIT
// This runs against production output before the test build replaces it.
import { basename, join } from "node:path";
import { pages, read, report, walk } from "./lib.mjs";

const dist = process.argv[2] ?? "dist";
const manifest = JSON.parse(read(join(dist, "play/manifest.json")));
const problems = [];
const allowed = new Set(["/play/", "/play/deck/", "/play/sky/", "/play/book/", "/play/extra-50/"]);
const built = pages(dist);
for (const { route, html } of built) {
  if (route.startsWith("/play/") && !allowed.delete(route)) problems.push("unreleased page " + route);
  if (/href=["']\/play\/(city|road|sample)\//.test(html)) problems.push("preview link on " + route);
  if (/id=["']case-(shortfall-fee|delivery-plan|warehouses|two-fits)-/.test(html)) problems.push("machine case on " + route);
}
for (const route of allowed) problems.push("missing " + route);
for (const field of ["machines", "scenes", "excerpts"]) {
  if (manifest[field].length) problems.push("unreleased " + field);
}
if (manifest.jobs.length !== 1 || manifest.jobs[0].id !== "buildout" || manifest.jobs[0].world !== "deck") {
  problems.push("expected only the first deck job");
}
if (manifest.doors.length !== 25 || manifest.playables.length !== 10 || new Set(manifest.playables.map(p => p.essay).filter(Boolean)).size !== 10) problems.push("incomplete door or playable catalogue");
for (const path of walk(dist)) {
  if (/^(city|road|sample|playable|_preview_|dusk|sky-01|near-\d+|far-\d+|street-\d+|land-\w+|hills-\w+)\./.test(basename(path))) {
    problems.push("preview asset " + path);
  }
  if (/\.(m4a|wav|mp3|ogg|opus)$/i.test(path) && path !== join(dist, "play/extra-50/media/clockwork.m4a")) {
    problems.push("unapproved audio " + path);
  }
  if (/\.(js|css)$/i.test(path) && /city-bench|road-quick|Finish the sample|Pull the lever/.test(read(path))) problems.push("preview code " + path);
}
report("check-release", problems, "deck, sky, book and 25 doors");
