import meta from "../../../data/play/playables/pass-every-time.json";
import type { PlayableModule } from "../../contracts";
import { h, openForm, sureLabel } from "../kit/form";
import { costReply, firstTry, groups, handReply, hireReply, jobs, type Cost, type Hand, type Hire } from "./model";

const wall = (parts: [string, number][], label: string) => h("div", { class: "wall", role: "img", "aria-label": label },
  ...parts.flatMap(([kind, n]) => Array.from({ length: n }, () => h("i", { class: kind }))));

const playable: PlayableModule = {
  mount: (host, ctx) => openForm(host, ctx, {
    tag: "Scorecard, one applicant",
    title: meta.title, sources: meta.sources,
    note: `The applicant is a software agent. The work is ${jobs} business jobs: refunds, bookings, insurance claims and internal requests.`,
    fields: [["Solved on the first try", "65.36%"], ["Your decision"], ["Jobs it may do alone"]],
    begin(form) {
      const meet = form.step("The score is good", h("p", {}, "It was the strongest of twelve models tested. Nothing else is on the card."));
      form.call(meet, {
        legend: "Do you take it on?", sure: true, commit: "Decide",
        options: [{ id: "hire" as Hire, label: "Yes, that is a strong score" }, { id: "pass" as Hire, label: "No, one in three goes wrong" }, { id: "again" as Hire, label: "First tell me how it does on the same job twice" }],
        done(hire, confidence) {
          form.fill("Your decision", { hire: "Taken on", pass: "Turned down", again: "Asked for repeat runs" }[hire]);
          const sorted = form.step("Twenty shifts later", h("p", { class: "reply" }, hireReply[hire]),
            h("p", {}, `First shift. Each square is a job, and ${firstTry} are done.`), wall([["good", firstTry], ["bad", jobs - firstTry]], `${firstTry} jobs done, ${jobs - firstTry} not done`),
            h("p", {}, "All twenty shifts, sorted."), wall([["good", groups.always], ["mixed", groups.sometimes], ["bad", groups.never]], `${groups.always} always right, ${groups.sometimes} sometimes right, ${groups.never} never right`),
            h("ul", { class: "legend" }, h("li", {}, h("i", { class: "good" }), `${groups.always} right every time`), h("li", {}, h("i", { class: "mixed" }), `${groups.sometimes} right some of the time`), h("li", {}, h("i", { class: "bad" }), `${groups.never} never right`)),
            h("p", { class: "note" }, "Group sizes are worked out from the published rates: 25.25% solved all twenty times and 91.12% at least once. The squares stand for totals. Results for single jobs were not published."));
          form.call(sorted, {
            legend: "Which jobs would you let it do with nobody watching?", commit: "Hand them over",
            options: [{ id: "always" as Hand, label: "Only the ones it got right every time" }, { id: "both" as Hand, label: "Those and the ones it gets right sometimes" }, { id: "none" as Hand, label: "None of them" }],
            done(hand) {
              form.fill("Jobs it may do alone", String({ always: groups.always, both: groups.always + groups.sometimes, none: 0 }[hand]));
              const last = form.step("What a mistake costs", h("p", { class: hand === "both" ? "reply hot" : "reply" }, handReply[hand]), h("p", {}, "The same test gives 91%, 65% and 25%. Which one you should read depends on the work."));
              form.call(last, {
                legend: "What happens when it gets one wrong in your office?", commit: "Finish the card",
                options: [{ id: "redo" as Cost, label: "Somebody sees it and asks again" }, { id: "account" as Cost, label: "It has already changed a customer's account" }],
                done(cost) {
                  const end = form.step("The card, completed", h("p", { class: "reply" }, costReply[cost]),
                    h("p", {}, `You made the first call on one number and called it ${sureLabel(confidence)}. Before the next one, run the system you would ship, with its retries and checks, on the same job many times, and write down the rate you will accept first.`));
                  form.finish(end, { decision: hire, alone: hand, cost, confidence: confidence ?? 0 });
                },
              });
            },
          });
        },
      });
    },
  }),
};
export default playable;
