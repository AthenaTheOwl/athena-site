// SPDX-License-Identifier: MIT
import type { Job } from "../../contracts";
import type { Progress } from "./progress";
import { h } from "./stops/stop";

// Full stop name, assignment, and the short sign painted on the door.
export const stations: Record<string, [string, string, string]> = {
  "22": ["Power meters", "Test a forecast against the electricity customers actually drew.", "Meters"],
  "12": ["Chip suppliers", "A data center needs chips before it can use power. Could one supplier hold up construction?", "Chips"],
  "18": ["News desk", "Old announcements can make a buildout look bigger. Check which stories really broke this week.", "News"],
};

export const station = (step: Job["steps"][number]) => stations[step.door]?.[0] ?? step.title;
export const purpose = (step: Job["steps"][number]) => stations[step.door]?.[1] ?? "";

/** The same route stays visible on the board, between doors and at the final choice. */
export function route(job: Job, progress: Progress, current: number | null) {
  const steps = [...job.steps.map(station), "Your verdict"];
  return steps.map((label, i) => {
    const step = job.steps[i];
    const saved = step ? progress.readings[i] : progress.call;
    return h("li", { "aria-current": current === i + 1 ? "step" : undefined, class: saved ? "saved" : "" },
      h("span", { class: "deck-marker", "aria-hidden": "true" }, saved ? "✓" : String(i + 1)),
      h("span", {}, h("small", {}, (step ? "Door " + step.door : "Finish") + (saved ? " · Saved" : "")), label));
  });
}

/** Distinguish a measurement from context. Only the meter can answer the question directly. */
export function finding(id: string, now: Progress): string {
  const get = (n: number, key: string) => now.readings[n]?.[key]?.toLocaleString("en-US");
  if (id === "22") {
    const load = get(0, "Drawn (MW)"), approved = get(0, "Approved (MW)");
    return load && approved ? `Peak readings totaled ${load} MW out of ${approved} MW approved.` : "";
  }
  if (id === "12" && get(1, "Taken off the map")) {
    return (get(1, "Changed who leads") === "TSMC" ? "Removing TSMC changed the leader." : "TSMC still led in your tests.")
      + " A supply risk tells us little about power use.";
  }
  if (id === "18" && get(2, "Leads that week")) {
    return `Only ${get(2, "Published that week")} of ${get(2, "Leads that week")} leads were dated that week. Old stories can resurface.`;
  }
  return "";
}
