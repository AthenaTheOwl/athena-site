// Which paragraphs stay when an essay is shortened. Paragraphs are numbered from 1 in page order.
export interface Paragraph { n: number; words: number; section: number; text: string }
export const wordsPerMinute = 230;
export const minutes = (words: number) => Math.max(1, Math.round(words / wordsPerMinute));
export const count = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/** Paragraphs that only make sense together: a title line with its list, an objection with its reply. */
export function groups(paragraphs: Paragraph[]): Paragraph[][] {
  const out: Paragraph[][] = [];
  let joined = false;
  for (const p of paragraphs) {
    const last = out.at(-1);
    if (last && last[0]!.section === p.section && (joined || /^reply\b/i.test(p.text))) last.push(p);
    else out.push([p]);
    joined = /^objection\b/i.test(p.text) || (p.text === p.text.toUpperCase() && /[A-Z]/.test(p.text));
  }
  return out;
}

/** The order in which folded paragraphs come back. Each step helps the section with the smallest share on show. */
export function returnOrder(paragraphs: Paragraph[], keep: number[]): number[][] {
  const kept = new Set(keep);
  const shown = new Map<number, number>(), total = new Map<number, number>();
  for (const p of paragraphs) {
    total.set(p.section, (total.get(p.section) ?? 0) + p.words);
    if (kept.has(p.n)) shown.set(p.section, (shown.get(p.section) ?? 0) + p.words);
  }
  const waiting = groups(paragraphs).map((g) => g.filter((p) => !kept.has(p.n))).filter((g) => g.length);
  const order: number[][] = [];
  while (waiting.length) {
    const share = (g: Paragraph[]) => (shown.get(g[0]!.section) ?? 0) / total.get(g[0]!.section)!;
    let best = 0;
    waiting.forEach((g, i) => { if (share(g) < share(waiting[best]!)) best = i; });
    const [next] = waiting.splice(best, 1);
    const section = next![0]!.section;
    shown.set(section, (shown.get(section) ?? 0) + next!.reduce((sum, p) => sum + p.words, 0));
    order.push(next!.map((p) => p.n));
  }
  return order;
}

/** Paragraph numbers on show for a target length. The hand-picked ones always stay. */
export function visible(paragraphs: Paragraph[], keep: number[], target: number): Set<number> {
  const size = new Map(paragraphs.map((p) => [p.n, p.words]));
  const on = new Set(keep);
  const full = paragraphs.reduce((sum, p) => sum + p.words, 0);
  if (target >= minutes(full)) return new Set(size.keys());
  let words = keep.reduce((sum, n) => sum + (size.get(n) ?? 0), 0);
  if (target <= minutes(words)) return on;
  for (const group of returnOrder(paragraphs, keep)) {
    const more = group.reduce((sum, n) => sum + size.get(n)!, 0);
    if (words + more > target * wordsPerMinute) break;
    group.forEach((n) => on.add(n));
    words += more;
  }
  return on;
}
