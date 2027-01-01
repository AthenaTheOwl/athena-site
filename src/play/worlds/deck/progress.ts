import type { Confidence, Figures, Job, PlayEvent } from "../../contracts";

export interface Progress {
  taken: boolean;
  /** One entry per stop. Empty until the visitor logs a reading there. */
  readings: (Figures | null)[];
  call: { id: string; confidence: Confidence; outcome: string } | null;
}

/** The subject a deck job writes on its call. */
export const subjectOf = (job: Job): `job:${string}` => `job:${job.id}`;

/** Works out where a job stands from the saved log. Taking the job again starts it over. Stops count from 1 in the log. */
export function progressOf(log: readonly PlayEvent[], job: Job): Progress {
  const now: Progress = { taken: false, readings: job.steps.map(() => null), call: null };
  for (const event of log) {
    if (event.k === "job.taken" && event.job === job.id) {
      now.taken = true;
      now.readings = job.steps.map(() => null);
      now.call = null;
    } else if (event.k === "job.step" && event.job === job.id && event.step >= 1 && event.step <= job.steps.length) {
      now.readings[event.step - 1] = event.reading ?? {};
    } else if (event.k === "call.made" && event.confidence && event.subject === subjectOf(job) && job.calls.some((call) => call.id === event.call)) {
      now.call = { id: event.call, confidence: event.confidence, outcome: event.outcome };
    }
  }
  return now;
}

export const nextStop = (progress: Progress): number => progress.readings.findIndex((reading) => reading === null);

/** Doors the visitor has opened anywhere, for the chart. */
export const openedDoors = (log: readonly PlayEvent[]): Set<string> =>
  new Set(log.flatMap((event) => (event.k === "door.opened" ? [event.door] : [])));
