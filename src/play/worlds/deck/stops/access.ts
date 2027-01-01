import { grants, session, used, type Grant } from "./access.model";
import { button, h, logButton, type Stop } from "./stop";

const NAME: Record<string, string> = {
  "aws:profile/default": "Cloud account on AWS", "env:ANTHROPIC_API_KEY": "Model service", "env:GITHUB_TOKEN": "GitHub, from the environment",
  "gh:host/github.com": "GitHub, from its command line tool", "npm:registry/registry.npmjs.org": "Package registry, npm", "ssh:key/id_ed25519": "Server login over SSH",
};
const names = (list: readonly Grant[]) => list.map((grant) => NAME[grant.id]).join("; ");

const stop: Stop = {
  mount(host, ctx) {
    const taken = new Set<string>();
    const list = h("div", { class: "deck-calls" }, ...grants.map((grant) => {
      const toggle = h("button", { type: "button", class: "deck-button toggle pick", "aria-pressed": "false", onclick: () => {
        if (!taken.delete(grant.id)) taken.add(grant.id);
        toggle.setAttribute("aria-pressed", String(taken.has(grant.id)));
        ctx.cue("choose");
      } }, NAME[grant.id]!);
      return toggle;
    }));
    host.append(
      h("p", {}, `An agent is about to start work on this machine. Nobody has handed it anything, and it can still reach ${grants.length} sign-ins that were lying there.`),
      h("h3", {}, "Press the ones you take away first"), list,
      button("Start the session", () => {
        const { broken, idle, closed } = session(taken);
        ctx.cue("turn");
        const seen = ctx.light(used.length / grants.length);
        const heading = h("h3", { tabindex: -1 }, broken.length ? `The work stopped. It needed ${broken.length === 1 ? "one you took" : `${broken.length} you took`} away.`
          : idle.length ? `The work got done, with ${idle.length} spare ${idle.length === 1 ? "sign-in" : "sign-ins"} in reach.` : "The work got done, with nothing spare in reach.");
        host.replaceChildren(heading,
          h("p", {}, `The log shows it used ${used.length} of the ${grants.length}: ${names(used)}.${seen ? " The city shows it now: that share of its windows is still lit." : ""}`),
          broken.length > 0 && h("p", {}, `You took away something it needed: ${names(broken)}.`) || "",
          idle.length > 0 && h("p", {}, `You left these in reach, and it never used them: ${names(idle)}.`) || "",
          closed.length > 0 && h("p", {}, `You were right to take away: ${names(closed)}.`) || "",
          h("p", { class: "deck-limit" }, "The machine and its log are a made-up example. The list holds names and places, never the values."),
          logButton(() => ctx.log({ "Sign-ins in reach": grants.length, "Used": used.length, "Spare ones you took away": `${closed.length} of ${grants.length - used.length}` })));
        heading.focus({ preventScroll: true });
      }, "main"));
  },
};
export default stop;
