import { describe, expect, it } from "vitest";
import golden from "./chips.golden.json";
import { companies, links, OFFERED, rank } from "./chips.model";
import { first, highest, judgePlan, latest, months, share } from "./grid.model";
import { daysOld, leads, ruling, score, week52 } from "./leads.model";

describe("door 22, approved and drawn megawatts", () => {
  it("holds the twelve published months", () => {
    expect(months).toHaveLength(12);
    expect(latest).toEqual({ month: "2026-11", approved: 9456, drawn: 4833 });
    expect(first).toEqual({ month: "2025-12", approved: 8786, drawn: 4011 });
    expect(highest).toMatchObject({ month: "2026-10", drawn: 5115 });
    expect(Math.round(share(latest) * 100)).toBe(51);
    expect(Math.round(share(first) * 100)).toBe(46);
  });
  it("prices a plan that is too big, too small and exact", () => {
    expect(judgePlan(9456)).toEqual({ planned: 9456, spare: 4623, short: 0, monthsShort: 0 });
    expect(judgePlan(4500)).toEqual({ planned: 4500, spare: 0, short: 333, monthsShort: 2 });
    expect(judgePlan(4833)).toMatchObject({ spare: 0, short: 0, monthsShort: 1 });
  });
});

describe("door 12, the chokepoint ranking", () => {
  const reference = golden as Record<string, Record<string, number>>;
  it("matches the original code for every company", () => {
    expect([companies.length, links.length]).toEqual([89, 211]);
    expect(Object.fromEntries(rank().map((r) => [r.id, r.score]))).toEqual(reference.none);
  });
  it("matches the original code after each of the 89 removals", () => {
    for (const { id } of companies) {
      const scores = Object.fromEntries(rank([id]).map((r) => [r.id, r.score]));
      expect(scores, id).toMatchObject(reference[id]!);
      expect(scores).not.toHaveProperty(id);
    }
  });
  it("changes who comes first only when TSMC goes", () => {
    const changed = companies.filter((c) => rank([c.id])[0]!.id !== "tsmc").map((c) => c.id);
    expect(changed).toEqual(["tsmc"]);
    expect(rank(["tsmc"]).slice(0, 3).map((r) => [r.id, r.score])).toEqual([["samsung-foundry", 100], ["globalfoundries", 98], ["intel-foundry", 83]]);
  });
  it("offers only companies on the map", () => {
    for (const id of OFFERED) expect(companies.some((c) => c.id === id), id).toBe(true);
  });
});

describe("door 18, leads and their dates", () => {
  it("agrees with the recorded verdicts", () => {
    for (const lead of leads) {
      const inside = lead.dated >= lead.week[0]! && lead.dated <= lead.week[1]!;
      expect(inside, lead.title).toBe(lead.inWeek);
      expect(lead.arrived >= lead.dated, lead.title).toBe(true);
    }
    expect(leads.map(ruling)).toEqual(["hold", "run", "hold", "run", "hold"]);
    expect(daysOld(leads[0]!)).toBe(141);
  });
  it("counts right answers", () => {
    expect(score(["hold", "run", "hold", "run", "hold"])).toBe(5);
    expect(score(["run", "run", "run", "run", "run"])).toBe(2);
  });
  it("adds up the recorded week", () => {
    expect(week52).toEqual({ total: 110, inWeek: 34, older: 66, undated: 10 });
    expect(week52.inWeek + week52.older + week52.undated).toBe(week52.total);
  });
});
