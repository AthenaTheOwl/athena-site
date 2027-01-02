// SPDX-License-Identifier: MIT
import { moves, reading } from "./schema";
import portfolio from "../../data/portfolio.json";
import published from "./published.json";

export const favourites = reading.parse(published);

function project(name: string, label: string, path = "") {
  const repo = portfolio.find(entry => entry.name === name);
  if (repo?.github !== "https://github.com/AthenaTheOwl/" + name) {
    throw new Error("Missing public project " + name);
  }
  return { label, url: repo.github + path };
}

const story = project("starforge-narrative-tools", "Starforge Canticles", "/blob/main/prose/act1/10b_roster_roles_and_refusal.md");
const game = project("promotion-vs-pip", "Promotion vs PIP", "/blob/main/rules/v0.md");

export const groups = [
  {
    move: "seats",
    pages: [
      {
        question: "Whose refusal is it?",
        text: "A miner turns down a shift. I’d ask what it costs her. A crew member refuses a job aboard ship. Now I want to know what she spotted.",
        left: story,
        right: project("ai-supply-chain-copilot-prd", "The planner’s veto"),
      },
      {
        question: "Who gets the credit?",
        text: "I found the paper in a newsletter. I cited the paper. If I cancel every subscription I’ve never cited, how do I find the next paper?",
        left: project("source-decay-ledger", "Source Decay Ledger"),
        right: project("commit-provenance", "Who suggested the change?"),
      },
      {
        question: "Can I have my money back?",
        text: "I like the answer yes. Now give me the same answer after the refund has landed and see if the accounts department likes it.",
        left: project("eval-forge", "The refund pair"),
        right: project("agent-notary-layer", "Who authorised it?"),
      },
      {
        question: "Who’s in the lead?",
        text: "I can have the best reputation at the table and four red flags. I’d quite like the minutes of that meeting to include both.",
        left: game,
        right: project("policy-replay", "Two auctions at the ceiling"),
      },
    ],
  },
  {
    move: "costs",
    pages: [
      {
        question: "Can I afford to get better?",
        text: "I’d put the two days of rest on one side of the ledger. On the other I’d put two days of lost wages and two days of interest.",
        left: project("starforge-choicescript-demo", "Starforge · The Debt Clock", "/blob/main/web/mygame/scenes/ch_02_the_debt_clock.txt"),
        right: project("brief-matrix", "The postponed retiree payment"),
      },
      {
        question: "Where do I put fifty parts?",
        text: "With the fee fixed at $65, I save $500 by taking the spares. The supplier gives up $2,400 in profit compared with collecting the penalty. I’d like a word with whoever gets the bonus for my saving.",
        left: project("procurement-negotiation-lab", "The minimum order"),
        right: project("Robust-Facility-Location", "October’s shortfall"),
      },
      {
        question: "Who reads the seven?",
        text: "I have five verdicts that disagree with people and five that change when I swap the answers. Three appear on both lists. I still owe somebody time to read seven pairs.",
        left: project("judge-kappa", "The disputed verdicts"),
        right: project("release-pillar-mapper", "The reviewer’s bill"),
      },
      {
        question: "What would it cost to wait?",
        text: "I’d ask how long the warehouse can live on stock before I pay for a second supplier. Then I’d check whether both suppliers buy from the same factory.",
        left: project("facility-war", "The backup supplier"),
        right: project("multitier-psi", "The shared factory"),
      },
    ],
  },
  {
    move: "later",
    pages: [
      {
        question: "Who’s still at the table?",
        text: "I’ve just put my closest rival out of the running. An excellent move, right up to the point where they start playing Exposures for free from Human Resources.",
        left: game,
        right: project("repo-triage", "The rules for coming back"),
      },
      {
        question: "Who keeps asking?",
        text: "I can explain one awkward request. Give me a month of refusals and I’d want the names on the other side of the desk.",
        left: story,
        right: project("trace-to-eval-cli", "When a passing test fails again"),
      },
      {
        question: "Can I cost everyone the promotion?",
        text: "I’d check who’s one flag away from a performance plan before I play an Exposure. The second person on a plan triggers a hiring freeze.",
        left: game,
        right: project("earnings-pillar-diff", "Next quarter’s trigger"),
      },
      {
        question: "Did we fix it?",
        text: "I can turn a timeout into a test in an afternoon. Six months on I’d be curious whether anyone can quietly drop that test and still report a pass.",
        left: project("dream-replay-cli", "The audit timeout"),
        right: project("eval-forge", "Keeping the test"),
      },
    ],
  },
] as const;

export const stacks = groups.map(({ move, pages }) => {
  const entries = favourites.filter(entry => entry.move === move);
  const start = "shelf-" + move;
  return {
    start,
    heading: moves[move],
    pages: pages.map((page, index) => ({
      ...page,
      id: index ? start + "-" + index : start,
      next: pages[index + 1]?.question,
      nextId: start + "-" + (index + 1),
    })),
    entries: entries.map((entry, index) => ({
      ...entry,
      id: start + "-book-" + index,
      next: entries[index + 1]?.title,
      nextId: start + "-book-" + (index + 1),
    })),
  };
});
