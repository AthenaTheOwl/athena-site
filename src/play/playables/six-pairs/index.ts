import meta from "../../../data/play/playables/six-pairs.json";
import type { PlayableModule } from "../../contracts";
import { h, openForm, sureLabel } from "../kit/form";
import { firstCount, gaugeReply, judge, pairs, reversals, rounds, trustReply, type Side, type Trust } from "./model";

const playable: PlayableModule = {
  mount: (host, ctx) => openForm(host, ctx, {
    tag: "Gauge study, one judge",
    title: meta.title, sources: meta.sources,
    note: "Each card shows one question and two answers written by AI models. Pick the better answer. There are nine cards, and most take a few seconds.",
    fields: [["Judge", "You"], ["Cards judged", "0 of 9"], ["Verdicts that changed"]],
    begin(form) {
      const sides: Side[] = [];
      const card = form.step("Card 1 of 9");
      const title = card.querySelector("h3")!;
      const body = h("div", {});
      card.append(body);
      const show = () => {
        const round = rounds[sides.length]!;
        const [left, right] = round.swapped ? [round.pair.b, round.pair.a] : [round.pair.a, round.pair.b];
        title.textContent = `Card ${sides.length + 1} of 9`;
        const answer = (text: string, name: string, side: Side) => { const box = h("div", { class: "answer" }, h("h4", {}, name), h("p", {}, text)); form.button(box, `${name} is better`, () => judgeIt(side)); return box; };
        body.replaceChildren(h("p", { class: "question" }, round.pair.question), h("div", { class: "pair" }, answer(left, "Answer 1", "first"), answer(right, "Answer 2", "second")));
        form.button(body, "No real difference", () => judgeIt("same")).className = "again";
      };
      const judgeIt = (side: Side) => {
        sides.push(side);
        form.cue("page");
        form.fill("Cards judged", `${sides.length} of 9`);
        if (sides.length < rounds.length) { show(); title.focus({ preventScroll: true }); title.scrollIntoView({ block: "nearest" }); return; }
        title.textContent = "All nine judged";
        body.replaceChildren(h("p", {}, "Thank you. There were six pairs."));
        const result = reversals(sides), changed = result.filter((r) => r.changed).length;
        form.fill("Verdicts that changed", `${changed} of 3`);
        const say = (v: string) => ({ a: "One answer", b: "The other", same: "No difference" })[v]!;
        const reveal = form.step("Three cards came back", h("p", {}, "The last three were cards you had already seen, with the two answers swapped."),
          h("p", { class: changed ? "reply hot" : "reply" }, gaugeReply(changed)),
          h("table", {}, h("thead", {}, h("tr", {}, ...["Question", "First time", "Second time"].map((t) => h("th", { scope: "col" }, t)))),
            h("tbody", {}, ...result.map((r) => h("tr", { class: r.changed ? "off" : "" }, h("td", {}, `${pairs.find((p) => p.id === r.id)!.question.slice(0, 60)}…`), h("td", {}, say(r.before)), h("td", {}, r.changed ? say(r.after) : "The same"))))),
          h("p", {}, `You chose the answer on the left, or on top, ${firstCount(sides)} times out of nine.`),
          h("p", {}, `GPT-4 was shown ${judge.verdicts.toLocaleString("en-US")} pairs both ways round, and its verdict changed on ${judge.changed}. These six were picked from those ${judge.changed}, so they are harder than most.`));
        form.call(reveal, {
          legend: "You have to rank ten models next week. Who does the grading?", sure: true, commit: "Appoint the judge",
          options: [{ id: "machine" as Trust, label: "The AI judge" }, { id: "me" as Trust, label: "People like me" }, { id: "check" as Trust, label: "Whoever passes this test first" }],
          done(trust, confidence) {
            const end = form.step("The study, signed", h("p", { class: "reply" }, trustReply[trust]),
              h("p", {}, `You called that ${sureLabel(confidence)}. Qualify the judge. Then qualify the humans you qualified it against.`));
            form.finish(end, { changed, firstSide: firstCount(sides), judge: trust, confidence: confidence ?? 0 });
          },
        });
      };
      show();
    },
  }),
};
export default playable;
