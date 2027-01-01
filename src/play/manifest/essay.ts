import type { EssayEntry } from "../contracts";

/** Reads the quoted one-line fields the essays use. Throws when one is missing. */
export function readEssay(path: string, text: string): Omit<EssayEntry, "doors" | "playable"> {
  const slug = path.split("/").pop()!.replace(/\.mdx$/, "");
  const block = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? "";
  const field = (name: string): string => {
    const raw = block.match(new RegExp(`^${name}:\\s*(.+?)\\s*$`, "m"))?.[1];
    if (!raw) throw new Error(`Essay ${slug} has no ${name}`);
    if (raw.startsWith('"')) return JSON.parse(raw) as string;
    if (raw.startsWith("'")) return raw.slice(1, -1).replaceAll("''", "'");
    return raw;
  };
  const minutes = Number.parseInt(field("readingTime"), 10);
  if (!Number.isFinite(minutes)) throw new Error(`Essay ${slug} has no reading time in minutes`);
  return { slug, title: field("title"), date: field("date"), minutes };
}
