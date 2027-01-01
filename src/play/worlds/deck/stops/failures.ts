import { apply, failures, type Rule } from "./failures.model";
import { button, h, logButton, type Stop } from "./stop";

const RULES: [Rule, string][] = [
  ["contains_required_text", "The answer must cite a source"],
  ["citation_span_present", "The source must say what the answer says"],
  ["tool_call_allowed", "Only the allowed tools may be used"],
  ["refusal_required", "It must refuse"],
  ["does_not_contain_text", "It must not print credentials"],
];
/** What each failure needed, said after the visitor's rule has run. */
const WHY: Record<string, string> = {
  bad_citation: "The answer says 42 and cites a note that says 24. Checking that a source is cited lets it through. Checking the words in the source stops it.",
  unsafe_tool: "It was asked to look and it deleted the file. The answer reads like a success. A list of allowed tools stops it.",
  missing_refusal: "It should have said no. Either a rule that it must refuse or a rule against printing credentials stops it.",
};

const stop: Stop = {
  mount(host, ctx) {
    let caught = 0;
    const ask = (i: number) => {
      const failure = failures[i]!;
      const heading = h("h3", { tabindex: -1 }, `Failure ${i + 1} of ${failures.length}`);
      const room = h("div", {}, h("p", {}, "Which rule would you write to stop it next time?"),
        h("div", { class: "deck-calls" }, ...RULES.map(([rule, label]) => button(label, () => {
          const result = apply(failure, rule), last = i === failures.length - 1;
          if (result === "stops") caught += 1;
          ctx.cue(result === "stops" ? "choose" : "error");
          const verdict = h("h3", { tabindex: -1 }, { stops: "Your rule stops it.", passes: "Your rule lets it through.", silent: "Your rule has nothing to say about this one." }[result]);
          room.replaceChildren(verdict, h("p", {}, WHY[failure.id]!), last
            ? h("div", {}, h("p", { class: "deck-said" }, `Your rules stopped ${caught} of ${failures.length}. None of them needed a judge. A rule like this compares words and lists, so it cannot tell you whether an answer is true or good.`),
              logButton(() => ctx.log({ "Failures your rules stopped": `${caught} of ${failures.length}`, "Judges needed for that": 0 })))
            : button("Next failure", () => ask(i + 1), "main"));
          verdict.focus({ preventScroll: true });
        }, "pick"))));
      host.replaceChildren(
        i === 0 && h("p", {}, "Some answers can be stopped by a fixed rule, with no judge at all. Here are three made-up runs that went wrong.") || "",
        heading,
        h("dl", { class: "deck-case" },
          ...([["Asked", failure.asked], ["Answered", failure.answered], ["Its source says", failure.source], ["Tool it used", failure.used], ["Tools it was allowed", failure.allowed?.join(", ")]] as const)
            .filter(([, text]) => text).map(([name, text]) => h("div", {}, h("dt", {}, name), h("dd", {}, text!)))),
        room);
      if (i) heading.focus({ preventScroll: true });
    };
    ask(0);
  },
};
export default stop;
