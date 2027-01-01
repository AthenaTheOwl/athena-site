// SPDX-License-Identifier: MIT
import type { Choice, Confidence, Figures, Job, StatePort } from "./contracts";

/** One anchor for the plain HTML, the live call, and the door it links to. */
export const caseSection = (id: string, choice: Choice) => choice.section ?? `case-${id}-${choice.id}`;

export function caseLink(page: string, job: Job, choice: Choice): string {
  return page + "#" + caseSection(job.id, choice);
}

/** Record only the confirmed choice. The reply keeps a real link so the visitor can revisit it. */
export function finishJob(state: StatePort, job: Job, id: string, confidence: Confidence, figures: Figures): Choice {
  const choice = job.calls.find((c) => c.id === id);
  if (!choice) throw new Error("Unknown call for " + job.id);
  state.record(job.world, {
    k: "call.made", subject: `job:${job.id}`, call: id, confidence, outcome: choice.outcome,
    figures, doors: job.steps.map((step) => step.door),
  });
  return choice;
}
