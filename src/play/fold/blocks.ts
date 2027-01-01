/** Top-level paragraphs of an essay's source, in the order the page shows them. For tests. */
export function sourceParagraphs(mdx: string): string[] {
  return mdx.replace(/\r\n/g, "\n").replace(/^---\n[\s\S]*?\n---\n/, "").replace(/<Playable[\s\S]*?<\/Playable>/g, "")
    .split(/\n\s*\n/).map((block) => block.trim())
    .filter((block) => block && !/^(#{1,6} |\||import |<|---$|[-*] |\d+\. |```|> )/.test(block));
}
/** The first six words with punctuation and links removed. */
export const opening = (text: string) =>
  text.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").toLowerCase().replace(/&[a-z]+;/g, " ").split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, "")).filter(Boolean).slice(0, 6).join(" ");
