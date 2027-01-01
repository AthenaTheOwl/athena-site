import data from "../data/leads.json";

export interface Lead { title: string; url: string; arrived: string; dated: string; week: string[]; inWeek: boolean }
export type Verdict = "run" | "hold";
export const leads: Lead[] = data.leads;
export const week52 = data.week52;

/** A lead may run only when its own page is dated inside the week the brief covers. */
export const ruling = (lead: Lead): Verdict => (lead.inWeek ? "run" : "hold");
export const daysOld = (lead: Lead): number => Math.round((Date.parse(lead.arrived) - Date.parse(lead.dated)) / 86_400_000);
export const score = (answers: readonly Verdict[]): number => answers.filter((answer, i) => answer === ruling(leads[i]!)).length;
