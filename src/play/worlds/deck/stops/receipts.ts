import { accepted, altered, coveredBy, grant, holds, record, short, type Receipt } from "./receipts.model";
import { button, h, logButton, type Stop } from "./stop";

const at = (receipt: Receipt) => receipt.timestamp.slice(11, 16);
const card = (title: string, rows: [string, string][]) => h("div", { class: "deck-receipt" }, h("h3", {}, title),
  h("dl", { class: "deck-case" }, ...rows.map(([name, text]) => h("div", {}, h("dt", {}, name), h("dd", {}, text)))));

const stop: Stop = {
  mount(host, ctx) {
    const papers = h("div", {},
      card(`The grant, ${at(grant)}`, [["Signed by", short(grant.sender_identity)], ["Made out to", short(grant.receiver_identity)]]),
      card(`The record, ${at(record)}`, [["Signed by", short(record.sender_identity)], ["Sent to", short(record.receiver_identity)], ["Leans on", `the ${at(grant)} grant from ${short(record.authorization!.delegator_identity)}`], ["Action", `…${record.action_canonical_hash.slice(-12)}`]]));
    const said = h("div", { "aria-live": "polite" });
    let sound = "checked by the project";

    const judge = (accept: boolean) => {
      const good = accept === coveredBy(record, grant);
      ctx.cue(good ? "choose" : "error");
      const holder = short(grant.receiver_identity), sender = short(record.sender_identity);
      const heading = h("h3", { tabindex: -1 }, good ? "The check turns it away too." : "The check turns it away.");
      host.replaceChildren(heading, papers,
        h("p", {}, `The grant was made out to ${holder}. The record was signed by ${sender}. Nothing here passes the grant from one to the other.`),
        h("p", {}, `At ${at(accepted)} ${short(accepted.sender_identity)} sent a record that leans on the same grant. That one is accepted, because the names match.`),
        h("p", { class: "deck-limit" }, "The parties are made up. The signatures are real ones from the project's test set."),
        logButton(() => ctx.log({ "Signatures that hold": `2 of 2, ${sound}`, "Grant made out to": holder, "Record signed by": sender, "Your ruling": accept ? "accepted it" : "turned it away" })));
      heading.focus({ preventScroll: true });
    };

    const check = button("Check both signatures", () => void (async () => {
      const results = await Promise.all([grant, record, altered(record)].map(holds));
      if (ctx.signal.aborted) return;
      const live = results.every((result) => result !== null);
      if (live && !(results[0] && results[1] && !results[2])) throw new Error("The signatures did not check out as recorded");
      if (live) sound = "checked here";
      ctx.cue("turn");
      check.remove();
      const heading = h("h3", { tabindex: -1 }, "Both signatures hold.");
      said.replaceChildren(heading,
        h("p", {}, live ? "Your browser just checked them. It also tried the record with one digit of its action changed, and that signature failed."
          : "Your browser cannot check this kind of signature, so this is the result the project recorded. With one digit of the action changed, the signature fails."),
        h("p", {}, "So nobody has altered either one. Do you accept the record?"),
        h("div", { class: "deck-pair" }, button("Accept it", () => judge(true), "pick"), button("Turn it away", () => judge(false), "pick")));
      heading.focus({ preventScroll: true });
    })(), "main");
    host.append(h("p", {}, "Something was written to the company ledger. Two signed receipts are on file, and the second one leans on the first."), papers, check, said);
  },
};
export default stop;
