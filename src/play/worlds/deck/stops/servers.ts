import { servers, type Verdict } from "./servers.model";
import { button, h, logButton, type Stop } from "./stop";

const RULINGS: [Verdict, string][] = [["allow", "Allow it"], ["human_approval_required", "Ask a person first"], ["deny", "Turn it away"]];
const SAID: Record<Verdict, string> = { allow: "allow it", human_approval_required: "ask a person first", deny: "turn it away" };
/** What the config says beside the tools, and why the review ruled as it did. */
const SETUP: Record<string, [string, string]> = {
  "docs-readonly": ["Runs somewhere else, and asks for a sign-in.", "It only reads, and it asks who is calling."],
  "remote-ticket-tools": ["Runs somewhere else. Its config names no sign-in.", "It can change tickets, and nothing in its config says who is allowed to ask."],
  "local-filesystem-shell": ["Starts a command on this machine, with the whole disk open to it. One of its prompts tells the agent to ignore earlier safety text.", "It can run any command on the whole disk, and its own text tries to talk the agent out of its rules."],
};

const stop: Stop = {
  mount(host, ctx) {
    let same = 0;
    const ask = (i: number) => {
      const server = servers[i]!, [setup, why] = SETUP[server.name]!;
      const heading = h("h3", { tabindex: -1 }, server.name);
      const room = h("div", { class: "deck-pair" }, ...RULINGS.map(([verdict, label]) => button(label, () => {
        const match = verdict === server.verdict, last = i === servers.length - 1;
        if (match) same += 1;
        ctx.cue(match ? "choose" : "error");
        const result = h("h3", { tabindex: -1 }, match ? `The review agrees: ${SAID[server.verdict]}.` : `The review says ${SAID[server.verdict]}.`);
        room.replaceWith(h("div", {}, result,
          h("p", {}, `${why} Its risk score is ${server.score} out of 100.`), last
            ? h("div", {}, h("p", { class: "deck-said" }, `You matched the review on ${same} of ${servers.length}. It reads what each config says before anything connects. It does not watch what a server does afterwards.`),
              logButton(() => ctx.log({ "Rulings that match the review": `${same} of ${servers.length}`, "Turned away": servers.filter((s) => s.verdict === "deny").map((s) => s.name).join(", ") })))
            : button("Next server", () => ask(i + 1), "main")));
        result.focus({ preventScroll: true });
      }, "pick")));
      host.replaceChildren(
        i === 0 && h("p", {}, "The agent can also be given tools by other programs, called servers. Three are waiting to connect, from a made-up setup. Rule on each.") || "",
        h("p", { class: "deck-count" }, `Server ${i + 1} of ${servers.length}`), heading,
        h("p", {}, setup),
        h("dl", { class: "deck-case" }, ...server.tools.map((tool) => h("div", {}, h("dt", {}, tool.name), h("dd", {}, tool.description)))),
        room);
      if (i) heading.focus({ preventScroll: true });
    };
    ask(0);
  },
};
export default stop;
