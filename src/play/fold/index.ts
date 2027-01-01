import { count, minutes, visible, type Paragraph } from "./model";

/** Adds the length slider to one essay. The page is untouched until the reader moves it. */
export function mountFold(host: HTMLElement): void {
  const prose = host.nextElementSibling?.matches(".prose") ? host.nextElementSibling : host.parentElement?.querySelector(".prose");
  const input = host.querySelector<HTMLInputElement>("input");
  const output = host.querySelector("output");
  if (!prose || !input || !output) return;
  const keep: number[] = JSON.parse(host.dataset.keep!);

  const paragraphs: (Paragraph & { node: HTMLElement })[] = [];
  const headings: { node: HTMLElement; section: number }[] = [];
  const attached: { node: HTMLElement; to: number }[] = [];
  let section = 0;
  for (const node of [...prose.children] as HTMLElement[]) {
    if (/^H[1-6]$/.test(node.tagName)) headings.push({ node, section: ++section });
    else if (node.tagName === "P") {
      const text = node.textContent ?? "";
      paragraphs.push({ n: paragraphs.length + 1, words: count(text), section, text, node });
    } else if (!node.hasAttribute("data-playable") && !/^(SCRIPT|STYLE)$/.test(node.tagName)) attached.push({ node, to: paragraphs.length });
  }
  const words = (set: Set<number>) => paragraphs.reduce((sum, p) => sum + (set.has(p.n) ? p.words : 0), 0);
  const full = minutes(words(new Set(paragraphs.map((p) => p.n))));
  const short = minutes(words(new Set(keep)));
  if (!keep.every((n) => paragraphs[n - 1]) || short >= full) return;

  const opened = new Set<number>();
  const hide = (node: HTMLElement, hidden: boolean) => hidden ? node.setAttribute("hidden", "until-found") : node.removeAttribute("hidden");
  const draw = () => {
    const target = input.valueAsNumber;
    const on = visible(paragraphs, keep, target);
    opened.forEach((n) => on.add(n));
    const text = target >= full ? `All ${full} minutes` : `About ${target} of ${full} minutes`;
    output.textContent = text;
    input.setAttribute("aria-valuetext", text);
    prose.querySelectorAll("[data-crease]").forEach((crease) => crease.remove());
    for (const p of paragraphs) hide(p.node, !on.has(p.n));
    for (const a of attached) hide(a.node, a.to > 0 && !on.has(a.to));
    for (const h of headings) hide(h.node, !paragraphs.some((p) => p.section === h.section && on.has(p.n)));
    for (let i = 0; i < paragraphs.length; i++) {
      if (on.has(paragraphs[i]!.n)) continue;
      const run = [paragraphs[i]!];
      while (paragraphs[i + 1] && !on.has(paragraphs[i + 1]!.n)) run.push(paragraphs[++i]!);
      const crease = document.createElement("button");
      crease.type = "button";
      crease.dataset.crease = "";
      crease.textContent = `Unfold ${run.length} paragraph${run.length === 1 ? "" : "s"}`;
      crease.addEventListener("click", () => {
        run.forEach((p) => opened.add(p.n));
        draw();
        run[0]!.node.tabIndex = -1;
        run[0]!.node.focus({ preventScroll: true });
      });
      run[0]!.node.before(crease);
    }
  };

  input.min = String(short);
  input.max = String(full);
  const asked = Number(new URLSearchParams(location.search).get("read"));
  input.value = String(asked >= short && asked <= full ? asked : full);
  input.addEventListener("input", () => {
    opened.clear();
    draw();
    const url = new URL(location.href);
    if (input.valueAsNumber >= full) url.searchParams.delete("read");
    else url.searchParams.set("read", input.value);
    history.replaceState(history.state, "", url);
  });
  // The browser's own search found a word inside a folded paragraph.
  prose.addEventListener("beforematch", (event) => {
    const found = paragraphs.find((p) => p.node === event.target);
    if (found) { opened.add(found.n); draw(); }
  });
  host.hidden = false;
  if (input.valueAsNumber < full) draw();
  else { output.textContent = `All ${full} minutes`; input.setAttribute("aria-valuetext", `All ${full} minutes`); }
}
