import type { DoorEntry, EssayEntry, Excerpt, Fold, Job, MachineCopy, Manifest, PlayableMeta, Scene } from "../contracts";

export interface ManifestInput {
  doors: { n: string; name: string; status: string; url: string; hook: string; for?: DoorEntry["lines"] }[];
  portfolio: { name: string }[];
  liveUrls: Record<string, { live: string | null }>;
  connections: { edges: { from: string; to: string }[] };
  cityDoors: string[];
  essays: Omit<EssayEntry, "doors" | "playable">[];
  essayDoors: Record<string, string[]>;
  folds: Fold[];
  jobs: Job[]; machines: MachineCopy[]; scenes: Scene[]; playables: PlayableMeta[]; excerpts: Excerpt[];
}

/** Pure, so tests can feed it bad data. Throws one error that lists every problem. */
export function assemble(input: ManifestInput): Manifest {
  const problems: string[] = [];
  const byName = new Map(input.doors.map((d) => [d.name, d.n]));
  const doorIds = new Set(input.doors.map((d) => d.n));
  const slugs = new Set(input.essays.map((e) => e.slug));
  const playableIds = new Set(input.playables.map((p) => p.id));
  const portfolio = new Set(input.portfolio.map((p) => p.name));

  const unique = (kind: string, ids: string[]) => {
    const seen = new Set<string>();
    for (const id of ids) { if (seen.has(id)) problems.push(`${kind}: duplicate id "${id}"`); seen.add(id); }
  };
  const door = (where: string, id: string) => { if (!doorIds.has(id)) problems.push(`${where}: unknown door "${id}"`); };
  const playable = (where: string, id?: string) => { if (id && !playableIds.has(id)) problems.push(`${where}: unknown playable "${id}"`); };

  unique("doors", input.doors.map((d) => d.n));
  unique("essays", input.essays.map((e) => e.slug));
  for (const kind of ["jobs", "machines", "scenes", "playables", "excerpts"] as const) unique(kind, input[kind].map((x) => x.id));

  input.cityDoors.forEach((id) => door("worlds.json", id));
  for (const d of input.doors) if (!portfolio.has(d.name)) problems.push(`doors: "${d.name}" is missing from portfolio.json`);
  for (const [slug, ids] of Object.entries(input.essayDoors)) {
    if (!slugs.has(slug)) problems.push(`essay-doors: unknown essay "${slug}"`);
    ids.forEach((id) => door(`essay-doors ${slug}`, id));
  }
  unique("folds", input.folds.map((f) => f.essay));
  for (const fold of input.folds) if (!slugs.has(fold.essay)) problems.push(`fold: unknown essay "${fold.essay}"`);
  for (const job of input.jobs) {
    const where = `job ${job.id}`;
    door(where, job.caseDoor);
    if (!job.steps.length) problems.push(`${where}: has no steps`);
    job.steps.forEach((step, i) => {
      if (!step.door) problems.push(`${where} step ${i + 1}: has no target door`);
      else door(`${where} step ${i + 1}`, step.door);
      playable(`${where} step ${i + 1}`, step.playable);
    });
  }
  for (const [kind, items] of [["job", input.jobs], ["machine", input.machines]] as const) {
    for (const item of items) {
      unique(`${kind} ${item.id} calls`, item.calls.map((call) => call.id));
      if (new Set(item.calls.map((call) => call.reply)).size < Math.max(2, item.calls.length)) {
        problems.push(`${kind} ${item.id}: needs at least two calls, each with its own reply`);
      }
    }
  }
  for (const m of input.machines) door(`machine ${m.id}`, m.door);
  for (const s of input.scenes) if (s.door) door(`scene ${s.id}`, s.door);
  const doorPlayable = new Map<string, string>();
  const essayPlayable = new Map<string, string>();
  for (const p of input.playables) {
    p.doors.forEach((id) => { door(`playable ${p.id}`, id); if (!doorPlayable.has(id)) doorPlayable.set(id, p.id); });
    if (p.essay) {
      if (!slugs.has(p.essay)) problems.push(`playable ${p.id}: unknown essay "${p.essay}"`);
      essayPlayable.set(p.essay, p.id);
    }
  }

  const pairs = new Map<string, [string, string]>();
  for (const { from, to } of input.connections.edges) {
    const a = byName.get(from), b = byName.get(to);
    if (!a || !b || a === b) continue;
    const pair: [string, string] = a < b ? [a, b] : [b, a];
    pairs.set(pair.join("-"), pair);
  }
  const links = [...pairs.values()].sort((x, y) => x.join().localeCompare(y.join()));
  if (problems.length) throw new Error(`Play manifest has ${problems.length} problem(s):\n- ${problems.join("\n- ")}`);

  const city = new Set(input.cityDoors);
  return {
    doors: input.doors.map((d) => ({
      id: d.n, name: d.name, status: d.status, hook: d.hook, lines: d.for ?? {},
      world: city.has(d.n) ? "city" as const : "deck" as const,
      repo: d.url, live: input.liveUrls[d.name]?.live ?? null, page: `/doors/${d.n}/`,
      linked: links.flatMap(([a, b]) => (a === d.n ? [b] : b === d.n ? [a] : [])),
      playable: doorPlayable.get(d.n),
    })),
    links,
    essays: input.essays.map((e) => ({ ...e, doors: input.essayDoors[e.slug] ?? [], playable: essayPlayable.get(e.slug) })),
    jobs: input.jobs, machines: input.machines, scenes: input.scenes, playables: input.playables, excerpts: input.excerpts,
  };
}
