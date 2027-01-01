import { daysOld, leads, ruling, score, week52, type Verdict } from "./leads.model";
import { button, dateWords, h, logButton, type Stop } from "./stop";

const stop: Stop = {
  mount(host, ctx) {
    const answers: Verdict[] = [];
    const room = h("div", {});
    const ask = (i: number) => {
      const lead = leads[i]!;
      const heading = h("h3", { tabindex: -1, class: "deck-headline" }, lead.title);
      const answer = (verdict: Verdict) => {
        answers.push(verdict);
        const good = verdict === ruling(lead), days = daysOld(lead);
        ctx.cue(good ? "choose" : "error");
        const age = days === 0 ? "the same day" : days === 1 ? "one day earlier" : `${days} days earlier`;
        const result = h("p", { class: `deck-said ${good ? "good" : "bad"}`, tabindex: -1 },
          h("strong", {}, good ? "Right. " : "No. "),
          `Its own page is dated ${dateWords(lead.dated)}, ${age}. ${lead.inWeek ? "Inside the week, so it could run." : "Outside the week, so it was held."}`);
        choices.replaceWith(result,
          h("p", {}, h("a", { href: lead.url, rel: "noopener" }, "Read the page")),
          button(i + 1 < leads.length ? "Next headline" : "See the week's count", () => (i + 1 < leads.length ? ask(i + 1) : tally()), "main"));
        result.focus({ preventScroll: true });
      };
      const choices = h("div", { class: "deck-pair" },
        button("Run it", () => answer("run"), "pick"), button("Hold it", () => answer("hold"), "pick"));
      room.replaceChildren(
        h("p", { class: "deck-count" }, `Headline ${i + 1} of ${leads.length}. Arrived ${dateWords(lead.arrived)}, for the week of ${dateWords(lead.week[0]!, false)} to ${dateWords(lead.week[1]!, false)}.`),
        heading, h("details", { class: "deck-date" }, h("summary", {}, "Check publication date"),
          h("p", {}, `The publisher dated this story ${dateWords(lead.dated)}.`)), choices);
      if (i) heading.focus({ preventScroll: true });
    };
    const tally = () => {
      const right = score(answers);
      const heading = h("h3", { tabindex: -1 }, `You got ${right} of ${leads.length}.`);
      room.replaceChildren(heading,
        h("p", {}, `In the week of December 19, ${week52.total} leads reached the brief. By the dates on their own pages, ${week52.inWeek} were published that week, ${week52.older} were older and ${week52.undated} had no date that could be read.`),
        h("p", { class: "deck-limit" }, "Passing the date check only lets a lead be considered. It does not make the claim in it true."),
        logButton(ctx.next, () => ctx.log({ "Headlines you called right": `${right} of ${leads.length}`, "Leads that week": week52.total, "Published that week": week52.inWeek })));
      heading.focus({ preventScroll: true });
    };
    host.append(h("p", {}, "Run a story if it was published during the week shown. Hold it if it was older. Check the date before choosing."), room);
    ask(0);
  },
};
export default stop;
