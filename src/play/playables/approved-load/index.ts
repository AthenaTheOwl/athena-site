import meta from "../../../data/play/playables/approved-load.json";
import type { PlayableModule } from "../../contracts";
import { h, openForm } from "../kit/form";
import { change, claims, entries, gap, mw, november, october } from "./model";

const playable: PlayableModule = {
  mount: (host, ctx) => openForm(host, ctx, {
    tag: "ERCOT, Texas, November 2026",
    title: meta.title, sources: meta.sources,
    note: "The Texas grid operator reports approved large loads and the sum of their monthly peaks. The group includes data centers and other customers. These totals identify no buyer or site.",
    fields: [["Your November entry"], ["Your finding"]],
    begin(form) {
      const sheet = form.step("Two monthly reports",
        h("p", {}, `October: ${mw(october.approved)} approved. The individual peaks added up to ${mw(october.drawn)}.`),
        h("p", {}, `November: ${mw(november.approved)} approved. The individual peaks added up to ${mw(november.drawn)}.`));
      form.call(sheet, {
        legend: "Your editor wants the sum of the November peaks. Which number goes in the story?",
        options: [
          { id: "approval", label: entries.approval.label },
          { id: "prior", label: entries.prior.label },
          { id: "peaks", label: entries.peaks.label },
        ],
        commit: "File the number",
        done(pick) {
          form.fill("Your November entry", entries[pick].label);
          const question = form.step("A household asks about the gap",
            h("p", { class: "reply" }, entries[pick].reply),
            h("p", {}, `The individual peaks totaled ${mw(november.drawn)} in November, down ${mw(-change)} from October. That left ${mw(gap)} between approvals and the November total.`));
          form.call(question, {
            legend: "Which line can you defend using only the November report?",
            options: [
              { id: "coincident", label: claims.coincident.label },
              { id: "household", label: claims.household.label },
              { id: "limit", label: claims.limit.label },
            ],
            commit: "Answer the reader",
            sure: true,
            done(claim, confidence) {
              form.fill("Your finding", claims[claim].label);
              const end = form.step("What the meters establish",
                h("p", { class: "reply" }, claims[claim].reply),
                h("p", {}, "The report gives no odds for either site in the essay. Those odds need evidence about the buyer and the two applications."));
              form.finish(end, { picked: pick, claim, confidence: confidence!, approvedMW: november.approved, sumOfPeaksMW: november.drawn, changeMW: change });
            },
          });
        },
      });
    },
  }),
};
export default playable;
