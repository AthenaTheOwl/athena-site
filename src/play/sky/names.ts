const CAPS: Record<string, string> = {
  ai: "AI", llm: "LLM", mcp: "MCP", prd: "PRD", rag: "RAG", os: "OS", rpg: "RPG", mit: "MIT", sdm: "SDM",
  renpy: "Ren'Py", e2e: "end-to-end", bitcoin: "Bitcoin", athena: "Athena", fall20: "fall 2020", leetcode: "LeetCode", starforge: "Starforge",
};

/** "chip-supply-chain-map" becomes "Chip supply chain map". */
export function plainName(name: string): string {
  const text = name.split("-").map((word) => CAPS[word.toLowerCase()] ?? word.toLowerCase()).join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Door text is written in lower case with long dashes. Show it as plain sentences. */
export function plainText(text: string): string {
  const tidy = text.replace(/\s+[\u2013\u2014-]\s+/g, ", ").replace(/(^|[.?!]\s+)(\p{Ll})/gu, (_, before: string, letter: string) => before + letter.toUpperCase());
  return /[.?!]$/.test(tidy) ? tidy : `${tidy}.`;
}

export const STATUS: Record<string, string> = {
  active: "Active", solved: "Solved, a finished case", drawer: "In the drawer", workshop: "In the workshop",
};

/** "31 December 2026", in the visitor's own time zone. */
export function plainDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "date not recorded" : date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
