// Dodge's continuous sampling plan (CSP-1), with the formula the essay recomputes. Assumes an inspector who misses nothing.
export const clearance = 20;
/** The highest defect rate that n clean parts in a row still allow, one-sided 95 percent. */
export const stillPossible = (n: number) => 1 - 0.05 ** (1 / n);
/** Share of bad parts shipped and share inspected in the long run. */
export function csp(rate: number, i = clearance, f = 0.1) {
  const pass = (1 - rate) ** i;
  const inspected = f / (f + (1 - f) * pass);
  return { shipped: rate * (1 - inspected), inspected };
}
export function worst(i: number, f: number) {
  let top = { rate: 0, shipped: 0 };
  for (let rate = 0.0005; rate < 1; rate += 0.0005) { const { shipped } = csp(rate, i, f); if (shipped > top.shipped) top = { rate, shipped }; }
  return top;
}

export type Policy = "all" | "tenth" | "none";
export const later = 0.1;
export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** One thousand parts after the machine drifts to one bad part in ten. */
export function shift(policy: Policy, seed: number, parts = 1000) {
  const roll = random(seed);
  let sampling = policy !== "all", clean = 0, shipped = 0, inspected = 0, caughtAt = 0;
  for (let n = 1; n <= parts; n++) {
    const bad = roll() < later;
    const look = policy === "all" || (policy === "tenth" && (!sampling || roll() < 0.1));
    if (!look) { if (bad) shipped++; continue; }
    inspected++;
    if (bad) { caughtAt ||= n; clean = 0; if (policy === "tenth") sampling = false; }
    else if (!sampling && ++clean >= clearance) { sampling = true; clean = 0; }
  }
  return { shipped, inspected, caughtAt };
}
export function many(policy: Policy, runs = 300) {
  const all = Array.from({ length: runs }, (_, seed) => shift(policy, seed + 1));
  const mean = (pick: (r: (typeof all)[number]) => number) => all.reduce((sum, r) => sum + pick(r), 0) / runs;
  const sorted = all.map((r) => r.shipped).sort((a, b) => a - b);
  return { shipped: mean((r) => r.shipped), inspected: mean((r) => r.inspected), low: sorted[Math.floor(runs * 0.05)]!, high: sorted[Math.floor(runs * 0.95)]! };
}
export const policies: { id: Policy; label: string }[] = [
  { id: "none", label: "Stop checking. It has earned it" },
  { id: "tenth", label: "Check one in ten at random, and go back to every part when one fails" },
  { id: "all", label: "Keep checking every part" },
];
export function policyReply(policy: Policy, run: ReturnType<typeof shift>): string {
  switch (policy) {
    case "none": return `You never found out. ${run.shipped} bad parts left the building, and nothing on your desk changed. Zero is the one rate that cannot notice its own mistake.`;
    case "tenth": return `You caught the first bad part at number ${run.caughtAt} and went back to checking everything until ${clearance} in a row came out clean. ${run.shipped} bad parts got past you, and you checked ${run.inspected} of 1,000.`;
    case "all": return `Nothing got past you, and you checked all 1,000. That is what certainty costs here, every day, including the good ones.`;
  }
}
export function stopReply(n: number): string {
  const high = (stillPossible(n) * 100).toFixed(1);
  return n < clearance ? `You stopped after ${n} clean parts. A machine making ${high}% bad parts could still do that about one time in twenty.`
    : n < 59 ? `You waited for ${n} clean parts. That still allows a machine making ${high}% bad parts, about one time in twenty.`
      : `You waited for ${n} clean parts. That is the first count that pushes the limit under 5%, and it took this long.`;
}
