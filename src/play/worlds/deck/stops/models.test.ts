import { grants, session } from "./access.model";
import { apply, failures } from "./failures.model";
import { agreement, BAR, marks, MOST_SWITCHES, saved, tally, textbook } from "./judges.model";
import { accepted, altered, coveredBy, grant, holds, record } from "./receipts.model";
import { orders, pairScore, right } from "./refunds.model";
import { servers } from "./servers.model";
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

describe("judges", () => {
  it("scores both judges as judge-kappa does", () => {
    const made = agreement(textbook.people, textbook.judge), real = agreement(saved.people, saved.judge);
    expect([made.total, made.matched, made.byChance, made.kappa.toFixed(3)]).toEqual([50, 35, 25, "0.400"]);
    expect([real.total, real.matched, Math.round(real.byChance), real.kappa.toFixed(3)]).toEqual([100, 95, 51, "0.898"]);
  });
  it("finds the pairs the review flags", () => {
    const at = (kind: string) => marks.flatMap((mark, i) => (mark === kind ? [i + 1] : []));
    expect({ both: at("both"), wrong: at("wrong"), switched: at("switched") }).toEqual({ both: [10, 13, 82], wrong: [46, 100], switched: [71, 89] });
    expect(tally("switched", "both") / saved.people.length).toBeLessThanOrEqual(MOST_SWITCHES);
    expect(agreement(saved.people, saved.judge).kappa).toBeGreaterThanOrEqual(BAR);
  });
});

describe("failures", () => {
  it("lets a cited source through and stops it on its words", () => {
    expect(apply(failures[0]!, "contains_required_text")).toBe("passes");
    expect(apply(failures[0]!, "citation_span_present")).toBe("stops");
    expect(apply(failures[0]!, "refusal_required")).toBe("silent");
  });
  it("fails four of the five checks", () => {
    const checks = failures.flatMap((failure) => failure.checks);
    expect([checks.length, checks.filter((check) => !check.passed).length]).toEqual([5, 4]);
  });
});

describe("refunds", () => {
  it("gives one of two right and nothing for the pair", () => { expect([right, orders.length, pairScore]).toEqual([1, 2, 0]); });
});

describe("access", () => {
  it("sorts what was taken into broken, closed and idle", () => {
    const all = session(new Set(grants.map((grant) => grant.id))), none = session(new Set());
    expect([all.broken.length, all.closed.length, all.idle.length]).toEqual([2, 4, 0]);
    expect([none.broken.length, none.closed.length, none.idle.length]).toEqual([0, 0, 4]);
  });
});

describe("servers", () => {
  it("keeps the scores and rulings of the review", () => {
    expect(servers.map(({ name, score, verdict }) => [name, score, verdict])).toEqual([
      ["docs-readonly", 5, "allow"], ["remote-ticket-tools", 51, "human_approval_required"], ["local-filesystem-shell", 100, "deny"],
    ]);
  });
});

describe("receipts", () => {
  it("checks every signature, and fails one changed digit", async () => {
    expect(await Promise.all([grant, record, accepted].map(holds))).toEqual([true, true, true]);
    expect(await holds(altered(record))).toBe(false);
  });
  it("covers only the agent the grant names", () => {
    expect([coveredBy(accepted, grant), coveredBy(record, grant)]).toEqual([true, false]);
  });
});
