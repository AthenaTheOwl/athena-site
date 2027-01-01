import data from "../data/servers.json";

export type Verdict = "allow" | "human_approval_required" | "deny";
export interface Server { name: string; score: number; verdict: Verdict; tools: { name: string; description: string }[] }
/** Safest first, so the visitor meets the easy one before the hard ones. */
export const servers = [...(data.servers as Server[])].sort((a, b) => a.score - b.score);
