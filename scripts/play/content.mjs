// Rule 1: no job, machine or playable ships without a visible source and a reply that depends on the choice.
// This checks the data files. It cannot check that a figure is true or that a link says what the text says.

const filled = (value) => typeof value === "string" && value.trim() !== "";

function sourceProblems(where, sources) {
  if (!Array.isArray(sources) || sources.length === 0) return [`${where}: has no source`];
  return sources.flatMap((source, i) => {
    const at = `${where} source ${i + 1}`;
    const problems = [];
    if (!filled(source?.label)) problems.push(`${at}: has no label`);
    if (!/^(https:\/\/|\/(essays|doors)\/)\S+$/.test(source?.url ?? "")) problems.push(`${at}: url must be https, or an essay or door page on this site`);
    // A paper has only a year, so a year is enough.
    if (!/\b(19|20)\d{2}\b/.test(source?.date ?? "")) problems.push(`${at}: date must name a year`);
    return problems;
  });
}

function callProblems(where, calls) {
  if (!Array.isArray(calls) || calls.length < 2) return [`${where}: needs at least two choices`];
  const problems = [];
  calls.forEach((call, i) => {
    for (const field of ["id", "label", "outcome", "reply"]) {
      if (!filled(call?.[field])) problems.push(`${where} choice ${i + 1}: has no ${field}`);
    }
  });
  const replies = calls.map((call) => String(call?.reply ?? "").trim());
  if (new Set(replies).size !== replies.length) problems.push(`${where}: two choices share a reply`);
  return problems;
}

/** kind is "jobs", "machines" or "playables". */
export function contentProblems(kind, file, data) {
  const where = file;
  if (!data || typeof data !== "object" || Array.isArray(data)) return [`${where}: must hold one object`];
  if (kind === "playables") {
    const problems = sourceProblems(where, data.sources);
    return data.calls ? [...problems, ...callProblems(where, data.calls)] : problems;
  }
  const problems = callProblems(where, data.calls);
  if (kind === "machines") return [...problems, ...sourceProblems(where, data.sources)];
  if (!Array.isArray(data.steps) || data.steps.length === 0) return [...problems, `${where}: has no steps`];
  return [...problems, ...data.steps.flatMap((step, i) => sourceProblems(`${where} step ${i + 1}`, step?.sources))];
}
