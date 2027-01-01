// Eight real items. Headlines are reworded; dates are the first publication of each source.
export interface Item { id: string; headline: string; date: string; note: string; url: string }
export const window = { from: "2026-10-03", to: "2026-10-09" };
export const items: Item[] = [
  { id: "router", headline: "Coding agent picks the cheapest model for each job", date: "2026-10-01", note: "LangChain's own post. It had already run as a pick the week before.", url: "https://www.langchain.com/blog/how-to-build-a-model-router-in-the-harness" },
  { id: "haiku", headline: "Small model's price cut by 90% for short requests", date: "2026-10-07", note: "Anthropic's announcement of Haiku 5.5.", url: "https://www.anthropic.com/claude-haiku-5-5" },
  { id: "csa", headline: "53% of organisations say AI agents overstepped their permissions", date: "2026-04-16", note: "A Cloud Security Alliance survey. Posts were still passing the number around in October without its date.", url: "https://cloudsecurityalliance.org/press-releases/2026/04/16/more-than-half-of-organizations-experience-ai-agent-scope-violations-cloud-security-alliance-study-finds" },
  { id: "quiet", headline: "Agents miss four in ten wrong answers from their tools", date: "2026-10-07", note: "First posted to arXiv inside the week.", url: "https://arxiv.org/abs/2610.10062" },
  { id: "thinkingbox", headline: "Best agent solves only a quarter of office jobs every time", date: "2026-08-20", note: "The paper went up in August. A write-up brought it round again.", url: "https://arxiv.org/abs/2608.19741" },
  { id: "pace", headline: "New method checks where an agent's instructions came from", date: "2026-10-01", note: "Two days before the week opened, and already covered in the last issue.", url: "https://arxiv.org/abs/2610.01349" },
  { id: "hooks", headline: "Coding tool can now block an action when its safety check crashes", date: "2026-10-08", note: "The release notes for Claude Code 2.1.295.", url: "https://github.com/anthropics/claude-code/releases/tag/v2.1.295" },
  { id: "memory", headline: "Researchers give agents a memory that knows who is in the room", date: "2026-09-28", note: "First posted five days before the week opened.", url: "https://arxiv.org/abs/2609.36373" },
];
export const fresh = (item: Item) => item.date >= window.from && item.date <= window.to;
export type Desk = Record<string, "run" | "hold">;
export function score(desk: Desk, checked: ReadonlySet<string>) {
  const ran = items.filter((item) => desk[item.id] === "run");
  return {
    right: items.filter((item) => (desk[item.id] === "run") === fresh(item)).length,
    staleRun: ran.filter((item) => !fresh(item)).length,
    freshHeld: items.filter((item) => fresh(item) && desk[item.id] === "hold").length,
    unchecked: ran.filter((item) => !checked.has(item.id)).length,
    checked: checked.size,
  };
}
export function deskReply(desk: Desk, checked: ReadonlySet<string>): string {
  const s = score(desk, checked);
  if (s.checked === 0) return s.staleRun ? `You never asked for a date, and ${s.staleRun} old ${s.staleRun === 1 ? "story" : "stories"} went out as this week's news. The button was beside every headline.` : `You never asked for a date. No old story went out, but nothing on your desk told you that.`;
  if (s.staleRun) return `You checked ${s.checked} of 8 dates and still ran ${s.staleRun} old ${s.staleRun === 1 ? "story" : "stories"}. ${s.unchecked ? "The ones you did not check look the same as the ones you did." : "You had the date and ran it anyway, which is a choice you can print beside it."}`;
  if (s.freshHeld) return `Nothing old went out. You also held ${s.freshHeld} that ${s.freshHeld === 1 ? "was" : "were"} new this week. You checked ${s.checked} of 8 dates.`;
  return `All eight right, with ${s.checked} dates checked. One field sorted the pile before anyone had to ask whether the stories were true.`;
}
export type Wire = "run" | "hold" | "date";
export const wireReply: Record<Wire, string> = {
  run: "It went out. The stock had opened at $12.30, and within the hour it traded at $3. The story was from 2002. Trading was halted, and the shares closed at $10.92.",
  hold: "You held it, and others did not. The stock had opened at $12.30, and within the hour it traded at $3. The story was from 2002. You were right to wait, and the reason was a date nobody had printed.",
  date: "You asked the one thing the page could not answer. The story was from 2002. Others ran it: the stock had opened at $12.30, and within the hour it traded at $3, before trading was halted.",
};
