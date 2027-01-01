import meta from "../../../data/play/playables/sample-line.json";
import type { PlayableModule } from "../../contracts";
import { h, openForm, sureLabel } from "../kit/form";
import { many, policies, policyReply, shift, stillPossible, stopReply, type Policy } from "./model";

const shiftSeed = 7;
const playable: PlayableModule = {
  mount: (host, ctx) => openForm(host, ctx, {
    tag: "Inspection record",
    title: meta.title, sources: meta.sources,
    note: "Parts come down a line and you check them. The line is simulated, and the inspector never misses a bad one.",
    fields: [["Clean parts in a row", "0"], ["Checks after that"]],
    begin(form) {
      let n = 0;
      const tray = h("div", { class: "tray", "aria-hidden": "true" });
      const limit = h("p", { role: "status" }, "Nothing checked yet.");
      const line = form.step("The line is running", h("p", {}, "Check parts until you have seen enough to change how you check."), tray, limit);
      const check = form.button(line, "Check five parts", () => {
        n += 5;
        form.cue("step");
        for (let i = 0; i < 5; i++) tray.append(h("i", {}));
        form.fill("Clean parts in a row", String(n));
        limit.textContent = `${n} checked, ${n} clean.`;
        enough.disabled = false;
        if (n >= 60) check.disabled = true;
      });
      const enough = form.button(line, "I have seen enough", () => {
        check.remove(); enough.remove();
        const choose = form.step("What do you do tomorrow?", h("p", { class: "reply" }, stopReply(n)),
          h("p", {}, "Checking costs you the day. The parts look good."));
        form.call(choose, {
          legend: "How do you check from now on?", sure: true, options: policies, commit: "Set the rule",
          done(policy: Policy, confidence) {
            form.fill("Checks after that", { none: "None", tenth: "One in ten", all: "Every part" }[policy]);
            const run = shift(policy, shiftSeed);
            const out = form.step("The machine drifted overnight", h("p", {}, "From the next morning one part in ten is bad. Nobody tells you. This is the next 1,000 parts."),
              h("p", { class: policy === "none" ? "reply hot" : "reply" }, policyReply(policy, run)),
              h("p", {}, "One run can be lucky. Play the same day many times before you trust it."));
            const more = form.button(out, "Play 300 more days under each rule", () => {
              more.remove();
              const end = form.step("Three hundred days each",
                h("table", {}, h("thead", {}, h("tr", {}, ...["Rule", "Bad parts shipped", "Most days", "Checked"].map((t) => h("th", { scope: "col" }, t)))),
                  h("tbody", {}, ...policies.map(({ id }) => { const m = many(id); return h("tr", {}, h("th", { scope: "row" }, { none: "No checks", tenth: "One in ten", all: "Every part" }[id] + (id === policy ? ", yours" : "")),
                    h("td", {}, m.shipped.toFixed(0)), h("td", {}, `${m.low} to ${m.high}`), h("td", {}, m.inspected.toFixed(0))); }))),
                h("p", {}, "One bad part in ten is close to the worst case for the sampling rule. Over the long run it lets through at most 5.23% of parts, and it returns to full checks by itself. When the machine is good it asks you to look at about one part in eight."),
                h("p", {}, `You stopped counting at ${n}, which still allowed ${(stillPossible(n) * 100).toFixed(1)}% bad. You called your rule ${sureLabel(confidence)}. Step back as far as you like. Never step back to zero.`));
              form.finish(end, { counted: n, rule: policy, shipped: run.shipped, checked: run.inspected, confidence: confidence ?? 0 });
            });
          },
        });
      });
      enough.disabled = true;
    },
  }),
};
export default playable;
