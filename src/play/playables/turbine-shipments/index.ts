import meta from "../../../data/play/playables/turbine-shipments.json";
import type { PlayableModule } from "../../contracts";
import { h, openForm } from "../kit/form";
import { readingReply, readings, shipped, signed, statements } from "./model";

const playable: PlayableModule = {
  mount: (host, ctx) => openForm(host, ctx, {
    tag: "Gas turbines, April to June 2026",
    title: meta.title, sources: meta.sources,
    note: "GE Vernova reported shipments, orders and reservations for the second quarter of 2026. A planner needs to know what could have reached a power plant.",
    fields: [["Your shipping figure"], ["Your report"]],
    begin(form) {
      const shipping = form.step("Read the two ledgers",
        h("p", {}, `The sales desk signed ${signed} GW of orders and reservations. The dispatch desk sent out ${shipped} GW of turbines. Both totals cover the same quarter.`));
      form.call(shipping, {
        legend: "How much turbine capacity went out the factory gates?",
        options: [
          { id: "signed", label: readings.signed.label },
          { id: "difference", label: readings.difference.label },
          { id: "shipped", label: readings.shipped.label },
        ],
        commit: "Enter the shipment",
        done(pick) {
          form.fill("Your shipping figure", readings[pick].label);
          const dispatch = form.step("A call from the grid operator",
            h("p", { class: "reply" }, readingReply(pick)));
          form.call(dispatch, {
            legend: "What can you tell the operator about new power on the grid?",
            options: [
              { id: "service", label: statements.service.label },
              { id: "delay", label: statements.delay.label },
              { id: "open", label: statements.open.label },
            ],
            commit: "Send the report",
            sure: true,
            done(report, confidence) {
              form.fill("Your report", statements[report].label);
              const end = form.step("What the evidence covers",
                h("p", { class: "reply" }, statements[report].reply));
              form.finish(end, { picked: pick, report, confidence: confidence!, shippedGW: shipped, signedGW: signed });
            },
          });
        },
      });
    },
  }),
};
export default playable;
