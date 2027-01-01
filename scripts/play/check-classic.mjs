// The pages that existed before the play section must carry none of its script or styles.
// Door pages are new, so they are left out. An essay with a playable may load script.
import { pages, report } from "./lib.mjs";

const all = pages(process.argv[2] ?? "dist");
const play = all.filter((p) => p.route.startsWith("/play/"));
const classic = all.filter((p) => !/^\/(play|doors)\//.test(p.route) && !/<div data-playable=/.test(p.html));

const assets = (html) => [...html.matchAll(/(?:src|href)="(\/_astro\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
const playOnly = new Set(play.flatMap((p) => assets(p.html)));
const problems = [];
for (const page of classic) {
  for (const asset of assets(page.html)) {
    if (playOnly.has(asset)) problems.push(`${page.route}: loads ${asset}, which belongs to the play pages`);
    else if (asset.endsWith(".js")) problems.push(`${page.route}: loads a script file, ${asset}`);
  }
  if (page.html.includes("astro-view-transitions-enabled")) problems.push(`${page.route}: includes the page router`);
  // The history handler and the reading length controls run inline.
  for (const [, code] of page.html.matchAll(/<script(?![^>]*application\/)[^>]*>([\s\S]*?)<\/script>/g)) {
    // Fold skips an embedded playable when counting essay paragraphs.
    const checked = page.route.startsWith("/essays/") && code.includes("data-fold")
      ? code.replace(/hasAttribute\([`'"]data-playable[`'"]\)/g, "")
      : code;
    if (/__play|athena\.play|data-play/.test(checked) && code.length > 160) problems.push(`${page.route}: carries play script inline (${code.length} characters)`);
  }
}
const held = all.find(page => page.route === "/essays/four-years-and-six-weeks/");
if (!held) problems.push("missing held essay");
else if (/<[a-z]+\s[^>]*\bdata-fold(?:\s|=|>)/.test(held.html)) problems.push(held.route + ": held essay has a slider");
if (!play.length) problems.push("no /play/ pages in dist: run the build first");
// Build the reference with its own dependencies, then compare the two production outputs.
// Keep the exact route and the reason for every allowed change in the CI log.
let compared = 0;
const reference = process.argv[3];
if (reference) {
  const before = pages(reference);
  compared = before.length;
  if (!before.length) problems.push("no pages in the reference build");
  const current = new Map(all.map(page => [page.route, page.html]));
  const previous = new Set(before.map(page => page.route));
  for (const page of all) {
    if (!/^\/(doors|play)\//.test(page.route) && !previous.has(page.route)) problems.push(`${page.route}: new classic page`);
  }
  const changes = new Map([
    ["/", "play invitation and door descriptions"],
    ["/ai-systems/", "door descriptions"],
    ["/writer-engineer/", "door descriptions"],
    ["/factory/", "QA index and source fingerprints"],
    ["/pmt/", "12-level description"],
  ]);
  // Only the history handler, hashed CSS names and Fold markup may vary on
  // ordinary essays. The essay text and all other markup are compared too.
  function strip(html, essay, reasons) {
    const remove = (pattern, name) => {
      html = html.replace(pattern, () => {
        reasons.add(name);
        return "";
      });
    };
    remove(/<script>addEventListener\("popstate",[^<]{1,160}location\.reload\(\)[^<]*<\/script>/, "back-button handler");
    if (essay) {
      remove(/<style>\[data-fold\][^<]*<\/style>/, "Fold styles");
      remove(/<div data-fold [^>]*>[\s\S]*?<\/div>/, "reading length controls");
      remove(/<script type="module">(?:(?!<\/script>)[\s\S])*?data-fold[\s\S]*?<\/script>/, "Fold script");
      html = html.replace(/ data-astro-cid-[a-z0-9]+/g, "");
    }
    return html.replace(/\/_astro\/[^"<>]+\.css"/g, '/_astro/site.css"');
  }
  for (const page of before) {
    const html = current.get(page.route);
    if (!html) { problems.push(`${page.route}: removed from the site`); continue; }
    if (html === page.html) continue;
    const reasons = new Set();
    const essay = /^\/essays\/.+\/$/.test(page.route);
    if (strip(html, essay, reasons) !== strip(page.html, essay, new Set())) {
      if (changes.has(page.route)) reasons.add(changes.get(page.route));
      else if (essay && /<div data-playable=/.test(html)) reasons.add("embedded playable");
      else problems.push(`${page.route}: unlisted byte difference`);
    }
    console.log(`${page.route}  ${[...reasons].join(", ") || "stylesheet name"}`);
  }
}
report("check-classic", problems, `${classic.length} pages checked for extra scripts, ${compared} reference pages compared`);
